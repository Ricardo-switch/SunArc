# Besluitenlogboek

Waarom dit project is zoals het is. De code vertelt het *wat*; dit document
vertelt het *waarom*, inclusief de alternatieven die zijn afgevallen en wat een
besluit heeft gekost.

Nieuwste onderaan. Voeg een besluit toe zodra je merkt dat je een keuze
verdedigt die niet uit de code blijkt. Zet onder de kop een regel met onderwerp
en status, zoals bij de andere, en draai `npm run decisions:index` in
`backend/`. Wordt een besluit later gecorrigeerd of vervangen, pas dan zijn
status aan: wie via een zoekopdracht op een oud besluit belandt, hoort meteen te
zien dat het niet meer zo werkt. Een test in de CI bewaakt beide.

Hoe het nu staat, per onderwerp en zonder de geschiedenis: [STAND.md](STAND.md).
Verandert een besluit daar iets aan, werk die pagina dan mee bij.


<!-- index:begin -->

## Index

Per onderwerp. Een besluit dat later is gecorrigeerd of vervangen, staat er
toch in: het waarom blijft gelden voor wie het oude gedrag tegenkomt.
Gemaakt met `npm run decisions:index`; een test bewaakt dat hij klopt.

**Visie en principes**

- [1. Weg van YAML, niet omdat het niet werkte](#1-weg-van-yaml-niet-omdat-het-niet-werkte)
- [7. Een fout hoort luid te falen](#7-een-fout-hoort-luid-te-falen)
- [28. De schaduwmodus is geen steiger](#28-de-schaduwmodus-is-geen-steiger)
- [29. Twee applicaties, en dat is geen tussenoplossing](#29-twee-applicaties-en-dat-is-geen-tussenoplossing)
- [34. Hybride SaaS — verborgen HA met een dunne agent](#34-hybride-saas--verborgen-ha-met-een-dunne-agent)
- [44. De assistent is een vierde voorsteller, geen baas](#44-de-assistent-is-een-vierde-voorsteller-geen-baas)
- [46. Het huis leert wat het ís, niet wat het moet doen](#46-het-huis-leert-wat-het-ís-niet-wat-het-moet-doen)
- [70. Elke opstelling werkt; de regeling doet wat de opstelling toelaat](#70-elke-opstelling-werkt-de-regeling-doet-wat-de-opstelling-toelaat)
- [71. De schetsen van de app zijn de maatstaf](#71-de-schetsen-van-de-app-zijn-de-maatstaf) — *aangevuld door 104*
- [73. Elk huis doorloopt drie fasen, en de bewoner doet vanaf dag één mee](#73-elk-huis-doorloopt-drie-fasen-en-de-bewoner-doet-vanaf-dag-één-mee)
- [75. Een opdracht aan de assistent wordt een ingreep met een eindtijd](#75-een-opdracht-aan-de-assistent-wordt-een-ingreep-met-een-eindtijd)
- [78. Geavanceerde functies volgen uit wat het huis heeft; ingrijpende vragen een bewuste keuze](#78-geavanceerde-functies-volgen-uit-wat-het-huis-heeft-ingrijpende-vragen-een-bewuste-keuze)
- [91. De add-on krijgt een eigen integratie; de bewoner plakt geen YAML](#91-de-add-on-krijgt-een-eigen-integratie-de-bewoner-plakt-geen-yaml) — *aangevuld door 184*
- [92. Zonwering hoort bij het klimaat; verlichting regelt Smart Climate niet](#92-zonwering-hoort-bij-het-klimaat-verlichting-regelt-smart-climate-niet) — *aangevuld door 97*
- [96. Stap C loopt naast de schaduw en B; indelen kan al in de proefomgeving](#96-stap-c-loopt-naast-de-schaduw-en-b-indelen-kan-al-in-de-proefomgeving)
- [104. Ontwerp 2 is de maatstaf, en de schets is de code](#104-ontwerp-2-is-de-maatstaf-en-de-schets-is-de-code)
- [172. De app is af: opruimen, wat er nog komt, en talen later](#172-de-app-is-af-opruimen-wat-er-nog-komt-en-talen-later)
- [184. De integratie Smart Climate: Assist zonder YAML](#184-de-integratie-smart-climate-assist-zonder-yaml)
- [210. De klimaatbrug: tot stap B via de knoppen van het oude systeem](#210-de-klimaatbrug-tot-stap-b-via-de-knoppen-van-het-oude-systeem)
- [235. Klimaat met de hand: elk apparaat, via de knop of direct, met een eindtijd](#235-klimaat-met-de-hand-elk-apparaat-via-de-knop-of-direct-met-een-eindtijd)
- [262. Laden met de hand: een smalle deur naar de laadpaal](#262-laden-met-de-hand-een-smalle-deur-naar-de-laadpaal)
- [265. Een slimme stekker met de hand: een smalle deur per stekker](#265-een-slimme-stekker-met-de-hand-een-smalle-deur-per-stekker) — *aangevuld door 267*
- [267. Een slimme stekker op zon met een minimum, en SunArc schakelt hem echt](#267-een-slimme-stekker-op-zon-met-een-minimum-en-sunarc-schakelt-hem-echt)
- [277. Easee met de hand, via de eigen dienst van Easee](#277-easee-met-de-hand-via-de-eigen-dienst-van-easee)
- [278. De stand van evcc met de hand](#278-de-stand-van-evcc-met-de-hand)
- [280. Laden met de hand met een zin](#280-laden-met-de-hand-met-een-zin)
- [290. Een stekker op zon met één schakelaar, en op zon gaat meteen in](#290-een-stekker-op-zon-met-één-schakelaar-en-op-zon-gaat-meteen-in)
- [310. Geen nieuwe functies tot januari, en één plek per onderwerp](#310-geen-nieuwe-functies-tot-januari-en-één-plek-per-onderwerp)
- [312. De wintertest is van dit huis; een nieuw huis leert, kijkt mee en regelt als de bewoner dat kiest](#312-de-wintertest-is-van-dit-huis-een-nieuw-huis-leert-kijkt-mee-en-regelt-als-de-bewoner-dat-kiest)
- [347. Eén verhaal over regelen, en de weg naar de uitgave van januari](#347-eén-verhaal-over-regelen-en-de-weg-naar-de-uitgave-van-januari)

**Kern en regeling**

- [2. Een pure kern](#2-een-pure-kern)
- [3. Een vermogensbudget in plaats van een vlag](#3-een-vermogensbudget-in-plaats-van-een-vlag)
- [4. Strategieën stellen voor, één arbiter beslist](#4-strategieën-stellen-voor-één-arbiter-beslist)
- [5. Afwezigheid van vraag is niet de taak van een strategie](#5-afwezigheid-van-vraag-is-niet-de-taak-van-een-strategie)
- [6. Tijd is invoer, ook buiten de kern](#6-tijd-is-invoer-ook-buiten-de-kern)
- [8. `handmatig` is een modus waarin de regeling zich terugtrekt](#8-handmatig-is-een-modus-waarin-de-regeling-zich-terugtrekt) — *aangevuld door 8b*
- [8b. De knop staat op twee plekken, de vertaling keek er maar naar één](#8b-de-knop-staat-op-twee-plekken-de-vertaling-keek-er-maar-naar-één)
- [16. Filteren op wat ons aangaat](#16-filteren-op-wat-ons-aangaat)
- [39. De modus en de timers horen bij de dienst, niet bij Home Assistant](#39-de-modus-en-de-timers-horen-bij-de-dienst-niet-bij-home-assistant)
- [49. De schaduw meet zijn eigen geschiedenis](#49-de-schaduw-meet-zijn-eigen-geschiedenis) — *gecorrigeerd door 49b*
- [49b. De veronderstelling blijft bij de meter en bij de bewoner](#49b-de-veronderstelling-blijft-bij-de-meter-en-bij-de-bewoner)
- [50. Comfort mag koelen boven een plafond, ook op netstroom](#50-comfort-mag-koelen-boven-een-plafond-ook-op-netstroom)
- [51. Starten vraagt meer dan draaien](#51-starten-vraagt-meer-dan-draaien)
- [60. De schaduw gebruikt zijn eigen stabilisatietimer](#60-de-schaduw-gebruikt-zijn-eigen-stabilisatietimer)
- [61. Parkeren start de stabilisatie](#61-parkeren-start-de-stabilisatie)
- [62. De eigen stand overleeft een herstart](#62-de-eigen-stand-overleeft-een-herstart)
- [68. Hooguit één start per beslissing](#68-hooguit-één-start-per-beslissing)
- [74. Wie zelf ingrijpt, wordt herkend en met rust gelaten](#74-wie-zelf-ingrijpt-wordt-herkend-en-met-rust-gelaten)
- [81. Een zone met meer sensoren koelt op de warmste en verwarmt op de koudste](#81-een-zone-met-meer-sensoren-koelt-op-de-warmste-en-verwarmt-op-de-koudste) — *aangevuld door 95*
- [85. Bij zon over: eerst comfort, dan de batterij, dan de auto](#85-bij-zon-over-eerst-comfort-dan-de-batterij-dan-de-auto)
- [89. Elke omvormer werkt; de app meet hoe snel de zonnesensor is en wijst de lokale weg](#89-elke-omvormer-werkt-de-app-meet-hoe-snel-de-zonnesensor-is-en-wijst-de-lokale-weg)
- [90. Alleen sturen wat afwijkt; slimmere timing moet eerst in de replay winnen](#90-alleen-sturen-wat-afwijkt-slimmere-timing-moet-eerst-in-de-replay-winnen)
- [98. Uitstelbare apparaten: de droger draait op zon, via de arbiter](#98-uitstelbare-apparaten-de-droger-draait-op-zon-via-de-arbiter) — *aangevuld door 101*
- [101. "Klaar voor" bij de droger is per keer te kiezen](#101-klaar-voor-bij-de-droger-is-per-keer-te-kiezen)
- [132. Verwarmen en koelen per kamer, op zon, en waar het werkt](#132-verwarmen-en-koelen-per-kamer-op-zon-en-waar-het-werkt)
- [134. Voorrang per richting, en Hoe voelt het met een antwoord](#134-voorrang-per-richting-en-hoe-voelt-het-met-een-antwoord)
- [138. De regeling per kamer in de app](#138-de-regeling-per-kamer-in-de-app)
- [176. Apparaten op zon in de voorrang: een lijst Op zon](#176-apparaten-op-zon-in-de-voorrang-een-lijst-op-zon)
- [186. Warmte bewaren: de boiler en de jacuzzi op zon](#186-warmte-bewaren-de-boiler-en-de-jacuzzi-op-zon)
- [194. Een huis zonder slimme regeling: de app draait ook zonder zones](#194-een-huis-zonder-slimme-regeling-de-app-draait-ook-zonder-zones)
- [264. Een slimme stekker als apparaat op zon](#264-een-slimme-stekker-als-apparaat-op-zon)
- [274. De regeling kijkt in de schaduw mee met de thuisaccu](#274-de-regeling-kijkt-in-de-schaduw-mee-met-de-thuisaccu)
- [281. De airco springt niet bij tijdens voorverwarmen](#281-de-airco-springt-niet-bij-tijdens-voorverwarmen)
- [283. Bijspringen per kamer, bij Regeling › Klimaat](#283-bijspringen-per-kamer-bij-regeling--klimaat)
- [289. Helpen bij de cv: los van de kamer, en de airco draait door tot zijn kamer warm is](#289-helpen-bij-de-cv-los-van-de-kamer-en-de-airco-draait-door-tot-zijn-kamer-warm-is)
- [291. Een radiatorknop of een gasketel helpt niet op zon](#291-een-radiatorknop-of-een-gasketel-helpt-niet-op-zon)
- [292. Helpen bij de cv gebouwd: elke airco voor zijn eigen kamer](#292-helpen-bij-de-cv-gebouwd-elke-airco-voor-zijn-eigen-kamer)
- [303. Helpen bij de cv: doordraaien en de dag in het blad van de airco](#303-helpen-bij-de-cv-doordraaien-en-de-dag-in-het-blad-van-de-airco)
- [304. Een schakelaar met een ingevuld vermogen kan op zon](#304-een-schakelaar-met-een-ingevuld-vermogen-kan-op-zon)
- [306. Een zone apart regelen, en de radiatorknop per zone met de hand](#306-een-zone-apart-regelen-en-de-radiatorknop-per-zone-met-de-hand)
- [355. Zelf bijstellen herkennen in de schaduw](#355-zelf-bijstellen-herkennen-in-de-schaduw)
- [356. De avond verlengen alleen met een lamp van voor de nacht](#356-de-avond-verlengen-alleen-met-een-lamp-van-voor-de-nacht)
- [357. Wat comfort aanhoudt, is geen ruimte voor zon](#357-wat-comfort-aanhoudt-is-geen-ruimte-voor-zon)
- [358. Een verwarmende airco draait door met wat hij geleerd heeft](#358-een-verwarmende-airco-draait-door-met-wat-hij-geleerd-heeft) — *vervangen door 359*
- [359. Doordraaien terug naar twee graden: de airco's vielen niet stil](#359-doordraaien-terug-naar-twee-graden-de-aircos-vielen-niet-stil)
- [364. Zonder stroommeter telt alleen wat echt iets vraagt](#364-zonder-stroommeter-telt-alleen-wat-echt-iets-vraagt)

**Configuratie en onboarding**

- [9. Configuratie als JSON, niet YAML, niet meteen een database](#9-configuratie-als-json-niet-yaml-niet-meteen-een-database)
- [10. Validatie met de hand, zonder bibliotheek](#10-validatie-met-de-hand-zonder-bibliotheek)
- [31. De vertaling had een tweede configuratie in zich](#31-de-vertaling-had-een-tweede-configuratie-in-zich)
- [32. Wat in code stond kon niet per woning verschillen](#32-wat-in-code-stond-kon-niet-per-woning-verschillen)
- [40. Het schema weigert alleen nog op wat er echt niet zonder kan](#40-het-schema-weigert-alleen-nog-op-wat-er-echt-niet-zonder-kan)
- [41. De ontdekking stelt voor en besluit niet](#41-de-ontdekking-stelt-voor-en-besluit-niet)
- [43. Een meetwaarde mag in een attribuut zitten](#43-een-meetwaarde-mag-in-een-attribuut-zitten)
- [72. Kamers en zones horen bij de app; Home Assistant levert de apparaten](#72-kamers-en-zones-horen-bij-de-app-home-assistant-levert-de-apparaten) — *aangevuld door 95*
- [95. Etage, kamer en zone: een vaste opbouw in de app, herkend uit Home Assistant](#95-etage-kamer-en-zone-een-vaste-opbouw-in-de-app-herkend-uit-home-assistant) — *aangevuld door 112*
- [103. De zon en je aansluiting: de app vraagt, de regeling vult aan waar de configuratie zwijgt](#103-de-zon-en-je-aansluiting-de-app-vraagt-de-regeling-vult-aan-waar-de-configuratie-zwijgt) — *aangevuld door 117*
- [109. Wat van dit huis is, wordt een instelling; camera's en de deurbel eerst](#109-wat-van-dit-huis-is-wordt-een-instelling-cameras-en-de-deurbel-eerst)
- [110. Prijzen zoals op het contract: normaal en dal, salderen, vaste posten](#110-prijzen-zoals-op-het-contract-normaal-en-dal-salderen-vaste-posten)
- [111. Licht bedienen en de weerbron zijn een functie](#111-licht-bedienen-en-de-weerbron-zijn-een-functie)
- [112. Etages vrij toevoegen, met de vaste namen als voorstel](#112-etages-vrij-toevoegen-met-de-vaste-namen-als-voorstel)
- [114. Inrichten: een wizard over de schermen die er al zijn](#114-inrichten-een-wizard-over-de-schermen-die-er-al-zijn)
- [117. De hoofdzekering stel je in de app in; die gaat voor de configuratie](#117-de-hoofdzekering-stel-je-in-de-app-in-die-gaat-voor-de-configuratie)
- [122. Batterijen bij het apparaat, en de verwarming met haar aanvoertemperatuur](#122-batterijen-bij-het-apparaat-en-de-verwarming-met-haar-aanvoertemperatuur)
- [123. Meten met: per kamer zelf de sensoren kiezen](#123-meten-met-per-kamer-zelf-de-sensoren-kiezen)
- [139. Inrichten in één keer, het filmpje en de rondleiding](#139-inrichten-in-één-keer-het-filmpje-en-de-rondleiding)
- [143. Comfort uit de app gaat voor de oude helpers, en het huis zoals het is](#143-comfort-uit-de-app-gaat-voor-de-oude-helpers-en-het-huis-zoals-het-is)
- [144. Na Inrichten is de app af, een film van twintig tellen, en een rondleiding langs alles](#144-na-inrichten-is-de-app-af-een-film-van-twintig-tellen-en-een-rondleiding-langs-alles)
- [145. Een zone heeft een soort, en kamers en zones schuiven](#145-een-zone-heeft-een-soort-en-kamers-en-zones-schuiven)
- [146. Inrichten zoals de schets, en de film als een dag in je huis](#146-inrichten-zoals-de-schets-en-de-film-als-een-dag-in-je-huis)
- [147. Comfort per bewoner, en inloggen voor de hele app](#147-comfort-per-bewoner-en-inloggen-voor-de-hele-app)
- [178. Universeel, deel 2: regels per land, meer merken, en het typeplaatje](#178-universeel-deel-2-regels-per-land-meer-merken-en-het-typeplaatje)
- [179. Klaarzetten in Home Assistant, bij Wat je huis kan](#179-klaarzetten-in-home-assistant-bij-wat-je-huis-kan)
- [197. Wat elk apparaat kan: de klimaatstap per merk in Inrichten](#197-wat-elk-apparaat-kan-de-klimaatstap-per-merk-in-inrichten)
- [202. Klaarzetten voor iedereen: de assistent met één knop, volledig scherm, een eigen account voor de wand](#202-klaarzetten-voor-iedereen-de-assistent-met-één-knop-volledig-scherm-een-eigen-account-voor-de-wand)
- [203. De stem: van het apparaat zelf, of helemaal in huis](#203-de-stem-van-het-apparaat-zelf-of-helemaal-in-huis)
- [204. De standaard voor een nieuw huis, en terug naar standaard](#204-de-standaard-voor-een-nieuw-huis-en-terug-naar-standaard)
- [220. Wat een nieuwe gebruiker tegenkwam](#220-wat-een-nieuwe-gebruiker-tegenkwam)
- [223. De licentie: AGPL-3.0](#223-de-licentie-agpl-30)
- [237. Het voorbeeldhuis: de app op een nagemaakt Home Assistant, met een dag om door te spelen](#237-het-voorbeeldhuis-de-app-op-een-nagemaakt-home-assistant-met-een-dag-om-door-te-spelen)
- [243. Weer in het voorbeeldhuis](#243-weer-in-het-voorbeeldhuis)
- [246. Klaarzetten per niveau](#246-klaarzetten-per-niveau)
- [248. De netmeter en de omvormers kies je in de app](#248-de-netmeter-en-de-omvormers-kies-je-in-de-app)
- [254. Daken en panelen: elk dakvlak apart (ontwerp)](#254-daken-en-panelen-elk-dakvlak-apart-ontwerp)
- [256. De kaart is experimenteel, met 3D BAG naast OpenStreetMap](#256-de-kaart-is-experimenteel-met-3d-bag-naast-openstreetmap)
- [261. Wat kan bij jouw huis: de kaarten nagaan, de bewoner kiest](#261-wat-kan-bij-jouw-huis-de-kaarten-nagaan-de-bewoner-kiest)
- [323. Inrichten in zeven stappen](#323-inrichten-in-zeven-stappen)
- [338. Per fase een meter, en de stroom uit het vermogen](#338-per-fase-een-meter-en-de-stroom-uit-het-vermogen)
- [342. Alleen airco's als warmtebron](#342-alleen-aircos-als-warmtebron)
- [351. Gasten met alleen een tracker, en wie wat mag](#351-gasten-met-alleen-een-tracker-en-wie-wat-mag)
- [361. Witgoed herkennen in elke taal, en het getal op Toevoegen uit de lijst zelf](#361-witgoed-herkennen-in-elke-taal-en-het-getal-op-toevoegen-uit-de-lijst-zelf)

**Meten, data en analyse**

- [11. Het logboek is zelfvoorzienend](#11-het-logboek-is-zelfvoorzienend)
- [12. Episodes, geen percentages](#12-episodes-geen-percentages)
- [13. Meten, en de beperkingen erbij vermelden](#13-meten-en-de-beperkingen-erbij-vermelden)
- [14. Geen RC-model per huis](#14-geen-rc-model-per-huis) — *deels vervangen door 46*
- [27. De datasetmeter meet dekking, niet duur](#27-de-datasetmeter-meet-dekking-niet-duur) — *gecorrigeerd door 27b*
- [27b. Het eerste getal was te vriendelijk](#27b-het-eerste-getal-was-te-vriendelijk)
- [30. Buitentemperatuur naar voren gehaald](#30-buitentemperatuur-naar-voren-gehaald) — *aangevuld door 30b*
- [30b. En toen zochten we naar het volgende gat](#30b-en-toen-zochten-we-naar-het-volgende-gat)
- [47. De opbrengst van de panelen is de instralingsmeter](#47-de-opbrengst-van-de-panelen-is-de-instralingsmeter)
- [48. De dataset komt er met een knop uit, als tar.gz](#48-de-dataset-komt-er-met-een-knop-uit-als-targz)
- [52. De dienst legt de ruwe historie zelf vast](#52-de-dienst-legt-de-ruwe-historie-zelf-vast)
- [58. Dagen ouder dan een week worden gecomprimeerd](#58-dagen-ouder-dan-een-week-worden-gecomprimeerd)
- [65. Wat het thermisch model nodig heeft, wordt nu al vastgelegd](#65-wat-het-thermisch-model-nodig-heeft-wordt-nu-al-vastgelegd)
- [66. Bij elk besluit is na te gaan welke versie het nam](#66-bij-elk-besluit-is-na-te-gaan-welke-versie-het-nam)
- [83. Ruwe data twee jaar, daarna samengevat](#83-ruwe-data-twee-jaar-daarna-samengevat)
- [93. Hoe het huis en de panelen liggen, meet de app zelf; de bewoner bevestigt](#93-hoe-het-huis-en-de-panelen-liggen-meet-de-app-zelf-de-bewoner-bevestigt)
- [126. Radiatorknoppen en ander klimaat buiten de configuratie: zien en vastleggen](#126-radiatorknoppen-en-ander-klimaat-buiten-de-configuratie-zien-en-vastleggen)
- [127. Het weer van Open-Meteo, de batterijlijst, en een apparaat via twee koppelingen](#127-het-weer-van-open-meteo-de-batterijlijst-en-een-apparaat-via-twee-koppelingen)
- [157. Hoe de panelen liggen, gemeten uit tien dagen opbrengst; de bewoner bevestigt](#157-hoe-de-panelen-liggen-gemeten-uit-tien-dagen-opbrengst-de-bewoner-bevestigt)
- [230. Een thuisbatterij op je eigen uren](#230-een-thuisbatterij-op-je-eigen-uren)
- [231. Hoe je huis warmte vasthoudt: het thermisch model leert en laat zien](#231-hoe-je-huis-warmte-vasthoudt-het-thermisch-model-leert-en-laat-zien)
- [251. Een prijs per uur: de kosten zoals Home Assistant ze telt](#251-een-prijs-per-uur-de-kosten-zoals-home-assistant-ze-telt)
- [272. De thuisaccu telt mee in de cijfers](#272-de-thuisaccu-telt-mee-in-de-cijfers)
- [354. De buitentemperatuur van een airco, met het weer als controle](#354-de-buitentemperatuur-van-een-airco-met-het-weer-als-controle)

**Weergave**

- [24. Tailwind met een bouwstap, niet via een CDN](#24-tailwind-met-een-bouwstap-niet-via-een-cdn) — *vervangen door 337*
- [26. De terugblik hoort bij de weergave, maar is een andere waarheid](#26-de-terugblik-hoort-bij-de-weergave-maar-is-een-andere-waarheid)
- [45. Een bewoner ziet nooit een entity-ID](#45-een-bewoner-ziet-nooit-een-entity-id)
- [63. De terugblik gaat verder waar hij was](#63-de-terugblik-gaat-verder-waar-hij-was)
- [76. De testpagina is een prototype; de echte app krijgt een bewonerscontract](#76-de-testpagina-is-een-prototype-de-echte-app-krijgt-een-bewonerscontract) — *aangevuld door 94*
- [79. Wat een pushmelding krijgt, en wat in de app blijft](#79-wat-een-pushmelding-krijgt-en-wat-in-de-app-blijft) — *aangevuld door 183*
- [82. Zonder verbinding toont de tablet de laatste stand, gemarkeerd](#82-zonder-verbinding-toont-de-tablet-de-laatste-stand-gemarkeerd)
- [86. De app is vanaf het begin toegankelijk en tweetalig](#86-de-app-is-vanaf-het-begin-toegankelijk-en-tweetalig)
- [87. Donker, met later een lichte versie en een eigen accentkleur](#87-donker-met-later-een-lichte-versie-en-een-eigen-accentkleur) — *aangevuld door 181*
- [88. De app noemt alleen een oorzaak die gemeten is](#88-de-app-noemt-alleen-een-oorzaak-die-gemeten-is)
- [94. De schaduwweergave is voor de cijfers, de proefomgeving voor de app](#94-de-schaduwweergave-is-voor-de-cijfers-de-proefomgeving-voor-de-app)
- [102. Opbrengst: meters en prijzen in de app, de cijfers uit Home Assistant](#102-opbrengst-meters-en-prijzen-in-de-app-de-cijfers-uit-home-assistant)
- [105. Het weer van de komende dagen, met wat de panelen dan leveren](#105-het-weer-van-de-komende-dagen-met-wat-de-panelen-dan-leveren)
- [107. Aanbellen: het beeld van de deurbel meteen op het scherm](#107-aanbellen-het-beeld-van-de-deurbel-meteen-op-het-scherm)
- [108. Https in het tailnet, met Tailscale serve](#108-https-in-het-tailnet-met-tailscale-serve) — *aangevuld door 160*
- [113. Meer buitenruimtes in de tekening, en alleen weer van weerdiensten](#113-meer-buitenruimtes-in-de-tekening-en-alleen-weer-van-weerdiensten)
- [115. De assistent leest een vraag in eigen woorden, met een woordzoeker](#115-de-assistent-leest-een-vraag-in-eigen-woorden-met-een-woordzoeker)
- [116. Het jaar van Opbrengst begint op de startdatum van het contract](#116-het-jaar-van-opbrengst-begint-op-de-startdatum-van-het-contract)
- [119. Kamers krijgen een soort; ingezoomd staat de inrichting erin](#119-kamers-krijgen-een-soort-ingezoomd-staat-de-inrichting-erin)
- [120. Een liggende telefoon toont de tabletweergave](#120-een-liggende-telefoon-toont-de-tabletweergave)
- [124. Op de tablet: volle vakken schuiven, het toetsenbord verschuift niets, en "zou" in de schaduw](#124-op-de-tablet-volle-vakken-schuiven-het-toetsenbord-verschuift-niets-en-zou-in-de-schaduw)
- [125. Het screen zoals de schets, en Opbrengst onthoudt wat al uitgerekend is](#125-het-screen-zoals-de-schets-en-opbrengst-onthoudt-wat-al-uitgerekend-is)
- [128. Wat je koos blijft staan, het zonnescherm, het weer per uur en een bredere wand](#128-wat-je-koos-blijft-staan-het-zonnescherm-het-weer-per-uur-en-een-bredere-wand)
- [129. Drogen en het filter van de airco, gekleurd licht, en wat er nog wegviel](#129-drogen-en-het-filter-van-de-airco-gekleurd-licht-en-wat-er-nog-wegviel)
- [130. Instellingen in zes groepen, en comfort zet je in de app](#130-instellingen-in-zes-groepen-en-comfort-zet-je-in-de-app) — *deels vervangen door 321*
- [131. Versie 0.9.0, één naam per kamer, en wat na een grondige test niet klopte](#131-versie-090-één-naam-per-kamer-en-wat-na-een-grondige-test-niet-klopte)
- [133. Comfort zegt wanneer en waarmee: aan en uit, zon en net](#133-comfort-zegt-wanneer-en-waarmee-aan-en-uit-zon-en-net)
- [136. Meldingen in de app](#136-meldingen-in-de-app)
- [137. Verwacht naast echt: of de zonverwachting klopte](#137-verwacht-naast-echt-of-de-zonverwachting-klopte)
- [140. Vandaag is de tijd, Apparaten is het nu](#140-vandaag-is-de-tijd-apparaten-is-het-nu)
- [141. De assistent als gesprek, met een stem](#141-de-assistent-als-gesprek-met-een-stem)
- [142. Een kwaliteitsronde: een kamer doet mee met een andere, en de assistent klinkt als een mens](#142-een-kwaliteitsronde-een-kamer-doet-mee-met-een-andere-en-de-assistent-klinkt-als-een-mens)
- [148. De assistent zegt het in eigen woorden, en bedient licht en schermen met een zin](#148-de-assistent-zegt-het-in-eigen-woorden-en-bedient-licht-en-schermen-met-een-zin)
- [149. Wanneer een batterij of filter een melding geeft, een scherm beheren, en een eigen comfort dat weer lukt](#149-wanneer-een-batterij-of-filter-een-melding-geeft-een-scherm-beheren-en-een-eigen-comfort-dat-weer-lukt)
- [150. Praten met je stem: de microfoon, en "Hé huis" op de wand](#150-praten-met-je-stem-de-microfoon-en-hé-huis-op-de-wand)
- [154. De add-on opent de app, en een leeg huis begint met een welkom](#154-de-add-on-opent-de-app-en-een-leeg-huis-begint-met-een-welkom)
- [155. Volledig scherm in Home Assistant, per apparaat](#155-volledig-scherm-in-home-assistant-per-apparaat)
- [156. De eerste dag uit Home Assistant, en een back-up met zijn configuratie](#156-de-eerste-dag-uit-home-assistant-en-een-back-up-met-zijn-configuratie)
- [158. Inrichten: overal Terug en Volgende, en wat de bewoner tegenkwam](#158-inrichten-overal-terug-en-volgende-en-wat-de-bewoner-tegenkwam)
- [159. Thuis op de telefoon: de Assistent altijd in beeld](#159-thuis-op-de-telefoon-de-assistent-altijd-in-beeld)
- [160. Smart Climate los op de telefoon: een eigen poort in de add-on, via Tailscale](#160-smart-climate-los-op-de-telefoon-een-eigen-poort-in-de-add-on-via-tailscale)
- [161. Het paneel voor iedereen, en achter Ingress de rol uit Home Assistant](#161-het-paneel-voor-iedereen-en-achter-ingress-de-rol-uit-home-assistant)
- [162. Thuis naar eigen smaak: kaarten en favorieten, per account en voor de wand](#162-thuis-naar-eigen-smaak-kaarten-en-favorieten-per-account-en-voor-de-wand) — *deels vervangen door 181*
- [163. Een groep instellingen: de delen onder elkaar, een deel als eigen scherm](#163-een-groep-instellingen-de-delen-onder-elkaar-een-deel-als-eigen-scherm)
- [164. De wand als niemand kijkt, en de weergave per account](#164-de-wand-als-niemand-kijkt-en-de-weergave-per-account) — *aangevuld door 165*
- [165. Het scherm aan de wand: always-on overdag en 's avonds, 's nachts uit](#165-het-scherm-aan-de-wand-always-on-overdag-en-s-avonds-s-nachts-uit)
- [166. Negentien punten van de bewoner: assistent, huis, inrichten en de wand](#166-negentien-punten-van-de-bewoner-assistent-huis-inrichten-en-de-wand)
- [167. Achttien punten van de bewoner: de wand, de droger, instellingen en inrichten](#167-achttien-punten-van-de-bewoner-de-wand-de-droger-instellingen-en-inrichten)
- [168. Favorieten per kamer, en de dagstand en avondstand van de wand](#168-favorieten-per-kamer-en-de-dagstand-en-avondstand-van-de-wand)
- [169. Wie er thuis is en wiens comfort geldt: rondjes en een blad](#169-wie-er-thuis-is-en-wiens-comfort-geldt-rondjes-en-een-blad)
- [170. Favorieten met pagina's, rookmelders, de gevel op de kaart en wat de wand liet liggen](#170-favorieten-met-paginas-rookmelders-de-gevel-op-de-kaart-en-wat-de-wand-liet-liggen)
- [171. Bijwerken vanuit de app: een melding, wat er nieuw is en een knop](#171-bijwerken-vanuit-de-app-een-melding-wat-er-nieuw-is-en-een-knop)
- [173. Sneller: bewaren, inpakken, en het huis één keer uitrekenen](#173-sneller-bewaren-inpakken-en-het-huis-één-keer-uitrekenen)
- [174. Het huis en wie er thuis is, live](#174-het-huis-en-wie-er-thuis-is-live)
- [175. Op je startscherm, en de favorieten zoals de kaart](#175-op-je-startscherm-en-de-favorieten-zoals-de-kaart)
- [181. Een profiel per bewoner: licht of donker, een eigen kleur, en de wand volgt wie er geldt](#181-een-profiel-per-bewoner-licht-of-donker-een-eigen-kleur-en-de-wand-volgt-wie-er-geldt)
- [182. Vier kaarten voor Thuis: de auto, de batterij, deze maand en de deurbel](#182-vier-kaarten-voor-thuis-de-auto-de-batterij-deze-maand-en-de-deurbel)
- [183. Meldingen op de telefoon, via de app van Home Assistant](#183-meldingen-op-de-telefoon-via-de-app-van-home-assistant)
- [185. Meertalig: het fundament, met Thuis als proef](#185-meertalig-het-fundament-met-thuis-als-proef)
- [187. Huis 3.0: het huis als eiland, kaarten smal of breed, en de panelen op elk dak](#187-huis-30-het-huis-als-eiland-kaarten-smal-of-breed-en-de-panelen-op-elk-dak)
- [188. In de schaduw zegt de app wat er echt gebeurt, als het klopt](#188-in-de-schaduw-zegt-de-app-wat-er-echt-gebeurt-als-het-klopt)
- [189. De kaarten op de wand als tegel, en een kaart Boiler](#189-de-kaarten-op-de-wand-als-tegel-en-een-kaart-boiler)
- [190. Inrichten 3.0: acht hoofdstukken, en het huis groeit mee op zijn eiland](#190-inrichten-30-acht-hoofdstukken-en-het-huis-groeit-mee-op-zijn-eiland) — *deels vervangen door 323*
- [191. Huis 3.0 overal: het eiland is de standaard van de tekening](#191-huis-30-overal-het-eiland-is-de-standaard-van-de-tekening)
- [192. Sluipverbruik: elke nacht gemeten, een eigen scherm onder Opbrengst, en een melding als het opvalt](#192-sluipverbruik-elke-nacht-gemeten-een-eigen-scherm-onder-opbrengst-en-een-melding-als-het-opvalt)
- [193. Kamers en indeling als groep, en één lijstje voor wat er rond het huis is](#193-kamers-en-indeling-als-groep-en-één-lijstje-voor-wat-er-rond-het-huis-is)
- [195. Wat beweegt in een eigen laag: het huis weer licht genoeg voor een tablet aan de wand](#195-wat-beweegt-in-een-eigen-laag-het-huis-weer-licht-genoeg-voor-een-tablet-aan-de-wand)
- [196. Een huis zonder slimme meter of zonder panelen](#196-een-huis-zonder-slimme-meter-of-zonder-panelen)
- [198. Wat de wand zegt, de zon op zijn plek, de deurbel meteen, en feestdagen in het huis](#198-wat-de-wand-zegt-de-zon-op-zijn-plek-de-deurbel-meteen-en-feestdagen-in-het-huis)
- [199. De wand neemt alle persoonlijke instellingen over van wie hij volgt](#199-de-wand-neemt-alle-persoonlijke-instellingen-over-van-wie-hij-volgt)
- [200. De film als trailer, en een groot welkom bij Inrichten](#200-de-film-als-trailer-en-een-groot-welkom-bij-inrichten)
- [201. De kaart Camera's: zoveel camera's als je wilt, met wat ze zien](#201-de-kaart-cameras-zoveel-cameras-als-je-wilt-met-wat-ze-zien)
- [205. Het dak volgt het huis, en de ring van de zon](#205-het-dak-volgt-het-huis-en-de-ring-van-de-zon)
- [206. Buiten op Thuis: de tuin in zones, een blad per deel, en alles buiten uit](#206-buiten-op-thuis-de-tuin-in-zones-een-blad-per-deel-en-alles-buiten-uit)
- [207. Sluipverbruik dat vaak terugkomt, de wand in Fully Kiosk, en een QA-ronde](#207-sluipverbruik-dat-vaak-terugkomt-de-wand-in-fully-kiosk-en-een-qa-ronde)
- [208. Luisteren in de dienst: het wekwoord met een schuif, en wachten tot je klaar bent](#208-luisteren-in-de-dienst-het-wekwoord-met-een-schuif-en-wachten-tot-je-klaar-bent)
- [209. Een assistent die meedenkt: een gevoel wordt een opdracht, licht dat bij het moment past, en doorvragen](#209-een-assistent-die-meedenkt-een-gevoel-wordt-een-opdracht-licht-dat-bij-het-moment-past-en-doorvragen)
- [211. Sneller verstaan, de screens samen, en het venster dicht na een opdracht](#211-sneller-verstaan-de-screens-samen-en-het-venster-dicht-na-een-opdracht)
- [212. De stem kiezen, en stem en luisteren op één plek](#212-de-stem-kiezen-en-stem-en-luisteren-op-één-plek)
- [213. Het brein: een gesprek, meer in één zin, en doe maar terug](#213-het-brein-een-gesprek-meer-in-één-zin-en-doe-maar-terug)
- [214. Hoe ver je huis is: de zonnewaaier](#214-hoe-ver-je-huis-is-de-zonnewaaier)
- [215. Sneller verstaan: het einde van je zin bij geluid, en rechtzetten op klank](#215-sneller-verstaan-het-einde-van-je-zin-bij-geluid-en-rechtzetten-op-klank)
- [216. Te doen: herinneringen, de lijsten van Home Assistant, en afval en agenda](#216-te-doen-herinneringen-de-lijsten-van-home-assistant-en-afval-en-agenda)
- [217. Te doen als eigen tab, en de assistent als groep bij Instellingen](#217-te-doen-als-eigen-tab-en-de-assistent-als-groep-bij-instellingen)
- [218. Later uitvoeren, afvinken op uid, en de afgevinkte weghalen](#218-later-uitvoeren-afvinken-op-uid-en-de-afgevinkte-weghalen)
- [219. Je eigen agenda's op de wand als je thuis bent](#219-je-eigen-agendas-op-de-wand-als-je-thuis-bent)
- [221. Groepen van Zigbee2MQTT, en de rest van de beoordeling](#221-groepen-van-zigbee2mqtt-en-de-rest-van-de-beoordeling) — *deels vervangen door 360*
- [222. SunArc: een nieuwe naam en een eigen teken](#222-sunarc-een-nieuwe-naam-en-een-eigen-teken)
- [224. De assistent bij screens en tijden, en de zon als stem](#224-de-assistent-bij-screens-en-tijden-en-de-zon-als-stem)
- [225. Sfeerzinnen: menselijker en wisselend](#225-sfeerzinnen-menselijker-en-wisselend)
- [226. Rust op Thuis, Apparaten en Vandaag, en wat nu speelt bovenaan](#226-rust-op-thuis-apparaten-en-vandaag-en-wat-nu-speelt-bovenaan)
- [227. Instellingen zonder doorlopen, en terug naar dezelfde stap van Inrichten](#227-instellingen-zonder-doorlopen-en-terug-naar-dezelfde-stap-van-inrichten)
- [228. Minder bubbels](#228-minder-bubbels)
- [229. Twee pagina's, rustiger: Wat je huis kan en Hoe ver je huis is](#229-twee-paginas-rustiger-wat-je-huis-kan-en-hoe-ver-je-huis-is)
- [232. Het logo naast de klok, en Over deze app](#232-het-logo-naast-de-klok-en-over-deze-app)
- [233. Wat Whisper vast verkeerd hoort, rechtzetten](#233-wat-whisper-vast-verkeerd-hoort-rechtzetten)
- [234. Vast en gepland: herhalen, de zon met minuten, en aanpassen](#234-vast-en-gepland-herhalen-de-zon-met-minuten-en-aanpassen)
- [238. Eén blad per apparaat: klimaat tot het doel, en SunArc start de droger](#238-eén-blad-per-apparaat-klimaat-tot-het-doel-en-sunarc-start-de-droger)
- [239. Wat de app zegt, klopt met wat er in huis gebeurt](#239-wat-de-app-zegt-klopt-met-wat-er-in-huis-gebeurt)
- [240. Nieuw in Vast en gepland: zeg het, of kies het zelf in vier stappen](#240-nieuw-in-vast-en-gepland-zeg-het-of-kies-het-zelf-in-vier-stappen)
- [244. Een taak als één zin, en + Nieuw op Te doen](#244-een-taak-als-één-zin-en--nieuw-op-te-doen)
- [245. Te doen in drie kolommen, witgoed altijd aan te tikken](#245-te-doen-in-drie-kolommen-witgoed-altijd-aan-te-tikken)
- [247. Eén iconenset, duotoon](#247-eén-iconenset-duotoon)
- [255. Opbrengst: het stroombeeld vertelt meer, opgewekt uit de omvormer](#255-opbrengst-het-stroombeeld-vertelt-meer-opgewekt-uit-de-omvormer)
- [257. Drie fouten van testers: het gevoel, Meten met, en een plat dak](#257-drie-fouten-van-testers-het-gevoel-meten-met-en-een-plat-dak)
- [259. Auto en laadpaal: een eigen pagina, en met de hand laden (ontwerp)](#259-auto-en-laadpaal-een-eigen-pagina-en-met-de-hand-laden-ontwerp)
- [260. Je dag als eigen stap, en hoe warm per kamer](#260-je-dag-als-eigen-stap-en-hoe-warm-per-kamer)
- [263. Meldingen van de auto, en kabel vergeten om een vaste tijd](#263-meldingen-van-de-auto-en-kabel-vergeten-om-een-vaste-tijd)
- [266. Een slimme stekker op vaste tijden, bij Vast en gepland](#266-een-slimme-stekker-op-vaste-tijden-bij-vast-en-gepland)
- [268. Het stekkerblad zegt wat je wilt, herhalen kan erin, en scènes horen bij de lampen](#268-het-stekkerblad-zegt-wat-je-wilt-herhalen-kan-erin-en-scènes-horen-bij-de-lampen)
- [269. Buiten heeft echte plekken voor apparaten, ook zonder gebied in Home Assistant](#269-buiten-heeft-echte-plekken-voor-apparaten-ook-zonder-gebied-in-home-assistant)
- [270. De thuisaccu staat in de tekening, op de plek die de bewoner kiest](#270-de-thuisaccu-staat-in-de-tekening-op-de-plek-die-de-bewoner-kiest)
- [271. Een thuisaccu zelf kiezen bij Energie, ook uit losse sensoren](#271-een-thuisaccu-zelf-kiezen-bij-energie-ook-uit-losse-sensoren)
- [273. De stromen van en naar de thuisaccu in de tekening en bij Nu](#273-de-stromen-van-en-naar-de-thuisaccu-in-de-tekening-en-bij-nu)
- [275. Meer thuisaccu's samen, met hun maat en wat ze leverden](#275-meer-thuisaccus-samen-met-hun-maat-en-wat-ze-leverden)
- [276. Meldingen over de thuisaccu](#276-meldingen-over-de-thuisaccu)
- [279. De balk van de dag in het blad Laden](#279-de-balk-van-de-dag-in-het-blad-laden)
- [282. Voorverwarmen krijgt een eigen temperatuur, bij Dagdelen](#282-voorverwarmen-krijgt-een-eigen-temperatuur-bij-dagdelen)
- [284. Het stroombeeld noemt elk apparaat; bij Jaar hele euro's](#284-het-stroombeeld-noemt-elk-apparaat-bij-jaar-hele-euros)
- [285. Een geplande scène noemt zijn kamer en lampen](#285-een-geplande-scène-noemt-zijn-kamer-en-lampen)
- [286. De stand van het huis zegt wat er meespeelt](#286-de-stand-van-het-huis-zegt-wat-er-meespeelt)
- [287. Handmatig koelen en vakantie bij de stand](#287-handmatig-koelen-en-vakantie-bij-de-stand)
- [288. Je huis op maat: vorm, etages, kamers als vakken en de plek van apparaten](#288-je-huis-op-maat-vorm-etages-kamers-als-vakken-en-de-plek-van-apparaten)
- [293. Apparaten in soorten, een eigen scherm Toevoegen, en schakelaars](#293-apparaten-in-soorten-een-eigen-scherm-toevoegen-en-schakelaars)
- [294. Apparaten in soorten gebouwd, met alle lampen per kamer](#294-apparaten-in-soorten-gebouwd-met-alle-lampen-per-kamer)
- [295. Apparaat toevoegen, een eigen scherm](#295-apparaat-toevoegen-een-eigen-scherm)
- [296. De soorten op Apparaten filteren in plaats van springen](#296-de-soorten-op-apparaten-filteren-in-plaats-van-springen)
- [297. Schakelaars: vinden, instellen bij Toevoegen, en met de hand schakelen](#297-schakelaars-vinden-instellen-bij-toevoegen-en-met-de-hand-schakelen)
- [298. Een blad voor elk apparaat, en het vermogen invullen bij een schakelaar](#298-een-blad-voor-elk-apparaat-en-het-vermogen-invullen-bij-een-schakelaar)
- [299. Het kinderslot in het blad van een thermostaat of witgoed](#299-het-kinderslot-in-het-blad-van-een-thermostaat-of-witgoed)
- [300. Een kachel uit meer delen: IR-knoppen, de stekker en de temperatuur](#300-een-kachel-uit-meer-delen-ir-knoppen-de-stekker-en-de-temperatuur)
- [301. Een laadpaal uit losse sensoren](#301-een-laadpaal-uit-losse-sensoren)
- [302. De fasekaart: hoe vol elke fase is](#302-de-fasekaart-hoe-vol-elke-fase-is)
- [305. De laadpaal in de tekening, met de stromen en een blad](#305-de-laadpaal-in-de-tekening-met-de-stromen-en-een-blad)
- [307. Stroom nu op Thuis, en wat er hangt bij de plekken buiten](#307-stroom-nu-op-thuis-en-wat-er-hangt-bij-de-plekken-buiten)
- [308. Je huis tekenen: één tekentafel op ruitjes, en het huis in 3D uit de tekening](#308-je-huis-tekenen-één-tekentafel-op-ruitjes-en-het-huis-in-3d-uit-de-tekening)
- [313. Op Thuis staat vast wat SunArc doet, en de kop zegt alleen wat echt gebeurt](#313-op-thuis-staat-vast-wat-sunarc-doet-en-de-kop-zegt-alleen-wat-echt-gebeurt)
- [314. Wat niet klopt, staat in de bel met een knop](#314-wat-niet-klopt-staat-in-de-bel-met-een-knop)
- [315. De boiler staat in de tekening met zijn temperatuur, zijn doel en zijn stroom](#315-de-boiler-staat-in-de-tekening-met-zijn-temperatuur-zijn-doel-en-zijn-stroom)
- [316. De woordenlijst: één woord per ding](#316-de-woordenlijst-één-woord-per-ding)
- [317. Klimaat per kamer in één blad; Kamers en indeling is weg](#317-klimaat-per-kamer-in-één-blad-kamers-en-indeling-is-weg)
- [318. Een apparaat stel je in op zijn kaart; Regeling is weg](#318-een-apparaat-stel-je-in-op-zijn-kaart-regeling-is-weg)
- [320. Een zone is een deel van de kamer, geen kamer](#320-een-zone-is-een-deel-van-de-kamer-geen-kamer)
- [321. Instellingen in vier tegels](#321-instellingen-in-vier-tegels)
- [322. Eén standpagina: Wat je huis kan](#322-eén-standpagina-wat-je-huis-kan)
- [324. Buiten als eigen tekening in Je huis](#324-buiten-als-eigen-tekening-in-je-huis)
- [325. Hulp op de plek](#325-hulp-op-de-plek)
- [326. Stap 3 af: één telling, bladen die passen, één woord, en de assistent](#326-stap-3-af-één-telling-bladen-die-passen-één-woord-en-de-assistent)
- [327. Eén plek voor de kaart: het dak in Je huis, de panelen bij Energie](#327-eén-plek-voor-de-kaart-het-dak-in-je-huis-de-panelen-bij-energie)
- [328. Eén plek om een auto, laadpaal of thuisaccu toe te voegen](#328-eén-plek-om-een-auto-laadpaal-of-thuisaccu-toe-te-voegen)
- [329. Dezelfde vraag bij Energie en bij Inrichten](#329-dezelfde-vraag-bij-energie-en-bij-inrichten)
- [330. Alles van dit scherm bij Jij](#330-alles-van-dit-scherm-bij-jij)
- [331. Alles bij Jij is persoonlijk](#331-alles-bij-jij-is-persoonlijk)
- [332. Je huis › Dak: het dak en de dakkapel](#332-je-huis--dak-het-dak-en-de-dakkapel)
- [333. Radiatoren, buitenunits en dakramen in het getekende huis](#333-radiatoren-buitenunits-en-dakramen-in-het-getekende-huis)
- [334. Salderen alleen nog bij gegevens van 2026 en eerder](#334-salderen-alleen-nog-bij-gegevens-van-2026-en-eerder)
- [335. Sluipverbruik: een reden per nacht, en herkennen](#335-sluipverbruik-een-reden-per-nacht-en-herkennen)
- [337. De motor: de schaduwpagina in de vorm van de app](#337-de-motor-de-schaduwpagina-in-de-vorm-van-de-app)
- [339. Bouwstenen: één schakelaar, één veld, één keuze, één knop](#339-bouwstenen-één-schakelaar-één-veld-één-keuze-één-knop)
- [341. De assistent: een kamer zonder regeling, en wat de boiler doet](#341-de-assistent-een-kamer-zonder-regeling-en-wat-de-boiler-doet)
- [343. De zon verdelen: één lijst voor wie de zon krijgt](#343-de-zon-verdelen-één-lijst-voor-wie-de-zon-krijgt)
- [344. Klaar voor een nieuwe taal: de dienst in één bestand per taal, minder teksten](#344-klaar-voor-een-nieuwe-taal-de-dienst-in-één-bestand-per-taal-minder-teksten)
- [345. Eén plek per onderwerp: Meten en regeling, op zon, en warmte vasthouden](#345-eén-plek-per-onderwerp-meten-en-regeling-op-zon-en-warmte-vasthouden)
- [346. Meldingen: kies per soort wat er in de bel komt](#346-meldingen-kies-per-soort-wat-er-in-de-bel-komt)
- [353. De zinnen van de dienst in de taalbestanden](#353-de-zinnen-van-de-dienst-in-de-taalbestanden)
- [360. Een groep van lampen staat als één lamp in het huis](#360-een-groep-van-lampen-staat-als-één-lamp-in-het-huis)
- [362. Je huis volgt het echte huis: woningsoort, dak, kamers, erf en overkapping](#362-je-huis-volgt-het-echte-huis-woningsoort-dak-kamers-erf-en-overkapping)

**Veiligheid**

- [15. Schaduwmodus schrijft niet, structureel](#15-schaduwmodus-schrijft-niet-structureel) — *aangevuld door 97*
- [23. De schaduwdienst gaat luisteren, maar alleen om te lezen](#23-de-schaduwdienst-gaat-luisteren-maar-alleen-om-te-lezen) — *deels vervangen door 42*
- [38. De ruwe HA-export hoort niet in versiebeheer](#38-de-ruwe-ha-export-hoort-niet-in-versiebeheer)
- [42. De weergave mag schrijven waar Home Assistant de deur bewaakt](#42-de-weergave-mag-schrijven-waar-home-assistant-de-deur-bewaakt) — *aangevuld door 97*
- [77. De add-on opent via Home Assistant; een eigen link pas met een eigen inlog](#77-de-add-on-opent-via-home-assistant-een-eigen-link-pas-met-een-eigen-inlog)
- [80. Iedereen in huis bedient; één beheert](#80-iedereen-in-huis-bedient-één-beheert)
- [84. Gevoel en toelichting mogen deze winter via de testpagina, naar een eigen bestand](#84-gevoel-en-toelichting-mogen-deze-winter-via-de-testpagina-naar-een-eigen-bestand)
- [97. Lampen aan en uit vanuit de app; "alles"-groepen zijn geen lamp](#97-lampen-aan-en-uit-vanuit-de-app-alles-groepen-zijn-geen-lamp) — *aangevuld door 100*
- [99. Bedienen vraagt een inlog, met je Home Assistant-account; kijken blijft open](#99-bedienen-vraagt-een-inlog-met-je-home-assistant-account-kijken-blijft-open)
- [100. Licht in kleur en wit, en de scènes van Hue (aanvulling op 97)](#100-licht-in-kleur-en-wit-en-de-scènes-van-hue-aanvulling-op-97)
- [106. De camera's bekijken in de app, alleen lezen en alleen met inlog](#106-de-cameras-bekijken-in-de-app-alleen-lezen-en-alleen-met-inlog)
- [121. Schermen bedien je in de app; alleen Somfy io mag later in de regeling](#121-schermen-bedien-je-in-de-app-alleen-somfy-io-mag-later-in-de-regeling)
- [151. Een gast zonder persoon, een back-up, opnieuw beginnen, en een export voor onderzoek](#151-een-gast-zonder-persoon-een-back-up-opnieuw-beginnen-en-een-export-voor-onderzoek)
- [309. De deuren van de add-on ook op een eigen server (HEMS_DEUREN)](#309-de-deuren-van-de-add-on-ook-op-een-eigen-server-hemsdeuren)
- [311. Lezen van binnenuit op een eigen server (HEMS_LOKAAL_LEZEN)](#311-lezen-van-binnenuit-op-een-eigen-server-hemslokaallezen)
- [319. Met de hand: drogen en ventileren met een airco, en het tuinhuis](#319-met-de-hand-drogen-en-ventileren-met-een-airco-en-het-tuinhuis)
- [363. De weg terug: één schakelaar, een terugplan en een dodemansknop in de integratie](#363-de-weg-terug-één-schakelaar-een-terugplan-en-een-dodemansknop-in-de-integratie)

**Uitrol en beheer**

- [17. Op de NAS, niet op de Pi](#17-op-de-nas-niet-op-de-pi) — *gecorrigeerd door 17b*
- [17b. Gemeten, en de vrees blijkt ongegrond](#17b-gemeten-en-de-vrees-blijkt-ongegrond)
- [18. Een bewaking tegen vastlopen](#18-een-bewaking-tegen-vastlopen)
- [19. Het uitrolscript weet wat er draait](#19-het-uitrolscript-weet-wat-er-draait)
- [20. Het uitrolscript staat buiten `src/`](#20-het-uitrolscript-staat-buiten-src)
- [21. De configuratie blijft buiten git op de NAS](#21-de-configuratie-blijft-buiten-git-op-de-nas)
- [22. De Taakplanner is een andere omgeving dan een shell](#22-de-taakplanner-is-een-andere-omgeving-dan-een-shell)
- [25. Het compose-bestand is een bouwinstructie, geen voorkeur](#25-het-compose-bestand-is-een-bouwinstructie-geen-voorkeur)
- [33. De uitrol vraagt het nieuwe image of het de oude configuratie snapt](#33-de-uitrol-vraagt-het-nieuwe-image-of-het-de-oude-configuratie-snapt)
- [35. Een server draagt alleen wat hij draait](#35-een-server-draagt-alleen-wat-hij-draait)
- [36. De add-on is dezelfde dienst, niet een tweede](#36-de-add-on-is-dezelfde-dienst-niet-een-tweede)
- [37. De add-on wordt platgeslagen voordat de Supervisor hem bouwt](#37-de-add-on-wordt-platgeslagen-voordat-de-supervisor-hem-bouwt) — *aangevuld door 118*
- [53. De NAS is de primaire omgeving; de add-on wacht tot stap B](#53-de-nas-is-de-primaire-omgeving-de-add-on-wacht-tot-stap-b)
- [64. Echt schakelen pas met een complete winter en alle functies](#64-echt-schakelen-pas-met-een-complete-winter-en-alle-functies) — *aangevuld door 312*
- [67. Een mail als de opname stilvalt](#67-een-mail-als-de-opname-stilvalt)
- [118. Uitrollen via een eigen add-on-bibliotheek op GitHub](#118-uitrollen-via-een-eigen-add-on-bibliotheek-op-github)
- [135. Tot 1 november vrijgeven op de eigen pc](#135-tot-1-november-vrijgeven-op-de-eigen-pc) — *vervangen door 152*
- [152. Openbaar, en het werk gaat via beta](#152-openbaar-en-het-werk-gaat-via-beta)
- [153. De add-on komt kant-en-klaar van GitHub](#153-de-add-on-komt-kant-en-klaar-van-github)
- [177. Universeel, deel 1: het wekwoord mee, Assist zonder NAS, en meldingen live](#177-universeel-deel-1-het-wekwoord-mee-assist-zonder-nas-en-meldingen-live)
- [236. Klaar om te delen: AppArmor, één ondertekend image, experimenteel, en een verzorgde repository](#236-klaar-om-te-delen-apparmor-één-ondertekend-image-experimenteel-en-een-verzorgde-repository)
- [241. De integratie heet sunarc, en gaat naar de standaardlijst van HACS](#241-de-integratie-heet-sunarc-en-gaat-naar-de-standaardlijst-van-hacs)
- [242. Uit de leerstand, één image, en Vandaag van vóór het openen](#242-uit-de-leerstand-één-image-en-vandaag-van-vóór-het-openen)
- [249. Zoeken naar updates en opnieuw starten vanuit de app](#249-zoeken-naar-updates-en-opnieuw-starten-vanuit-de-app)
- [258. Wat er nieuw is: één overzicht per uitgave op main](#258-wat-er-nieuw-is-één-overzicht-per-uitgave-op-main)
- [336. Een kanaal beta voor de proefhuizen met Home Assistant](#336-een-kanaal-beta-voor-de-proefhuizen-met-home-assistant)

**Kwaliteitsbewaking**

- [54. Een machine kijkt mee](#54-een-machine-kijkt-mee) — *aangevuld door 152*
- [55. De opstart is één zuivere functie](#55-de-opstart-is-één-zuivere-functie)
- [56. Regels die voor elke toestand gelden](#56-regels-die-voor-elke-toestand-gelden)
- [57. Een linter met een handvol regels](#57-een-linter-met-een-handvol-regels)
- [59. Namen in het Engels, de rest in het Nederlands](#59-namen-in-het-engels-de-rest-in-het-nederlands)
- [69. Ook de pagina en deploy.sh worden getest](#69-ook-de-pagina-en-deploysh-worden-getest)
- [180. De twee grootste bestanden opgeknipt, zonder dat er iets verandert](#180-de-twee-grootste-bestanden-opgeknipt-zonder-dat-er-iets-verandert)
- [250. Meld een probleem, apparaatgegevens en warmtepompen](#250-meld-een-probleem-apparaatgegevens-en-warmtepompen)
- [252. Terugzeggen na een opgeloste melding](#252-terugzeggen-na-een-opgeloste-melding)
- [253. Het logboek delen bij een melding](#253-het-logboek-delen-bij-een-melding)
- [340. De geschiedenis in het besluitenlog, niet in de code](#340-de-geschiedenis-in-het-besluitenlog-niet-in-de-code)
- [348. De handleiding volgt de app, en SECURITY.md volgt de deuren](#348-de-handleiding-volgt-de-app-en-securitymd-volgt-de-deuren)
- [349. Thuis lichter, en de telefoon makkelijker te raken](#349-thuis-lichter-en-de-telefoon-makkelijker-te-raken)
- [350. Dunner: pagina's heten zoals hun regel, en één getal voor hoe ver je huis is](#350-dunner-paginas-heten-zoals-hun-regel-en-één-getal-voor-hoe-ver-je-huis-is)
- [352. Korter: Aanpassen opent de pagina, en elke tekst één keer](#352-korter-aanpassen-opent-de-pagina-en-elke-tekst-één-keer)

Wat nog open staat: [Wat nog een besluit wacht](#wat-nog-een-besluit-wacht).

<!-- index:einde -->

---

## 1. Weg van YAML, niet omdat het niet werkte

*Onderwerp: visie en principes · Status: geldig*

Het YAML-systeem regelde het huis grotendeels naar behoren. Wat ontbrak was de
mogelijkheid om vast te stellen óf het klopte. Van de zeven fouten die we bij het
doorlezen vonden, waren er vier jarenlang onzichtbaar geweest:

- `zolder_started_now` stond door een scopingfout altijd op `false`, waardoor
  beide airco's op hetzelfde overschot konden starten
- `'Uit '` had een spatie, waardoor de winterschakeling en de nachtelijke reset
  stilzwijgend niets deden
- `handmatig` bestond niet als optie, waardoor de runner afbrak
- `pv_hard_stop` betekende in de controller iets anders dan in de sensor die het
  dashboard voedde

Geen van deze fouten gaf ooit een melding. Dat is de eigenlijke reden voor de
overstap: niet betere logica, maar **aantoonbare** logica.

*Nagekeken in de HA-export van 1 september 2026.* Twee van de vier zijn in de
draaiende installatie inmiddels gerepareerd, en het lijstje hierboven beschreef
ze te stellig als open:

- **`zolder_started_now` is opgelost, en niet zoals hier stond.** De scopingfout
  was echt — in `legacy_code/Scripts/alias Klimaat controller - apply.txt` staat
  `zolder_started_now: false` als scriptvariabele, en de `- variables:
  zolder_started_now: true` binnen de geneste `then:` valt buiten het bereik van
  de zustertak die hem uitleest, dus die zag altijd `false`. Maar dat is de
  *oude* kopie. In de export staat er een echte helper,
  `input_boolean.zolder_started_now` ("zolder nu gestart"), plus
  `input_boolean.woonkamer_started_now`. `scripts.yaml` zet hem aan na het
  starten van de zolder, leest hem uit in de voorwaarde van de woonkamer, en
  zet beide aan het einde van het script weer uit. De vlag werkt dus. Zie wel het
  openstaande punt over het opruimen van die vlaggen, onderaan.
- **`handmatig` bestaat wél als optie.** `input_select.verwarming_modus` heeft
  in de export de standen `automatisch, dag, nacht, voorverwarmen, afwezig,
  koelen, vakantie, handmatig`.

`legacy_code/` in deze repository is een momentopname van vóór die reparaties.
Bij twijfel is `automatic_backup_*/homeassistant/data/` de waarheid, niet
`legacy_code/`.

Dat verandert niets aan de conclusie. Beide fouten hebben jaren stil bestaan en
zijn met de hand gevonden, niet door het systeem gemeld. Besluit 3 blijft ook
staan: het budget vervangt de vlag, in plaats van erop te vertrouwen dat hij
blijft werken.

## 2. Een pure kern

*Onderwerp: kern en regeling · Status: geldig*

`decide(state, config, now) -> Decision` doet geen I/O, leest geen klok en kent
geen netwerk. Timers zijn invoer; een timerstart komt als commando terug.

*Afgewezen:* een controller die zelf sensoren uitleest en diensten aanroept. Dat
is korter, maar dan kun je hem alleen valideren in een echt huis, in echte tijd,
in één seizoen per jaar.

*Gevolg:* de replay-harness en de divergentietool zijn mogelijk. Een wijziging in
de regellogica wordt in seconden getoetst in plaats van in seizoenen.

## 3. Een vermogensbudget in plaats van een vlag

*Onderwerp: kern en regeling · Status: geldig*

Het overschot is een pot die leegloopt. Elk voorstel draagt een `budgetW`: een
draaiend apparaat rekent zijn gemeten opname, een stilstaand apparaat zijn
schatting. Zo kost bijschakelen alleen het verschil — precies wat de
oorspronkelijke drempellogica bedoelde.

*Afgewezen:* de vlag herstellen die in de YAML-versie kapot was. Dat lost dat ene
geval op en laat de vorm intact die de fout mogelijk maakte.

*Gevolg:* dubbelstarten kán niet meer. Het is geen regel die je kunt vergeten,
maar een middel dat op raakt.

## 4. Strategieën stellen voor, één arbiter beslist

*Onderwerp: kern en regeling · Status: geldig*

In de YAML-versie zat de voorrang tussen strategieën impliciet in de volgorde van
`choose`-blokken. Nu levert elke strategie `Intent[]` met een prioriteit, en één
arbiter lost conflicten op.

*Gevolg:* een nieuwe strategie raakt geen bestaande. En er is één plek waar
"wie wint" wordt beslist, in plaats van een volgorde die je uit vierhonderd
regels moet afleiden.

## 5. Afwezigheid van vraag is niet de taak van een strategie

*Onderwerp: kern en regeling · Status: geldig*

`pvSurplus` stelde aanvankelijk `standby` voor zodra er niets te bufferen viel.
Live bleek dat twee uitgeschakelde airco's aanzette om vervolgens niets te doen —
standby betekent immers *aan*, met een onbereikbaar setpoint.

*Besluit:* strategieën drukken alleen vraag uit. Het afbouwen doet de arbiter,
die als enige weet wat een apparaat nú doet: draaiend gaat naar standby,
geparkeerd gaat na de stabilisatieperiode uit, uit blijft uit.

*Gevolg:* loste meteen iets op wat nog niet was opgemerkt — een geparkeerde airco
bleef in `nacht` en `vakantie` eeuwig in standby staan.

## 6. Tijd is invoer, ook buiten de kern

*Onderwerp: kern en regeling · Status: geldig*

De schaduwrunner las eerst `Date.now()`. Een test faalde daardoor omdat het
toevallig 22:45 was en het huis in nachtmodus stond.

*Besluit:* de klok is injecteerbaar, ook in de laag om de kern heen.

Later bleek hetzelfde principe op een tweede manier te ontbreken: het veld
`timezone` in de configuratie werd nergens gebruikt. De code las de tijdzone van
het *proces*. Op een laptop in Nederland valt dat samen met het huis; in een
container draait Node in UTC, en dan begint voorverwarmen twee uur te laat
zonder één foutmelding.

## 7. Een fout hoort luid te falen

*Onderwerp: visie en principes · Status: geldig*

Een setpoint buiten het bereik van een apparaat wordt afgewezen, niet
stilzwijgend begrensd. Een onbekende tijdzone wordt geweigerd bij het inlezen.
Een ontbrekende configuratie stopt het opstarten.

*Reden:* stil terugvallen op iets redelijks is precies hoe de YAML-fouten
jarenlang konden blijven bestaan.

*Uitzondering:* de failsafe. Valt een kritiek meetpunt weg, dan gaan de
assist-apparaten uit maar blijft de hoofdverwarming draaien. Een CV uitzetten
omdat een zoldersensor wegvalt is gevaarlijker dan hem te laten lopen.

## 8. `handmatig` is een modus waarin de regeling zich terugtrekt

*Onderwerp: kern en regeling · Status: aangevuld door 8b*

Toen `handmatig` als stand aan de helper werd toegevoegd, lag het voor de hand
hem op `dag` te laten lijken. Dat zou fout zijn: het is geen
temperatuurregime maar een instructie — *laat staan wat er staat*.

*Besluit:* in `handmatig` stelt de arbiter niets voor, stuurt hij geen setpoint,
start hij niets en schakelt hij ook niets af. Dat laatste is het verschil met
`nacht`, waar "niets te doen" juist betekent dat de boel uit mag.

*Uitzondering:* de failsafe wint hiervan. Een storing is geen voorkeur.

### 8b. De knop staat op twee plekken, de vertaling keek er maar naar één

*Onderwerp: kern en regeling · Status: geldig*

De kern deed het goede in `handmatig` — de arbiter stelde niets voor, stuurde
niets en schakelde niets af, en `test/arbiter.test.ts` bewaakte dat. Alleen
bereikte de stand hem nooit. `mapping.ts` las uitsluitend
`input_select.verwarming_modus`, en dat is niet de knop waar de bewoner op
drukt om de zolderairco met de hand aan te zetten.

Dat is `input_select.koel_strategie`, met de standen
`Pv koelen, Automatisch koelen, Handmatig koelen, uit`. In het oude systeem is
dat geen dashboardversiering maar de schakelaar die de PV-koelregeling stilzet:

```
handmatig_koelen_actief: {{ is_state('input_select.koel_strategie', 'Handmatig koelen') }}
choose → conditions: {{ pv_koelen_heeft_regie and not handmatig_koelen_actief }}
```

en het afbouwblok is met datzelfde `not handmatig_koelen_actief` afgeschermd.
Onder 'Handmatig koelen' start het oude systeem dus niets en schakelt het ook
niets af. Dat is woord voor woord wat `handmatig` hierboven betekent.

*Gevonden door:* de divergentietool, niet door een test. Op 6 september 2026
stond er één episode van **151 minuten** bovenaan, `ac-zolder`, "oud draaide, ik
zou stoppen, modus dag" — met eronder de uitleg van het oude systeem:
`Handmatig koelen actief: · ❄️ Zolder (Koelen)`. De arbiter dacht `dag` omdat
`verwarming_modus` op `automatisch` stond; de bewoner had de knop ernaast
omgezet.

*Besluit:* `mapping.ts` leest beide knoppen, en 'Handmatig koelen' wint van de
modus-keuze — het oude systeem liet die stand ook boven alles gaan, tot en met
vakantie.

*Kosten:* onze `handmatig` geldt voor de héle woning, terwijl in het oude
systeem alleen de koelregeling zich terugtrok en de Nest zijn modus bleef
volgen. De arbiter laat de Nest daarmee met rust waar het oude systeem hem nog
stuurde. Dat is de veilige kant — hij zet niets uit, en de failsafe blijft
winnen — maar het is een benadering. Een `handmatig` per apparaatgroep is het
echte antwoord; die staat op de lijst hieronder.

*Wat het rapport erover zei was fout, en flink:* met de 151 minuten meegeteld
claimde de divergentietool dat de arbiter **88,7%** van de netstroom naar de
airco's zou hebben vermeden. Zonder die episode is het **8,1%**. De hele
"besparing" was op één na een keuze van de bewoner. Een rapport dat de bewoner
overrulet en dat als winst opschrijft, is erger dan geen rapport.

*En het zat niet alleen in de divergentietool.* De replay-harness deelt dezelfde
`mapping.ts` — dat is het hele punt van die gedeelde vertaling — dus dezelfde
fout stond in het replay-rapport over 25 augustus tot 4 september. In dat venster
stond de koelstrategie 950 minuten op 'Handmatig koelen', verdeeld over vier
periodes. Opnieuw gedraaid met de fix:

| | vóór | na |
| --- | --- | --- |
| netstroom die het oude systeem besteedde | 3,73 kWh | 3,73 kWh |
| daarvan zou de arbiter hebben vermeden | 3,57 kWh (95,7%) | 0,98 kWh (26,1%) |
| ac-zolder, "ik zou stoppen" | 629 ticks | 90 ticks |

De 3,73 kWh klopte — dat is wat het oude systeem uitgaf, en dat staat los van
wie er gelijk had. Wat niet klopte was de claim eromheen. Twee onafhankelijke
harnessen wezen dezelfde kant op, en dat leek bevestiging; het was twee keer
dezelfde vertaalfout.

*Les:* twee harnessen die dezelfde vertaallaag delen, geven geen twee metingen.
Ze geven één meting, twee keer opgeschreven. Dat is precies wat we wilden
(besluit: één vertaling, nooit twee) — maar het betekent dat een fout in die laag
nergens tegenspraak oplevert. Alleen de uitleg van het oude systeem zelf, die we
als referentie meeschrijven, viel er uit de toon: `Handmatig koelen actief`.

*Gevolg voor de tool:* een moment in een hands-off stand is geen vergelijking.
`divergence/read.ts` geeft daar de waarneming terug als "wat de arbiter wil",
zodat er geen episode ontstaat en er niets vermijdbaar heet. Logboeken van vóór
deze fix schreven `dag`, dus daar wordt de stand teruggelezen uit de uitleg van
het oude systeem: `Handmatig koelen actief` is de eerste tak van de sjabloon van
`sensor.airco_assist_reden` en verschijnt precies dan, en alleen dan. Die
terugleesregel mag weg zodra er geen logboeken van vóór september 2026 meer
meegaan.

## 9. Configuratie als JSON, niet YAML, niet meteen een database

*Onderwerp: configuratie en onboarding · Status: geldig*

De configuratie komt straks uit een onboarding-wizard en gaat over een API; dan
is JSON het natuurlijke formaat.

*Afgewezen — YAML:* ironisch in een project dat er juist vanaf migreert, en het
lokt de sjabloonlogica uit die de vorige generatie onleesbaar maakte.

*Afgewezen — database:* er is één configuratie, en een database beantwoordt op
dit moment geen enkele vraag. Wel is de vorm er klaar voor: een document met een
`id` en een `schemaVersion`, en een parser die alleen `unknown` in en
`SiteConfig` uit kent. Postgres wordt later een nieuwe bron in `load.ts`, geen
herschrijving.

## 10. Validatie met de hand, zonder bibliotheek

*Onderwerp: configuratie en onboarding · Status: geldig*

*Afgewezen:* zod of vergelijkbaar.

*Redenen:* de foutmeldingen zijn hier het product, en die zijn domeinspecifiek
("zone verwijst naar actuator die niet bestaat — bedoelde je …?"). De
verwijzingscontroles moet je sowieso zelf schrijven. En een dienst die in een
container bij mensen thuis draait heeft baat bij weinig afhankelijkheden.

*Gevolg:* omkeerbaar — het raakt alleen `schema.ts`.

*Bijvangst:* de validator wees bij de eerste run de eigen configuratie af, omdat
vakantie de woonkamer op 12 °C zet en de airco pas bij 16 °C begint. Dat was te
streng: een zone mág apparaten met verschillende bereiken hebben. De regel is nu
"fout als géén enkel apparaat het doel kan halen".

## 11. Het logboek is zelfvoorzienend

*Onderwerp: meten, data en analyse · Status: geldig*

Het lag voor de hand de historische standen van het oude systeem via de
HA-API op te halen wanneer we gaan vergelijken.

*Besluit:* nee — de schaduwmodus heeft die waarheid al in handen op het moment
dat hij beslist, dus schrijft hij haar mee.

*Gevolg:* de divergentietool heeft geen token nodig, geen netwerk, en geen last
van de bewaartermijn van de recorder. Dezelfde invoer geeft altijd hetzelfde
rapport.

Wat de vergelijking site-specifiek maakt, staat in een optioneel
`migration`-blok in de configuratie. Dat haal je weg zodra de overstap gemaakt
is, en dan verdwijnt de vergelijking vanzelf.

## 12. Episodes, geen percentages

*Onderwerp: meten, data en analyse · Status: geldig*

Vierhonderd afwijkende minuten zeggen niet of dat vierhonderd losse hikjes waren
of drie lange middagen.

*Besluit:* aaneengesloten afwijkingen worden samengevoegd tot episodes, met de
reden die de arbiter zelf opgaf en wat het oude systeem er op dat moment over
zei. Daarboven een tijdlijn van één teken per kwartier, want patronen zie je in
een plaatje en niet in een tabel.

## 13. Meten, en de beperkingen erbij vermelden

*Onderwerp: meten, data en analyse · Status: geldig*

Elke bewering over besparing komt uit een harness. De replay is een
**schaduwvergelijking, geen gesloten simulatie**: de arbiter krijgt op elk
historisch moment de echte toestand, maar we rekenen niet door hoe de
temperatuur zich ontwikkeld zou hebben als hij had gestuurd. Na de eerste
afwijking zou dat je eigen aannames vergelijken in plaats van twee regelaars.

Diezelfde discipline vond twee fouten in de metingen zelf:

- toerekening van netstroom klopte niet — het netvermogen bevat het
  airco-verbruik al, dus een huis dat 532 W teruglevert terwijl de airco's
  596 W trekken draait volledig op zon
- "teruggeschakeld" mocht niet betekenen "geen aanvaard voorstel", want als de
  minimale draaitijd het afschakelen tegenhoudt blijft het apparaat gewoon aan

En één fout in de arbiter: `availableW` gebruikte het afgekapte overschot in
plaats van het netvermogen, waardoor import niet meetelde. Precies het lek dat de
kern zou dichten.

## 14. Geen RC-model per huis

*Onderwerp: meten, data en analyse · Status: deels vervangen door 46*

Om de bufferband van de zolder te onderbouwen zou een thermisch model helpen.

*Afgewezen:* dat is over-fitten op één woning, en dit moet een product worden.

*Gevolg:* `bufferBandC` is een knop op ervaring, en dat staat ook zo in de
documentatie in plaats van dat het voor gemeten doorgaat. De sweep die we bouwden
kan de vraag niet beantwoorden — in open lus is het effect van de band per
definitie onzichtbaar — en dat is een uitkomst, geen mislukking.

## 15. Schaduwmodus schrijft niet, structureel

*Onderwerp: veiligheid · Status: aangevuld door 97*

`HaClient` wordt zonder `allowWrites` aangemaakt, en `callService` werpt dán al
voordat er iets de socket op gaat. (Sinds 97 met één smalle uitzondering voor
lampen aan en uit, `allowLights`; klimaat en screens blijven hierachter.)

*Reden:* dit is geen afspraak maar een grens. De code kijkt mee bij de
verwarming van een bewoond huis. Een test draait een volledige sessie tegen een
nagebootste Home Assistant en controleert dat er geen enkele `call_service`
aankomt.

## 16. Filteren op wat ons aangaat

*Onderwerp: kern en regeling · Status: geldig*

Gemeten op tien dagen eigen historie: 2.149.449 wijzigingen over 1666
entiteiten, waarvan er 31 over klimaat gaan. De rest wordt volledig genegeerd —
91,7%.

Dat alleen was niet genoeg: binnen wat overblijft is de slimme meter in zijn
eentje 88%, met een melding elke vijf seconden. De regeling werkt met
stabilisatietimers van vijf minuten en minimale draaitijden van een kwartier, en
het YAML-systeem draaide eens per drie minuten. Vandaar een ondergrens van
vijftien seconden tussen evaluaties, waarbij een wijziging binnen dat venster
wordt verschoven en niet weggegooid.

Een drift-test leest de broncode van `mapping.ts`, haalt er elke entity-ID uit en
eist dat de filter ze kent. Anders valt een nieuw uitgelezen meetpunt
stilzwijgend buiten de filter.

## 17. Op de NAS, niet op de Pi

*Onderwerp: uitrol en beheer · Status: gecorrigeerd door 17b*

Home Assistant draait als HAOS: een afgesloten appliance waarvan de
Docker-daemon van de Supervisor is. Eigen containers ernaast worden genegeerd of
bij een opruimronde verwijderd.

*Afgewezen — HA add-on:* elegant (de Supervisor levert dan zelfs het token), maar
het belast de machine die niet mag omvallen en maakt elke wijziging trager.
Bewaard voor fase 6, want het is wél de manier om andere HA-gebruikers te
bedienen.

*Gekozen:* de Synology. Staat los van de kritieke machine, is 24/7 aan, en de
werkwijze was al bekend.

### 17b. Gemeten, en de vrees blijkt ongegrond

*Onderwerp: uitrol en beheer · Status: geldig*

De aanname onder "het belast de machine die niet mag omvallen" was nooit
nagerekend. Voor besluit 34 moest dat alsnog, want daar staat de add-on wél op
de Pi. Gemeten op 10 september 2026, op een Raspberry Pi 5 met HAOS 18.2 en HA
Core 2026.9.1, met een nagebouwd logboek van winterformaat:

| | Pi 5 (arm64) | werkstation (x64) |
| --- | --- | --- |
| invoer | 180 dagen, 385 MB, 1.141.710 momenten | idem |
| wandtijd | 21.529 ms | 6.480 ms |
| processortijd | 24.037 ms | 6.828 ms |
| piekgeheugen | **110,4 MB** | 181,6 MB |
| vertraging event loop | 9 ms | 1 ms |
| bezetting | 2,67% van één kern per kwartier | 0,76% |

En de vraag waar het werkelijk om ging — de reactietijd van Home Assistant, in
rust en tijdens de analyse:

```
rust     mediaan 0,002 s   hoogste 0,002 s   (20 metingen)
belast   mediaan 0,002 s   hoogste 0,003 s   (40 metingen)
```

Geen verschil. Van de 900 seconden in een kwartier gebruikt de analyse er 24 op
één van de vier kernen.

*Verrassing in de meting:* het piekgeheugen is op de Pi **lager** dan op het
werkstation, 110 tegen 182 MB. V8 reserveert op Windows royaler. Uitgerekend dat
getal was de zorg, want het is het enige dat hard faalt in plaats van langzaam —
eroverheen schiet de kernel het proces af. Tegen de `mem_limit` van 256 MB is dit
comfortabel.

*Gevolg:* besluit 17 gaat om. De add-on op de Pi is geen risico voor de machine
die niet mag omvallen, en fase 6c kan die kant op.

*Wat de meting niet zegt.* De probe is `manifest.json` — die toetst of HA's
HTTP-laag reageert, niet of een zware sjabloon trager rendert. Op zichzelf zou
dat te mager zijn; samen met 2,67% bezetting op één van vier kernen draagt de
conclusie wel.

*En wat er nog wél voor pleit om te wachten:* het tweede bezwaar uit besluit 17
staat nog overeind — elke wijziging op de Pi is trager te testen dan op de NAS.
Dat is een reden om de add-on pas te bouwen als de rest af is, niet om hem niet
te bouwen.

## 18. Een bewaking tegen vastlopen

*Onderwerp: uitrol en beheer · Status: geldig*

Een dienst die maanden draait faalt zelden met een knal; hij blijft hangen. Een
websocket die dood is zonder dat de sluiting doorkwam, en het proces leeft
verder terwijl de opname stilstaat — dat merk je pas als je de dataset opent.

*Besluit:* geen besluit meer in tien minuten betekent afsluiten met een
foutcode, waarna `restart: unless-stopped` het oppakt.

*Aangevuld in 0.263.2 (30 november 2026): eerst zelf opnieuw verbinden.* De
bewaking verborg een fout. Sinds 29 september herstartte Home Assistant 54 keer
en was het steeds binnen drie minuten terug. Bij 32 van die herstarts lag de
dienst 10 tot 15 minuten stil, en bij 6 nog langer. Van de 38 stiltes van 10 tot
15 minuten vielen er 30 samen met zo'n herstart.

- **De oorzaak:** is Home Assistant niet te bereiken, dan geeft de websocket van
  Node 22 alleen `error` en nooit `close` (nagemeten, ook in de container op de
  NAS). De volgende poging hing aan `close`. Na een herstart mislukte de eerste
  poging bijna altijd, en daarna kwam er geen meer. Nu is een verbinding na een
  fout meteen voorbij, en komt de volgende poging gewoon.
- **Elke stap heeft een grens.** De handdruk had die al. Nu hebben ook het
  inloggen, de standen en het abonnement een grens. Mislukt er een, dan
  verbindt de dienst opnieuw. Eerst bleef de verbinding dan open zonder standen.
  Hij begint pas weer met korte pauzes als de standen binnen zijn. Anders blijft
  hij een opstartende Home Assistant elke seconde vragen.
- **De dienst vraagt elke 30 seconden of Home Assistant er nog is** (`ping`).
  Elk bericht telt als antwoord. Na twee gemiste antwoorden verbindt hij
  opnieuw. Valt de stroom of het netwerk weg, dan sluit niemand de verbinding,
  en rekende de dienst door met oude metingen.
- **Wat een opgegeven verbinding nog stuurt, telt niet.** Een fout in wie naar
  de verbinding luistert, is geen reden om opnieuw te verbinden.

De bewaking van tien minuten blijft, voor wat hier niet onder valt. In een proef
met de hele dienst was Home Assistant 25 seconden weg en daarna 6 seconden aan
het opstarten. De nieuwe versie was 0,2 seconde later weer verbonden. De oude
versie probeerde het in anderhalve minuut geen enkele keer.

*Aangevuld in 0.263.4 (30 november 2026): geen besluit zolang Home Assistant
nog opstart.* Bij de eerste herstart met 0.263.2 was de dienst na 15 seconden
weer verbonden. Home Assistant had toen 46 van zijn 1.845 entiteiten. De
dienst nam drie besluiten waarbij de thermostaten, de airco's en de slimme
meter ontbraken. Bij het eerste viel de modus terug op afwezig, en wilde de
schaduw een airco uitzetten. Met echt regelen was dat ook echt gebeurd.

- **Verbinden gaat meteen, besluiten wachten** tot Home Assistant zegt dat het
  draait (`state` in `get_config`, ook in 2024.10). De dienst vraagt het elke
  2 seconden en haalt dan alle standen opnieuw op. Wat tussen het ophalen van
  de standen en het abonnement verandert, was anders gemist. Ook de kamers en
  apparaten leest hij dan opnieuw in.
- **Hooguit 5 minuten na het verbinden,** en korter als er anders 8 minuten
  geen besluit is: na tien minuten start de bewaking de dienst opnieuw. Daarna
  besluit hij met wat er is, zoals eerst. Komt het bericht later alsnog, dan
  besluit hij opnieuw. Zegt Home Assistant niet hoe het ervoor staat, dan
  wacht hij niet.
- **Een besluit dat nog klaarstond, vervalt** als de verbinding wegvalt. Het
  zou op oude of halve standen vallen.
- **Het begin van de besluiten is het beginpunt voor zelf bijstellen** ([355]).
  Een stand die tijdens het opstarten veranderde, kon eerst tellen als een
  keuze van de bewoner.

Bij vier herstarts was alles wat de regeling gebruikt 5 tot 20 seconden binnen
voordat Home Assistant dit meldde. Alleen een radiatorknop kwam er 35 tot 40
seconden na. De regeling gebruikt die niet, hij staat alleen in het logboek.
Ricardo koos daarom voor alleen deze melding. Afgevallen: ook wachten op elk
apparaat (met een lege batterij duurt elke herstart dan 5 minuten), en altijd
nog een minuut wachten. De regels voor verwarmen en het budget zijn gelijk
gebleven; alleen het moment van het eerste besluit is anders.

## 19. Het uitrolscript weet wat er draait

*Onderwerp: uitrol en beheer · Status: geldig*

Mislukt het bouwen, dan staat de werkmap al op de nieuwe commit. Zonder
onderscheid zou de volgende run concluderen dat HEAD gelijk is aan origin en dat
er dus niets te doen valt — en zou de mislukte uitrol nooit meer worden
geprobeerd.

*Besluit:* `.deployed` bevat de commit die werkelijk is neergezet, en daar wordt
tegen vergeleken.

Verder: eerst bouwen dan omwisselen (mislukt het bouwen, dan is er niets
gebeurd), alleen bouwen bij een wijziging in `backend/`, en weigeren zodra er
lokale wijzigingen in `src/` staan in plaats van ze te overschrijven.

## 20. Het uitrolscript staat buiten `src/`

*Onderwerp: uitrol en beheer · Status: geldig*

*Reden:* anders kan een `git pull` het script wijzigen terwijl het draait.

*Kosten:* een nieuwe versie moet je zelf overnemen. Het script meldt wanneer dat
aan de orde is.

## 21. De configuratie blijft buiten git op de NAS

*Onderwerp: uitrol en beheer · Status: geldig*

`config/sites/*.json` staat wél in de repository, maar wordt op de NAS niet
automatisch overgezet.

*Reden:* de configuratie hoort bij de installatie, niet bij de code. Dat is
meteen de vorm die nodig is zodra er een tweede huis bij komt.

*Kosten:* handwerk bij een wijziging. Het uitrolscript meldt wanneer de versie in
git afwijkt van wat er draait.

## 22. De Taakplanner is een andere omgeving dan een shell

*Onderwerp: uitrol en beheer · Status: geldig*

Dit heeft vier keer een uitrol laten mislukken, elke keer met een foutmelding die
niets met de oorzaak te maken had:

1. **Geen PATH** naar docker en git — die worden nu expliciet gezocht.
2. **Geen `HOME=/root`**, waardoor ssh de sleutel niet vond — die wordt nu
   expliciet meegegeven via `GIT_SSH_COMMAND`.
3. **Aangeroepen als `sh script`.** Op DSM ís `/bin/sh` bash, maar bash die onder
   die naam draait schakelt naar POSIX-modus. `BASH_VERSION` is dan gewoon gezet,
   dus controleren daarop hielp niet, terwijl procesvervanging wegviel. Het
   script start zichzelf nu altijd eenmaal opnieuw met een échte bash, en gebruikt
   voor het logboek een gewone pijp in plaats van procesvervanging.
4. **Regeleindes.** `.gitattributes` legt LF vast voor alles wat op Linux draait.

*Les:* toets een wijziging in het uitrolscript altijd via *Uitvoeren* in de
Taakplanner. Vanaf de commandoregel bewijst het niets.

## 23. De schaduwdienst gaat luisteren, maar alleen om te lezen

*Onderwerp: veiligheid · Status: deels vervangen door 42*

Tot fase 5 stond er in `docker-compose.yml`: *deze dienst luistert nergens op en
verbindt alleen uitgaand met Home Assistant.* Dat was een eigenschap, geen
toevalligheid — het proces houdt het HA-token vast en draait maanden onbewaakt.

*Afgewezen — een tweede dienst die het logboek volgt.* Houdt de schaduwdienst
volledig dicht, en dat is echt iets waard. Maar het levert een tweede container,
een tweede uitrol, en een weergave die de laatste *geschreven* regel toont in
plaats van het laatste *besluit*. En juist het verschil daartussen is
interessant: het logboek slaat een ongewijzigd besluit over (besluit 11), dus
een pagina die daaruit leest staat stil zolang de arbiter het eens blijft met
zichzelf. Dat ziet er precies zo uit als kapot.

*Afgewezen — een statisch rapport uit de divergentietool.* Geen nieuwe
netwerkoppervlakte, maar dan kijk je naar de stand van de laatste keer dat je
het script draaide. Voor een dashboard is dat geen dashboard.

*Gekozen:* de weergave zit in de schaduwdienst, en read-only is er een grens en
geen afspraak. Net als bij `HaClient` zonder `allowWrites`:

- alles wat geen GET of HEAD is krijgt 405, **vóór** de routering — een nieuwe
  route kan die controle dus niet per ongeluk omzeilen
- er is geen route die iets wijzigt, ook niet als je hem zou willen
- het pad naar een bestand wordt genormaliseerd en tegen de wortel gecontroleerd,
  want `.env` ligt precies één map boven de gebouwde frontend
- `HEMS_WEB_PORT` weglaten zet het geheel uit, en dat is de standaard: luisteren
  is een keuze die je in de compose maakt en ziet staan

*Kosten:* er is geen authenticatie. Op een thuisnetwerk is dat verdedigbaar —
Home Assistant zelf staat daar ook — maar het staat als waarschuwing in de
compose: hier hoort nooit een reverse proxy naar buiten op. Het verschil met
Home Assistant is dat díe een inlog heeft; deze pagina niet. Fase 6 heeft er een
antwoord voor nodig zodra dit bij iemand anders komt te draaien.

*Nagekomen:* de poort stond eerst hard op 8080, en dat bleek op de eigen NAS al
bezet door SABnzbd. Welke poorten vrij zijn is een eigenschap van de
installatie en niet van de code, dus hij komt nu uit `.env` — met 8099 als
standaard. Anders zou het verzetten van een poort een wijziging in een
git-bestand vragen, en daarmee een melding van de compose-controle uit besluit
25 over een verschil dat helemaal geen drift is.

*Gevolg:* de weergave krijgt élk besluit, ook wanneer er niets wijzigde. Dat is
het omgekeerde van wat het logboek doet, en met opzet: een logboek dat de winter
haalt en een dashboard dat leeft, stellen tegengestelde eisen aan hetzelfde
besluit.

## 24. Tailwind met een bouwstap, niet via een CDN

*Onderwerp: weergave · Status: vervangen door 337*

*Sinds 0.232.0:* de enige pagina met Tailwind, de oude schaduwpagina, is De
motor geworden (besluit 337). Tailwind en de bouwstap voor de opmaak zijn weg;
de app heeft zijn eigen opmaak in `frontend/kit/` en `basis.css` (besluit 104).

*Afgewezen — de play-CDN.* Geen bouwstap, maar dan heeft een pagina die je juist
lokaal wilt kunnen openen internet nodig om er goed uit te zien. Een dashboard in
de meterkast dat bij een haperende verbinding als kale HTML verschijnt, is precies
op het verkeerde moment onleesbaar.

*Afgewezen — handgeschreven CSS.* Zou kunnen, en zou minder bewegende delen
geven. Maar dit wordt een product met meer schermen dan dit ene, en dan is een
schaal die al bestaat meer waard dan de honderd regels die we nu uitsparen.

*Gekozen:* Tailwind, lokaal gebouwd. De uitvoer is één CSS-bestand van ~10 kB,
en Tailwind zelf komt nergens in de buurt van de draaifase: het gebeurt in een
eigen bouwfase in de Dockerfile en wat eruit komt zijn drie bestanden.

*Kosten, en dit is de echte:* de bouwcontext moest van `backend/` naar de
projectwortel, want `frontend/` moet mee. Daarmee verhuisde ook de
`.dockerignore` — Docker leest die naast de *context*, niet naast de Dockerfile,
dus `backend/.dockerignore` doet daar niets meer. Zonder een nieuwe in de wortel
gaat de hele repository de daemon in, HA-backup van een gigabyte incluis.

*En:* `deploy.sh` bouwde alleen bij een wijziging in `backend/`. Nu ook bij
`frontend/` — anders is een gewijzigde pagina een pagina die niet verandert, en
dat is weer precies het soort stilte waar dit project vanaf moest.

## 25. Het compose-bestand is een bouwinstructie, geen voorkeur

*Onderwerp: uitrol en beheer · Status: geldig*

`docker-compose.yml` staat op de NAS naast `src/` en wordt met de hand
overgenomen, net als `deploy.sh` (besluit 20) en de configuratie (besluit 21).
Voor die twee is dat goed: het zijn keuzes van deze installatie.

Voor compose bleek het iets anders. Fase 5 verplaatste de build-context van
`backend/` naar de projectwortel, want `frontend/` moet mee. De Dockerfile ging
met git mee naar de NAS; het compose-bestand niet. Resultaat: een nieuwe
Dockerfile die tegen de oude context bouwde, en acht regels
`"/backend/package.json": not found` die niets over de oorzaak zeggen. De
Taakplanner mailde dat elke vijf minuten.

`deploy.sh` had de wijziging netjes gezien — `deploy/docker-compose.yml` stond
in de lijst met gewijzigde bestanden — en bouwde vrolijk verder met de oude
kopie. Het script controleerde alleen of `$ROOT/docker-compose.yml` *bestaat*.

*Besluit:* het script vergelijkt de draaiende kopie met die in git en **stopt**
wanneer ze verschillen, met de diff en het `cp`-commando erbij. Stoppen en niet
waarschuwen, want anders dan bij de configuratie maakt een mismatch hier de rest
van de run betekenisloos: het compose-bestand bepaalt waar de build naar kijkt.

*Waarom niet automatisch kopiëren:* dan zou een `git pull` de poortbinding en de
mounts van een draaiende installatie kunnen wijzigen zonder dat iemand ernaar
keek. Dat is precies waarom besluit 20 en 21 bestaan. De juiste vorm is niet
"doe het voor me" maar "weiger tot het klopt".

*Les, en die is breder:* dit script kende de wijziging al. Het gebruikte hem
alleen om te besluiten *dat* er werk was, niet om te controleren *of* het werk
kon slagen. Een detectie die geen controle wordt, is een gemiste kans die je pas
ziet als hij misgaat.

*Nawee, dezelfde dag:* de eerste versie van deze controle vergeleek bytes, en
blokkeerde daarop meteen een uitrol waar niets mis mee was. De kopie op de NAS
had CRLF, de versie in git LF — `.gitattributes` legt LF vast voor alles wat op
Linux draait (besluit 22, punt 4). `diff` toonde toen 78 identieke regels als 78
verschillen, en dat is het ergste soort foutmelding: hij wijst nergens naar.

De controle vergelijkt nu genormaliseerde tekst. Docker leest CRLF in YAML
prima, dus een uitrol tegenhouden op een verschil dat voor de bouw niet bestaat
is strenger dan streng — het is fout. Een bewaking die vals alarm slaat, leert
mensen hem te negeren, en dan bewaakt hij niets meer.

## 26. De terugblik hoort bij de weergave, maar is een andere waarheid

*Onderwerp: weergave · Status: geldig*

De pagina toonde het besluit van dit moment. Wat ontbrak was wat de
divergentietool in de terminal al gaf: de tijdlijn, de verhoudingen en de
stroom.

*Besluit:* dezelfde `analyse()` draait in de dienst en levert `/api/divergence`.
Eén analyse, twee vensters — de terminal en de pagina kunnen niet uiteenlopen,
en dat is gecontroleerd door de cijfers naast elkaar te leggen. Ook de opbouw
van de tijdlijn is gedeeld: `bucketsPerDay()` en één tabel met tekencodes, in
plaats van twee keer dezelfde logica.

*Gescheiden gehouden van de live stand,* want het tempo verschilt met een factor
dertig: de arbiter beslist elke dertig seconden, deze analyse draait elk
kwartier — de grootte van één tijdvak. Daarom een eigen sectie met een eigen
"berekend op". Een cijfer zonder houdbaarheidsdatum naast een live stand zetten
suggereert dat ze even vers zijn.

*Waarom een cache en niet per verzoek.* Gemeten op eigen logboeken: 280.000
momenten per seconde, dus 120 ms voor vijf dagen en zo'n vier seconden voor een
winter. Dat is te veel om bij elke paginaweergave te doen voor een uitkomst die
per kwartier hoogstens één tijdvak opschuift.

*Waarom geen worker thread.* Dat was de aanname; de meting sprak hem tegen. De
analyse leest via een async generator over een bestandsstroom, dus hij geeft de
event loop voortdurend terug — gemeten op **0 ms** grootste vertraging tijdens
een volledige run. Machinerie die een probleem oplost dat er niet is, is
machinerie die je later moet onderhouden.

*De tijdlijn is samengevoegd, niet uitgeschreven.* Een winter is 180 dagen van
96 tijdvakken: zeventienduizend elementen om iets te tonen dat vrijwel altijd
uit lange gelijke stukken bestaat. Aaneengesloten gelijke tijdvakken worden één
rechthoek — op de eigen logboeken 72 in plaats van 480, en dat wordt gunstiger
naarmate er meer stille nachten bij komen.

*De kleuren zijn doorgerekend, niet gekozen.* De tekstkleuren van de pagina
zitten op OKLCH L 0,72-0,82, want ze moeten leesbaar zijn op donker. Voor
gevulde vlakken naast elkaar geldt een andere eis, en die viel buiten de band.
De vier vlakkleuren zijn opnieuw gestapt tot ze alle controles haalden: OKLab
dE >= 9 bij deuteranopie, L binnen 0,48-0,67, contrast >= 3:1 op de achtergrond.
Daarbovenop draagt niets identiteit via kleur alleen — er is altijd een legenda,
en de balken tonen de aantallen erbij.

## 27. De datasetmeter meet dekking, niet duur

*Onderwerp: meten, data en analyse · Status: gecorrigeerd door 27b*

"Hoever zijn we" is een verleidelijk simpele vraag. Het antwoord "vijf dagen"
klopt en zegt niets: vijf dagen september bevatten geen enkel
verwarmingscommando, geen vakantiestand en geen failsafe. Een teller die alleen
dagen telt zou op weg naar een winter geruststellend oplopen terwijl de helft
van de regeling nog nooit is afgegaan.

*Besluit:* de meter telt twee dingen, even zwaar. **Tijd** — dagen per seizoen,
tegen een doel. En **dekking** — is elke modus, elke strategie en elke richting
ooit langsgekomen. Beide halen honderd procent, of het is niet compleet.

*De lijst komt uit de kern.* `MODES`, `ACTIONS`, `REASON_CODES` en `BLOCK_CODES`
zijn gesloten unions, en die zijn hier de checklist. Voegt iemand later een
modus toe, dan verschijnt die vanzelf als openstaand punt in plaats van dat de
meter stilletjes achterblijft — dezelfde reden dat die unions gesloten zijn.

*Wat de meter meteen liet zien,* op de eigen opname van vijf dagen: 44%. Geen
`heat`-commando, geen `heat-assist`, geen `vakantie`. Dat wisten we uit
DECISIONS.md, maar niet als getal, en niet zonder ernaar te zoeken.

*En één ding dat langer wachten niet oplost:* `sensor.temperatuur` wordt niet in
het beslislogboek meegeschreven. De winterdataset die nu wordt opgebouwd is
straks compleet op alles behalve de buitentemperatuur die fase 7 nodig heeft.
Dat staat als aparte waarschuwing in de meter, want het is een andere klasse
probleem dan "nog niet voorgekomen".

*De dagdoelen zijn een oordeel.* Dertig winterdagen, veertien per ander
seizoen. Dat is ervaring en geen meting, net als `bufferBandC` (besluit 14), en
het staat zo in de broncode zodat je erover kunt twisten in plaats van dat het
voor gemeten doorgaat.

### 27b. Het eerste getal was te vriendelijk

*Onderwerp: meten, data en analyse · Status: geldig*

De meter gaf 44% op vijf zomerdagen zonder één verwarmingscommando. Dat voelde
te snel, en dat was het ook — om vier redenen tegelijk, die elk op zichzelf klein
lijken en samen het getal verdubbelden.

**1. Rekenkundig middelen behandelt noodzakelijke voorwaarden als
uitwisselbaar.** 8,9% tijd en 78,6% dekking werd 44%, alsof veel functiedekking
een tekort aan seizoenen kan goedmaken. Dat kan niet: zonder winter valt er over
verwarmen niets aan te tonen, hoeveel zomerdagen je er ook tegenaan gooit. Nu het
meetkundig gemiddelde — nul zodra één as nul is, nooit ver boven de zwakste as,
en het blijft op beide assen bewegen (anders dan het minimum, waarbij
vooruitgang in dekking onzichtbaar zou blijven).

**2. Een vinkje kostte één waarneming.** `handmatig` stond op groen op grond van
één moment van de 33.144. Nu telt iets pas mee als het op **twee verschillende
dagen** voorkwam; één dag geeft een half punt. Eén dag kan toeval zijn of een
handmatige test, op twee losse dagen heeft de regeling het uit zichzelf gedaan.

**3. `arbiter:wind-down` telde als strategie.** Dat is er geen — het is de
arbiter die afbouwt (besluit 5). De opvangregel voor onbekende id's gaf hem een
gratis punt in teller én noemer: 3/4 in plaats van 2/3. Alles met het voorvoegsel
`arbiter:` blijft nu buiten die lijst.

**4. Halve dagen telden als hele.** De opname begon 5 september om 17:11 en
eindigde midden op de 9e: vijf aangeraakte kalenderdagen, 3,9 dagen opname.
Geteld wordt nu het aandeel uren per dag waarin een besluit staat — bestand tegen
een gat, en tegen twee losse records rond middernacht.

*Uitkomst:* dezelfde opname staat nu op **22%**, met tijd 7% en dekking 73%
zichtbaar naast het getal. Dat laatste is het echte antwoord: één getal kan deze
vraag niet dragen, en dan hoort de weergave de twee assen te tonen in plaats van
te doen alsof.

*Les:* een voortgangsmeter die te snel oploopt is erger dan geen meter. Hij
beantwoordt de vraag waarvoor hij bestaat — "kunnen we al iets zeggen?" — met
ja terwijl het antwoord nee is. Acht tests leggen de rekensom nu vast, inclusief
een die eist dat volle functiedekking ontbrekende seizoenen niet goedmaakt.

*Terzijde — en niet de minste vondst:* de weergave laadde na een uitrol de
nieuwe HTML met de oude JavaScript. `app.js` en `app.css` dragen geen hash in
hun naam en werden met `max-age=3600` geserveerd, dus een browser hield ze een
uur vast. Dat mislukt op de lastigst vindbare manier: een pagina die half werkt,
zonder één foutmelding. Nu `no-cache` met `last-modified` (navragen mag,
opnieuw versturen hoeft niet) én een hash van de inhoud in de URL, zodat een
browser die de oude versie al vasthield hem niet meer kan gebruiken. Drie tests
bewaken het.

## 28. De schaduwmodus is geen steiger

*Onderwerp: visie en principes · Status: geldig*

De schaduwmodus is gebouwd om de overstap te kunnen verantwoorden: laat de
arbiter meedenken naast het YAML-systeem, en kijk waar ze uiteenlopen. De
vanzelfsprekende aanname was dat hij daarna weg kan.

*Besluit:* nee. De schaduwmodus en de divergentietool blijven als permanent,
losstaand mechanisme, ook nadat dit huis is overgezet.

*Reden:* wat hij hier deed — een gedragsbasislijn opbouwen voordat er iets
verandert — is precies wat elke vólgende woning nodig heeft. Een nieuw huis
begint met meekijken: wat doet de bestaande regeling, hoeveel koopt het huis in,
wat zou de arbiter anders doen. Pas als dat er staat mag hij sturen.

*Gevolg voor het ontwerp:* de schaduwmodus mag niet groeien naar iets dat alleen
naast een YAML-systeem werkt. Het `migration`-blok is daarom optioneel (besluit
11), en voor een huis zonder voorganger vergelijkt hij de arbiter met wat de
thermostaten uit zichzelf deden. Dat is een andere vraag met dezelfde machinerie
— maar de woorden in de weergave gaan nu nog uit van "het oude systeem", en dat
klopt daar niet. Staat op de lijst.

*Gevolg voor de naam:* "schaduwmodus" beschrijft straks niet meer wat het is.
Het is de onboarding- en verantwoordingsmotor. De naam blijft voorlopig; een
hernoeming raakt tientallen bestanden en lost niets op.

## 29. Twee applicaties, en dat is geen tussenoplossing

*Onderwerp: visie en principes · Status: geldig*

De weergave uit fase 5 is een technische monitor: dicht op de kern, alles wat de
arbiter denkt, in de taal van de arbiter. Bruikbaar voor wie het systeem bouwt.

*Besluit:* het bewonersdashboard wordt daar geen uitbouw van, maar een eigen
applicatie (fase 8) met een eigen ontwerptaal — een premium, rustige interface,
in de geest van de Luminar-energiekaart en de interface uit Iron Man. Die
ambitie staat hier zwart op wit zodat hij niet ongemerkt verwatert tot "de
monitor met een ander kleurtje".

*Waarom niet één applicatie die meegroeit:* de twee hebben tegengestelde eisen.
De monitor moet álles tonen en mag lelijk zijn; het dashboard moet weinig tonen
en moet mooi zijn. Eén codebase die beide doet wordt geen van beide, en de
verleiding om "even" een technisch veld toe te voegen is dan onweerstaanbaar.

*Wat ze delen is precies één ding:* het `Explanation`-contract. Beide lezen wat
de kern al heeft besloten en rekenen niets zelf uit. Dat is dezelfde regel die
het oude dashboard overtrad met vijfhonderd regels JavaScript, en de reden dat
er twee applicaties mógen zijn zonder dat ze uit elkaar lopen.

*Kosten:* de monitor blijft bestaan en moet onderhouden worden. Dat is bewust —
zie besluit 28: hij is straks het onboarding-instrument, niet een overblijfsel.

## 30. Buitentemperatuur naar voren gehaald

*Onderwerp: meten, data en analyse · Status: aangevuld door 30b*

`sensor.temperatuur` stond als openstaand punt: de huidige strategieën gebruiken
hem niet, dus hij ging het beslislogboek niet in. Voor fase 7 — vooruitkijken op
weer en prognose — is hij onmisbaar.

*Besluit:* meteen vastleggen, ver vóór fase 7, en zonder dat de regeling er iets
mee doet.

*Reden:* een ontbrekend meetpunt in een logboek is niet met terugwerkende kracht
te repareren. Elke winterdag die nu zonder buitentemperatuur wordt opgenomen, is
een winterdag die fase 7 opnieuw moet afwachten — en op een winter per jaar is
dat geen detail maar een jaar vertraging.

*Wat het niet is:* een strategie die hem gebruikt. Hij gaat als waarneming mee in
`Explanation` en dus in het logboek. De arbiter neemt er geen besluit op, en de
datasetmeter telt hem als invoer en niet als functie.

*Prijs:* het logboek wordt iets groter, en `Explanation` krijgt een veld dat
voorlopig alleen gelezen wordt door de dataset. Dat is de goedkoopste helft van
een jaar wachten.

### 30b. En toen zochten we naar het volgende gat

*Onderwerp: meten, data en analyse · Status: geldig*

De buitentemperatuur was gevonden doordat hij als openstaand punt in dit document
stond. De vraag daarna was of er méér zulke gaten waren — want elk gat dat je
pas in maart ontdekt, kost een winter.

*Aanpak:* niet nadenken maar meten. Een audit die `buildSystemState` draait met
een bron die bijhoudt welke entiteiten worden aangeraakt, en dat afzet tegen wat
de eventfilter volgt. Alles in de filter dat niemand uitleest is per definitie
een gat: het kost herberekeningen en levert niets.

*Uitkomst:* één treffer, en een pijnlijke. `sensor.beneden_luchtvochtigheid`
stond in de configuratie, `zone.humidity` bestond in het model, `SystemState`
had er een veld voor, en de filter volgde hem — dus elke verandering lokte een
volledige herberekening uit. Alleen las `buildSystemState` hem nooit uit, en
kwam hij nergens in het logboek terecht. Erger dan de buitentemperatuur: die
kostte tenminste niets.

*Besluit:* dezelfde behandeling. Waarneming, geen invoer, wél in het logboek —
ook op korte records, want het verloop is de hele waarde.

*En de bewaking erbij,* want dit hoort niet nog een keer te kunnen: een test
draait die audit en eist dat elke gevolgde entiteit ook werkelijk wordt
uitgelezen. Wat alleen voor het logboek wordt bijgehouden is uitgezonderd; dat
is een bewuste categorie.

*Les:* "staat in de configuratie" betekende niet "wordt gebruikt", en "zit in de
filter" betekende niet "wordt gelezen". Tussen die twee zat een gat waar je
alleen in valt door het na te meten.

## 31. De vertaling had een tweede configuratie in zich

*Onderwerp: configuratie en onboarding · Status: geldig*

`mapping.ts` heette "de enige plek waar entity-ID's voorkomen". Dat klopte, en
was tegelijk het probleem: er stonden er víjf tabellen vol — zonetemperaturen,
actuatorbindingen, vermogenssensoren, de slimme meter en de bewoners — terwijl
`SiteConfig` diezelfde vijf dingen ook al bevatte.

Ze stonden identiek in. Met de hand gelijkgehouden, en niets bewaakte dat. Wie
de zoldersensor in `huis-cornelissen.json` wijzigde, kreeg een arbiter die
stilzwijgend de oude bleef uitlezen — en `relevantEntities()` voegde beide toe,
dus zelfs de eventfilter merkte er niets van.

*Dat is niet alleen fase-6-werk.* Het was een openstaande fout in de draaiende
installatie, van precies de klasse waar dit project voor bestaat: twee plekken
die moeten kloppen, zonder dat iets het controleert.

*Besluit:* de vertaling leest de bindingen uit `SiteConfig`. De tabellen zijn
weg.

*Bewezen in plaats van aangenomen.* Acht tests wijzigen elk een stuk van de
configuratie en eisen dat de vertaling meebeweegt — een andere zoldersensor, een
extra zone, een andere slimme meter, andere bewoners. Ze faalden allemaal tegen
de oude code, met het bewijs erbij: de vertaling las 99 waar de configuratie 21,5
zei. En de replay-harness gaf na de verbouwing over 14.476 ticks bit-identieke
uitkomsten, dus er is geen besluit veranderd.

*De drift-test is van vorm veranderd.* Die las de broncode van `mapping.ts`, haalde
er elke entity-ID uit en eiste dat de filter ze kende. Met de tabellen weg is dat
een bewaking op steeds minder; de sterkere garantie is nu dat de filter een
*andere* configuratie volgt. Beide staan er: de oude voor wat er nog letterlijk
in de code staat, de nieuwe voor wat de configuratie aandraagt.

*Bijvangst:* de standby-afspraak (verwarmen ≤ 18, koelen ≥ 25) stond als vaste
waarde in de code voor precies de twee assist-airco's. Model én schema
ondersteunden `capabilities.standby` allang — alleen de configuratie zette hem
niet. Nu wel, en daarmee is het een eigenschap van het apparaat in plaats van een
conventie in de vertaling.

## 32. Wat in code stond kon niet per woning verschillen

*Onderwerp: configuratie en onboarding · Status: geldig*

Na besluit 31 stonden er nog vier groepen entity-ID's in `mapping.ts`: negen
legacy setpoint-helpers, de zon, twee timers, en de twee keuzelijsten waaruit de
modus komt.

Die laatste zijn het pijnlijkst. Het waren uitgerekend
`input_select.verwarming_modus` en `input_select.koel_strategie` die de 151
minuten uit besluit 8b veroorzaakten — doordat de code er maar één van kende.
Een tweede knop toevoegen was toen een codewijziging. Nu is het een regel in de
configuratie, en kunnen het er drie zijn.

*Besluit:* alles naar `SiteConfig`.

- `mode` — de keuzelijst, welke waarde "automatisch" betekent, de vertaaltabel
  van standen naar modi, en een lijst `handsOffWhen` van knoppen die "handen af"
  betekenen ongeacht de modus.
- `timers` en `sun` — gewoon verwijzingen.
- `migration.setpoints` — de helpers van het oude systeem, per zone en per
  modus. Ze horen bij `migration` en niet bij de kern, want zodra de overstap
  gemaakt is bestaan ze niet meer.

*Bijvangst die groter is dan hij lijkt.* Die negen helpers hadden elk een
hardgecodeerde terugvalwaarde — 20, 22, 19, 16, 18, 22,5 — die de setpoints uit
de configuratie herhaalden. Wéér twee plekken die moesten kloppen zonder dat
iets het controleerde. De terugval is nu de configuratie zelf: valt een helper
weg, dan is "wat de configuratie zegt" het juiste antwoord, en een los getal in
de vertaling was dat nooit.

*Een waarschuwing erbij.* Het schema klaagt wanneer geen enkele stand naar
`handmatig` vertaalt én er geen `handsOffWhen` is: dan kan de bewoner de
regeling nergens loslaten. Waarschuwing en geen fout — een woning zonder die
knop mag bestaan.

*Bewijs.* De drift-test is omgedraaid. Hij eiste dat elk hardgecodeerd ID in de
filter zat; nu eist hij dat er **geen enkel** entity-ID meer in `mapping.ts`
staat. Dat is de sterkere garantie: wat er niet is kan niet afwijken. En de
replay-harness gaf ook na deze verbouwing over 14.476 ticks bit-identieke
uitkomsten.

*Wat dit waard is:* een tweede woning is vanaf hier een tweede JSON-bestand, en
geen codewijziging. Dat was de hele belofte van fase 6.

## 33. De uitrol vraagt het nieuwe image of het de oude configuratie snapt

*Onderwerp: uitrol en beheer · Status: geldig*

Fase 6b maakte `mode`, `timers` en `sun` verplicht in het schema. De
configuratie op de NAS gaat niet met git mee — die hoort bij de installatie
(besluit 21) — dus die had die velden niet. De dienst stopte bij het opstarten
met exitcode 1, `restart: unless-stopped` startte hem opnieuw, en zo verder.

Wat je zag was "de container blijft onverwachts stoppen". Wat er stond was een
keurige foutmelding met drie regels die precies zeiden wat er ontbrak — maar die
scrolde weg in een herstartlus.

*Dit is de tweede keer.* Besluit 25 ging over hetzelfde patroon bij
`docker-compose.yml`, met de les: "een detectie die geen controle wordt, is een
gemiste kans die je pas ziet als hij misgaat." `deploy.sh` wáárschuwde al dat de
configuratie afweek van git. Het gebruikte die kennis alleen niet.

*Waarom het hier niet mag zoals bij compose.* Daar is elk verschil fout, dus
stopt het script erop. Hier mág de configuratie afwijken: dat is de bedoeling.
Weigeren op "anders dan git" zou een correcte installatie blokkeren.

*Besluit:* de uitrol vraagt het nínuwe image of het de drááiende configuratie
kan lezen, en wisselt pas om als het antwoord ja is. `main.js --check-config`
laadt en valideert de configuratie en stopt — zonder Home Assistant, zonder
netwerk, in een wegwerpcontainer op hetzelfde image dat straks gaat draaien.

Dat toetst precies de goede vraag. Niet "is dit hetzelfde bestand als in git",
maar "kan de versie die zó gaat draaien hiermee overweg". Mislukt het, dan
blijft de oude container staan en zegt het script welk bestand je moet
overnemen.

*Volgorde is niet vrijblijvend:* ná het bouwen — het image moet bestaan om
ermee te kunnen toetsen — en vóór het omwisselen, want de oude container moet
nog draaien als het misgaat.

*Wat er nóg open ligt:* dit vangt een ongeldige configuratie. Het vangt niet dat
de configuratie geldig is maar naar entiteiten wijst die niet meer bestaan. Daar
is de failsafe voor, en die meldt het — maar pas als de dienst al draait.

## 34. Hybride SaaS — verborgen HA met een dunne agent

*Onderwerp: visie en principes · Status: geldig*

> **Langetermijnvisie.** Dit besluit stuurt wat we nú bouwen, maar er wordt
> voorlopig niets van geïmplementeerd. Het staat hier zodat de add-on van fase 6c
> de goede vorm krijgt, en niet omdat er aan een cloud wordt begonnen.

Het eindproduct is niet lokaal en niet cloud, maar allebei: een klein kastje bij
de klant met daarop Home Assistant als ónzichtbare driverlaag, onze agent
erbovenop, en een tabletapp aan de muur.

*Waarom niet puur cloud.* Doorgerekend op de eigen installatie: zeven van de
negen apparaten zijn in principe vanuit een server bereikbaar — Nest, LG ThinQ,
Tuya, SolarEdge, Buienradar. Twee niet, en juist de belangrijkste van die twee
is de P1-meter.

Het hele vermogensbudget hangt aan het netvermogen (besluit 13: het netvermogen
bévat het airco-verbruik al), hij staat in `criticalInputs`, en hij meldt zich
elke vijf seconden — in zijn eentje 88% van al het verkeer dat we doorlaten
(besluit 16). Datzelfde getal via een cloud op minuutbasis ophalen betekent
regelen op een gemiddelde in plaats van op wat er nú gebeurt. Dat is een ander
product.

*Waarom niet puur lokaal-zonder-HA.* Elke fabrikant heeft zijn eigen OAuth, rate
limits en voorwaarden. Voor één huis zijn dat er al vier. Die koppelingen zelf
onderhouden is een permanente kostenpost; de HA-gemeenschap doet het gratis en
voor duizenden apparaten. Dát is de waarde van HA in deze stack — niet het gemak,
maar dat "alle apparaten koppelen" zonder zo'n gemeenschap onbetaalbaar is.

*Waarom een tablet niet volstaat.* Een tablet is de bediening, niet de motor. Het
brein moet draaien als het scherm in slaapstand staat, in een la ligt of is
meegenomen.

*Gevolg voor wat we nu bouwen — en dit is de reden dat dit besluit nu al
opgeschreven wordt:* de add-on uit fase 6c **is** versie 1.0 van die agent. Zijn
drie taken zijn dezelfde in beide werelden:

1. **Filteren.** Gemeten: 213.808 gebeurtenissen per dag per huis, waarvan er
   34.920 overblijven. Op duizend huizen scheelt dat 2,1 tegen 13 GB per dag.
   Filteren hoort lokaal, altijd.
2. **Verbinden.** Lokaal met HA, straks eventueel uitgaand met een server.
3. **Veilig terugvallen.** Nu triviaal omdat de schaduwmodus toch niets stuurt.
   Zodra hij wél stuurt, moet er een lokale dodemansknop zijn voor een huis dat
   zijn brein kwijt is: een thermostaat houdt zijn setpoint, maar een airco die
   op `cool` stond blijft koelen.

Bouwen we de add-on zo, dan is de cloudstap later een verplaatsing van
`decide()` — mogelijk gemaakt door besluit 2, de pure kern — en geen
herschrijving. Dan kan het brein per klant links of rechts van de verbinding
draaien.

*Dit draait besluit 17 om,* en die meting ligt er inmiddels: op een Pi 5 kost de
winteranalyse 21,5 s per kwartier op één van vier kernen, met 110 MB piek en geen
meetbaar effect op de reactietijd van Home Assistant. Zie besluit 17b.

*Wat de AVG hiervan vindt.* `occupancy` legt vast wie wanneer thuis is. Zolang
dat op het kastje van de klant blijft is dat zijn eigen data. Zodra er een server
bij komt is het verwerking van persoonsgegevens, met alles wat daarbij hoort.
Een reden te meer om het brein zo lang mogelijk lokaal te houden.

*Harde eis voor de weergave, vastgelegd op verzoek:* achter Ingress moet de
pagina net zo snel aanvoelen als nu. Bij het opschrijven hiervan is dat geen
belofte maar een eigenschap: de frontend gebruikt uitsluitend relatieve paden
(`fetch('api/state')`, niet `/api/state`), wat precies is wat Ingress nodig
heeft, en de hele pagina weegt 59 kB. Het enige echte risico is de SSE-stroom
door de proxy; daarvoor staat `x-accel-buffering: no` al in de kop.

## 35. Een server draagt alleen wat hij draait

*Onderwerp: uitrol en beheer · Status: geldig*

De NAS kloonde de hele repository. Daar zit `HA export/` bij — 3,1 MB
entity-registers en dashboards, driekwart van alles — plus `legacy_code/` en
`ha-fixes/`. Naslag voor het ontwikkelen, op een machine die alleen de dienst
draait.

*Het is geen schijfprobleem.* 3,3 MB. De reden om het toch te doen is een
andere: het is de huishouding van een woning op een server die er niets mee doet.
Nu is dat de eigen NAS en een smaakkwestie. Zodra dit als kastje bij iemand
anders staat (besluit 34) is het dat niet meer, en dan is het goedkoper om de
gewoonte nu te hebben dan hem later in te voeren.

*Besluit:* `deploy.sh` zet sparse-checkout op `backend frontend config deploy`.
Werkmap van 4,2 MB naar 833 kB.

*Waarom cone-modus.* Die houdt de bestanden in de wortel altijd, en dat is hier
geen bijvangst maar een eis: `.dockerignore` moét naast de bouwcontext staan,
anders gaat alsnog de hele map de docker-daemon in — precies de fout uit
besluit 24, maar dan andersom.

*Idempotent en zelfmigrerend.* Staat het al goed, dan doet het script niets. Een
bestaande volle kloon ruimt zichzelf op bij de eerstvolgende uitrol; dat is
getest, net als dat een `fetch` + `merge --ff-only` erna gewoon doorloopt.

*Wat dit niet doet:* de geschiedenis blijft in `.git` staan (1,2 MB). Sparse
checkout haalt bestanden uit de wérkmap, niet uit de objectopslag. Een
`--filter=blob:none`-kloon zou dat wel doen, maar vereist een verse kloon en
maakt het uitchecken netwerkafhankelijk. Voor 1,2 MB is dat de verkeerde ruil.

## 36. De add-on is dezelfde dienst, niet een tweede

*Onderwerp: uitrol en beheer · Status: geldig*

De add-on had een eigen opstartpad kunnen krijgen: eigen configuratielezer,
eigen verbindingslogica, eigen manier om instellingen te vinden. Dat is de
gewone manier waarop een tweede uitrolvorm ontstaat, en het is ook de manier
waarop hij langzaam uit de pas gaat lopen met de eerste.

*Besluit:* `addon/run.sh` vertaalt en niets meer. Het leest de add-on-opties met
`bashio` en zet ze om naar precies de omgevingsvariabelen die de dienst al kende
van de NAS — `SHADOW_TICK_SECONDS`, `SHADOW_LOG_DIR`, `HEMS_WEB_PORT`. Daarna
`exec node dist/main.js`. Er draait één binary, met één opstartpad.

*Zelfs het zoeken van de configuratie is niet nagebouwd.* De lader zoekt vanaf
de werkmap omhoog naar `config/sites`; door in het script naar `/` te gaan vindt
hij `/config/sites` vanzelf. Daarmee blijft al zijn gedrag intact: één bestand is
vanzelfsprekend, meerdere geeft een fout die ze opsomt. Dat nabouwen zou een
tweede plek zijn die kan afwijken.

*Wat de Supervisor wegneemt.* `SUPERVISOR_TOKEN` staat in de omgeving en Home
Assistant zit op `ws://supervisor/core/websocket`. Geen long-lived token meer —
en daarmee ook niet de klasse problemen eromheen. `main.ts` herkent dat vanzelf;
wie `HA_URL` en `HA_TOKEN` zélf zet krijgt die nog steeds, zodat de NAS-uitrol
blijft werken zolang die draait.

*Ingress schrapt besluit 23's openstaande punt.* De weergave had geen inlog.
Achter Ingress zit hij achter die van Home Assistant. Er is bewust géén `ports:`
in het manifest: met een poort erbij zou hij daarbuiten óók bereikbaar zijn, en
dan is er niets gewonnen. Dat dit werkt zonder de frontend aan te passen is geen
toeval maar wel geluk: de pagina gebruikte al uitsluitend relatieve paden, en dat
is precies wat Ingress vereist.

*Eén ding is wél gedupliceerd, met reden.* Het script draait
`main.js --check-config` vóór de echte start. Op de NAS doet `deploy.sh` dat
vlak voor het omwisselen (besluit 33); hier kan dat niet, want de Supervisor
start ons gewoon. Zonder die controle levert een onleesbare configuratie een
herstartlus op waarin de foutmelding wegscrolt — precies wat er op 10 september
gebeurde.

*Terugval bij een hikkende Supervisor.* `bashio::config` haalt de instellingen
over de API. Is die even weg, dan start de add-on met de standaardwaarden en een
waarschuwing, in plaats van niet te starten. Drie instelbare getallen zijn geen
reden om de opname stil te leggen — en het maakt de add-on buiten Home Assistant
te draaien, en dus te testen.

---

## 37. De add-on wordt platgeslagen voordat de Supervisor hem bouwt

*Onderwerp: uitrol en beheer · Status: aangevuld door 118*

De add-on stond in `addon/`, met `COPY backend/...` en `COPY frontend/...` naar
een niveau hoger. Dat werkt bij een handmatige `docker build` vanuit de
projectwortel, en het werkt niet bij de Supervisor.

*Wat de Supervisor doet* (nagekeken in `supervisor/apps/build.py`, niet
aangenomen): hij koppelt uitsluitend de map van de add-on aan, read-only op
`/addon`, zet zijn werkmap daar en draait `docker buildx build .`. Alles
daarbuiten bestaat tijdens het bouwen niet. Er is geen instelling om dat te
verruimen; `build.yaml` kent alleen basisafbeelding, argumenten en labels.

*Besluit:* `addon/stage.ps1` slaat de boom plat tot de vorm die de Supervisor
wél kan bouwen — de bestanden van de add-on bovenin, `backend/` en `frontend/`
ernaast, 58 bestanden en een halve megabyte. De Dockerfile gaat uit van die
vorm en van geen andere. Eén Dockerfile, en het is degene die werkelijk
gebruikt wordt.

*Waarom geen tweede Dockerfile voor de handmatige bouw.* Dat is precies de
constructie uit besluit 36 die we daar afwezen: twee paden die uit de pas gaan
lopen, waarbij het pad dat je zelden gebruikt degene is die het eerst breekt.

*De winkelroute is dicht zolang de repository privé is.* Add-on-bronnen worden
met een gewone `git clone` opgehaald; er is geen plek voor inloggegevens.
Openbaar maken lost het bouwprobleem bovendien niet op — de context blijft de
add-on-map. Wat het wél zou vragen is een eigen, kleine, openbare repository
waarvan de wortel de platte add-on ís. Dat is waar `stage.ps1` naartoe werkt.
Tot dan: lokale add-on onder `/addons/`.

---

## 38. De ruwe HA-export hoort niet in versiebeheer

*Onderwerp: veiligheid · Status: geldig*

`HA export/core.config_entries` stond in de repository. Dat bestand is de bron
van waarheid over welke integraties er zijn — waarvoor het hier ook stond — maar
het bevat de gegevens waarmee die integraties inloggen: 63 werkende geheimen,
waaronder refresh-tokens van Google, een GitHub-token van HACS, en sleutels van
Home Connect, Hue, HomeWizard, SolarEdge, Tuya, Synology en Reolink.

Een refresh-token verloopt niet vanzelf. Wie het bestand heeft, houdt toegang.

*Besluit:* de ruwe export gaat niet in versiebeheer, ook niet in een privé
repository. Wat het onderzoek nodig had — welke integraties er zijn en hoe hun
gegevens zijn opgebouwd — staat in `core.config_entries.gemaskeerd.json`: per
domein het aantal koppelingen en de namen van de velden, met alle waarden
vervangen. Ook namen van installaties en apparaten zijn weg, want een titel als
`gateway-2326-9560-4553.local` is zelf een identificatie.

*Uit de geschiedenis, niet alleen uit de laatste commit.* Een bestand
verwijderen laat het staan in elke oudere commit. De geschiedenis is herschreven
en er is met een steekproef van vijf geheimen gecontroleerd dat ze in geen enkel
object meer voorkomen.

*Wat dit niet oplost.* GitHub ruimt onbereikbare objecten niet meteen op; een
oude commit kan nog even op zijn eigen hash opvraagbaar zijn. De repository is
nooit openbaar geweest, dus dit is opruimen en geen incident — maar het is de
reden dat de tokens hoe dan ook vervangen horen te worden.

*De rest is nagekeken.* Alle andere gevolgde bestanden zijn doorzocht op
token-patronen. Geen treffers. `secrets.yaml` is het lege voorbeeldbestand dat
Home Assistant zelf aanmaakt.

---

## 39. De modus en de timers horen bij de dienst, niet bij Home Assistant

*Onderwerp: kern en regeling · Status: geldig*

Om de add-on te laten starten moest een woning een `input_select` met zeven
standen hebben en twee `timer.`-entiteiten. Bij dit huis bestonden die, omdat de
oude YAML ze had aangemaakt. Bij iemand anders bestaan ze niet — en ze zelf
aanmaken zou schrijven naar Home Assistant zijn, wat besluit 15 verbiedt. De
dienst weigerde dus te starten bij precies de installatie waarvoor hij bedoeld
is.

*Besluit:* `mode` en `timers` in de configuratie worden optioneel. Ontbreken ze,
dan houdt de dienst ze zelf bij (`adapters/own-state.ts`). Staan ze er wel, dan
wint Home Assistant — per timer afzonderlijk, zodat een woning die alleen de
stabilisatietimer daar heeft staan niet ineens ook de andere daar moet hebben.

*Dit raakt de kern niet, en dat is geen toeval.* `state.ts` zei het al: timers
zijn invoer, geen bijwerking. De kern vraagt met een commando om een timer en
leest alleen `endsAtMs`. Tot nu toe beantwoordde het oude systeem die vraag door
zijn eigen `timer.pv_stabilisatie` te starten; nu kan de dienst het zelf. Aan
`decide()` is geen regel veranderd, en de replay over de volledige opname is
bit-identiek — byte voor byte hetzelfde rapport.

*Waarom niet de helpers aanmaken via de API.* Dat kan technisch: de add-on heeft
`homeassistant_api`. Maar dan is "de schaduwmodus schrijft niets" niet langer
een eigenschap maar een gewoonte met een uitzondering, en uitzonderingen op die
regel zijn precies wat je niet wilt in een dienst die straks wél gaat schakelen.
De interne stand kost minder en houdt de belofte heel.

*Wat er nog niet is: opslag.* Een herstart wist de stand. Voor de
stabilisatietimer is dat onbelangrijk — die loopt minuten. Voor de modus telt
het pas wanneer de dienst werkelijk schakelt; in de schaduwmodus is "terug naar
automatisch" ongevaarlijk. Zodra er geschakeld wordt hoort hier een bestandje
bij.

*`timers.manualOverride` is nu ook optioneel.* Bij het nakijken bleek dat niets
in de kern hem uitleest — hij wordt alleen meegedragen. Hem eisen was een eis
zonder doel. Het veld blijft bestaan omdat de detectie van "de bewoner heeft
zelf iets gedaan" er straks op landt; die informatie komt nu nog van het oude
systeem, dat de timer zelf startte.

*Er zit nog geen knop op.* `ShadowRunner.setMode()` bestaat, maar er is geen
HTTP-eindpunt. De weergave is read-only (besluit 23) en dat veranderen is een
eigen besluit — het komt aan de orde bij de onboarding, die de eerste keer is
dat de pagina iets terugschrijft.

---

## 40. Het schema weigert alleen nog op wat er echt niet zonder kan

*Onderwerp: configuratie en onboarding · Status: geldig*

Om te starten moest een woning 158 waarden aanleveren met 34 entity-ID's.
Bijna alles was verplicht, en dat leek verdedigbaar: hoe explicieter de
configuratie, hoe minder verrassingen. Maar de meeste van die waarden zijn
keuzes waar een nieuwe gebruiker nog geen mening over heeft — een schakelband,
een thermische massa, drie draaitijden, een setpoint per modus per zone. Dat is
geen configuratie meer maar een examen, en je slaagt er pas voor nadat je het
systeem al kent.

*Besluit:* er blijven drie levensaders over. Een **tijdzone**, want zonder die
verschuift de hele dagindeling zonder dat iemand het merkt. Minstens één
**zone**, want anders is er niets om te regelen. Minstens één **apparaat**,
want anders is er niets om mee te regelen. Het kleinste geldige bestand is
daarmee twaalf regels.

*De regel waarmee de rest is afgewogen:* een standaardwaarde mag, zolang fout
zijn ongevaarlijk of behoudend is. Een verkeerd geraden schakelband kost
comfort. Een verkeerd geraden `canHeat` laat de regeling verwarmen met een
apparaat dat dat niet kan. Die tweede soort blijft verplicht — net als de
thermometer van een zone, en het vermogen van een assist-apparaat.

*Dat laatste is niet willekeurig.* Comfort en heat-assist vragen `budgetW: 0`
en worden nooit door het vermogensbudget tegengehouden. `pv-surplus` verdeelt
juist wél, en een apparaat dat nul watt claimt past altijd — hoe weinig er ook
over is. Daar is raden niet ongevaarlijk maar precies het probleem. Vandaar:
`estimatedW` mag ontbreken bij een `primary`, niet bij een `assist`.

*Koelen wordt nooit verzonnen.* De standaard-setpoints regelen alleen
verwarmen. Een koeldrempel raden zou een airco kunnen laten draaien op een
getal dat wij hebben bedacht.

*Degraderen in plaats van stilvallen.* Zonder netmeting wordt `pv-surplus`
werkelijk uit de lijst gehaald, met een melding. Hem laten staan zou hem laten
rekenen met een gridPowerW van nul: elke ronde een budget van vijftig watt,
waar niets op start. Dat is geen werkende regeling maar een stille — en stil
mislukken is wat dit project overal probeert te vermijden.

*Een leeg huis is een bewoond huis.* `some()` op een lege lijst geeft false, en
dat betekende: geen `person.`-entiteiten ingesteld, dus altijd afwezig, dus
altijd de zuinige setpoints. Een installatie die zichzelf stilzwijgend koud
houdt. Wanneer we het niet weten raden we nu de comfortabele kant.

*Wat het niet is: soepeler worden over fouten.* Een veld dat er wél staat maar
niet deugt, is nog steeds een fout. Ontbreken en verkeerd zijn is niet
hetzelfde.

*De draaiende opname merkt er niets van.* `huis-cornelissen.json` vult alles
zelf in, dus geen enkele terugval treedt in werking. De replay over de volledige
geschiedenis levert opnieuw byte voor byte hetzelfde rapport.

---

## 41. De ontdekking stelt voor en besluit niet

*Onderwerp: configuratie en onboarding · Status: geldig*

Na besluit 40 is het kleinste geldige bestand twaalf regels. Maar in die twaalf
regels staan entity-ID's, en die vind je alleen door in de
ontwikkelaarshulpmiddelen van Home Assistant te graven. De drempel was verlaagd,
niet weggehaald.

*Besluit:* `--discover` leest de registers en stelt een configuratie voor. Elke
keuze komt terug met de reden en de alternatieven, en wat geraden is heet
geraden. Het schrijft nooit over een bestaand bestand heen.

*Alleen lezen, en dat is afgedwongen.* `HaClient.query` kent een witte lijst met
vier opdrachten: de drie registers en `get_config`. Alles daarbuiten werpt, net
als `callService` zonder schrijfrechten (besluit 15). Een uitzondering op die
regel zou weinig waard maken dat de regel bestaat.

*Twee dingen die dit ontwerp bepaalden komen uit echte data, niet uit de
documentatie.* In de gemeten woning hadden 3 van de 2.507 entiteiten een eigen
`area_id`; de rest erft het gebied van zijn apparaat. En zonder filter op
`entity_category` wordt de schijftemperatuur van een NAS een
woonkamerthermostaat — van de 36 temperatuursensoren daar was de meerderheid
diagnostisch.

*Niet kiezen is soms het antwoord.* De eerste versie viel voor de
buitentemperatuur terug op "een thermometer die aan geen enkel gebied hangt".
Op de echte installatie leverde dat achttien kandidaten op, en de eerste was
een Formule 1-sensor. Het veld is optioneel; een verkeerde keuze kost meer dan
geen keuze. Nu worden de kandidaten getoond en kiest de bewoner.

*Het voorstel wordt door het eigen schema getoetst.* Dat is een test, en die
test vond meteen een fout in besluit 40: de standaard-setpoints waren vaste
getallen, terwijl haalbaarheid van het apparaat afhangt. Vakantie op 12 °C is
onmogelijk voor een airco die bij 16 begint, en de samenhangscontrole wees het
voorstel terecht af. Nu worden alleen de *ingevulde* setpoints binnen bereik
geschoven; wat de bewoner zelf opschrijft blijft staan en mag gerust een fout
opleveren.

*Kan een zone niet verwarmen, dan verdwijnen de ingevulde verwarmingsdoelen* —
en er komt geen koeldoel voor in de plaats. De zone doet dan niets, en dat is
eerlijker dan een getal verzinnen waarop een airco gaat draaien.

*Wat het nog niet kan.* Een klimaatapparaat met een ingebouwde thermometer maar
zonder losse sensor levert geen zone op. Op de gemeten woning kostte dat de
badkamer. Dat vraagt een verwijzing naar een attribuut in plaats van naar een
entiteit, en dat is een modelwijziging — een eigen besluit waard, wanneer
blijkt dat het knelt.

---

## 42. De weergave mag schrijven waar Home Assistant de deur bewaakt

*Onderwerp: veiligheid · Status: aangevuld door 97*

Besluit 23 legde vast dat de weergave alleen leest, en besluit 29 maakte daar
een muur van: alles wat geen GET of HEAD is krijgt 405, vóór de routering, zodat
een nieuwe route die grens niet per ongeluk kan omzeilen. Dat was geen
overdrijving. Deze dienst houdt een token met volledige toegang tot Home
Assistant vast, en de pagina had geen enkele inlog.

Maar een onboarding die niets kan wegschrijven is een folder.

*Besluit:* er komt precies één deur in die muur, op één pad, en hij bestaat
alleen wanneer de dienst weet dat er een inlog vóór zit. Achter Ingress is dat
zo: Home Assistant heeft de bezoeker dan al vastgesteld, en het manifest
publiceert bewust geen `ports:` — er is geen route van het netwerk naar die
poort omheen.

*De schakelaar staat in `main.ts` en niet in de server.* De server weet niet
waar hij draait; `main.ts` wel. Zonder Supervisor wordt de onboarding niet
aangemaakt, en dan bestaat de route niet — ook niet ongebruikt.

*Er is één uitzondering, en die is expliciet.* `HEMS_ONBOARDING=1` zet hem ook
buiten de add-on aan, met een waarschuwing bij het starten. Dat is dezelfde
vorm als `HEMS_WEB_PORT`: luisteren is een keuze die je maakt. Zonder die
schakelaar zou de deur alleen achter Ingress bestaan en dus nergens uit te
proberen zijn — en een deur die je niet kunt testen, test je op de draaiende
dienst.

*Ontbreken is geen fout meer.* Een verse installatie heeft geen configuratie,
en dat is de normale toestand van iemand die net begint. De add-on start nu, en
regelt niets tot er iets is ingesteld. Wat er staat maar niet deugt blijft wél
een opstartfout: dat moet gerepareerd worden, niet overschreven (besluit 33).
`ConfigError` heeft daarvoor een `soort` gekregen, zodat dat onderscheid in de
code staat en niet in een tekstvergelijking.

*De pagina stuurt geen configuratie.* Ze stuurt antwoorden op vragen die de
dienst heeft gesteld. Wat een antwoord betekent — een veld zetten, een zone een
andere thermometer geven, een dubbel apparaat eruit halen inclusief de
verwijzingen ernaar — staat in `discovery.ts`, op één plek, met tests. Zou de
pagina de JSON zelf samenstellen, dan moest de vorm ervan op twee plekken
kloppen, en dat is precies wat besluit 29 uit `mapping.ts` heeft gesloopt.

*Vier sloten op het schrijven zelf.* Een antwoord dat niet in de aangeboden
keuzelijst stond wordt genegeerd. Het resultaat gaat door het gewone schema
voordat er iets op schijf komt. Een bestaand bestand wordt nooit overschreven.
En er wordt niets geschreven zolang er überhaupt een configuratie staat.

*Dat vierde slot ontbrak, en dat kostte diezelfde avond de add-on.* Het derde
keek alleen of het bestand dat wíj zouden schrijven al bestond. Naast
`huis-cornelissen.json` verscheen daardoor `mijn-huis.json`, de lader weigerde
te kiezen tussen twee configuraties — terecht — en de dienst startte niet meer
op. Het bestaande bestand was keurig beschermd; de installatie niet.

De onboarding is er voor een lege installatie. Wie er al een heeft en opnieuw
wil beginnen, zet het oude bestand zelf opzij: één handeling, en zichtbaar. De
weergave zegt dit nu vóórdat er iets te klikken valt en verbergt de knop, want
een knop die altijd weigert is erger dan geen knop.

*Gemeten aan de echte woning.* Het voorstel komt uit op drie zones en vijf
apparaten, met vijf open vragen: de buitentemperatuur, de netmeting, welke
thermometer voor de zolder geldt, en twee keer welke van twee integraties
hetzelfde apparaat aanstuurt. Na beantwoorden blijven er drie apparaten over en
komt het bestand door `--check-config` heen.

---

## 43. Een meetwaarde mag in een attribuut zitten

*Onderwerp: configuratie en onboarding · Status: geldig*

Besluit 41 noemde het als bekende beperking: een kamer met een thermostaat of
airco die zijn eigen temperatuur meet, maar zonder losse `sensor.`-entiteit,
kon geen zone worden. Bij de gemeten woning kostte dat de badkamer. En het is
geen randgeval — een apparaat met een ingebouwde thermometer maakt daar lang
niet altijd een aparte entiteit voor aan.

*Besluit:* `Zone.temperature` en `Zone.humidity` zijn een `Meetpunt` geworden:
een verwijzing die optioneel een attribuut noemt.

```json
"temperature": "sensor.woonkamer_temperatuur"
"temperature": { "id": "climate.thermostaat_badkamer",
                 "attribute": "current_temperature" }
```

*Dit kostte bijna niets, en dat is geen toeval.* Beide adapters — de live-
adapter en de replay-harness — konden attributen al lezen; `EntitySource` had
`attrNumber` van het begin af aan, omdat het setpoint van een klimaatapparaat
ook een attribuut is. Wat ontbrak was een manier om het op te schrijven. De
kern merkt er niets van: die krijgt een getal.

*Een losse sensor gaat altijd voor.* De thermometer in het apparaat zit bij de
uitblaas of tegen het plafond en leest daardoor anders dan de kamer. Bruikbaar,
maar tweede keus — en de ontdekking zegt dat er ook bij, in plaats van het
verschil te verzwijgen.

*Luchtvochtigheid langs dezelfde weg.* Die is waarneming en geen invoer
(besluit 30), dus een minder nauwkeurige bron verandert daar geen regelgedrag.

*Gemeten aan de echte woning.* Het voorstel gaat van drie naar vier zones, en
in de schaduwmodus leest de badkamer 22,5 °C via `current_temperature`. De
korte vorm blijft een gewone tekst, zodat een bestand er niet ingewikkelder
uitziet dan het is.

---

## 44. De assistent is een vierde voorsteller, geen baas

*Onderwerp: visie en principes · Status: geldig*

Het doel is een assistent waaraan je kunt vragen waarom het koud is, en die je
kunt zeggen dat de airco wel wat warmer mag — desnoods met spraak. De
verleiding is om zo'n model rechtstreeks aan de apparaten te knopen. Dat is
precies wat hier niet gebeurt.

*Besluit:* het systeem kent al `Intent` — strategieën stellen voor, de arbiter
beslist. Een assistent wordt daar een voorsteller bij. Hij leest het
`Explanation`-object en zet een verzoek om in een intentie. **Hij roept nooit
zelf een dienst aan.** Dezelfde muur als besluit 15 en 42: geen afspraak maar
een grens in de code.

*Wat dat gratis oplevert.* Het vermogensbudget, de draaitijden, de failsafe en
de handen-af-knop blijven onverkort gelden voor een verzoek van de bewoner.
En een afwijzing is al in woorden beschikbaar: `blockedBy:
surplus_insufficient` is "kan nu niet, er komt te weinig van het dak". Een
assistent die alleen "oké" of "dat lukt niet" kan zeggen is een speeltje; deze
kan zeggen waarom, omdat de arbiter dat toch al opschrijft.

*Er is minder taalmodel nodig dan het lijkt.* Drie verschillende taken:
zinsherkenning ("zet de woonkamer een graadje warmer") kan Home Assistant
Assist lokaal en deterministisch; uitleg in woorden is een sjabloon over het
`Explanation`-object en is daarmee altijd waar; alleen open vragen ("was het
gisteren duurder?") vragen werkelijk een model. De eerste twee geven het
grootste deel van het gevoel, exact en gratis.

*De getallen komen uit de data, alleen de zinnen uit het model.* Een assistent
die zegt dat de zolder 24 graden is terwijl het er 19 is, sloopt het
vertrouwen sneller dan een saaie tabel het opbouwt.

*Hardware, nuchter.* Whisper en Piper draaien prima op een Pi 5; een taalmodel
niet comfortabel. Spraak lokaal, het model elders — en de regeling moet blijven
werken wanneer dat model wegvalt. Dat laatste is geen detail maar een eis.

*Waarom dit uniek is, en waarom niet.* Een taalmodel aan een thermostaat knopen
kan iedereen. Het verschil is dat dit model iets echts te vertellen heeft;
bijna elk ander systeem moet een reden verzinnen omdat er geen besluit ligt dat
zichzelf uitlegt.

---

## 45. Een bewoner ziet nooit een entity-ID

*Onderwerp: weergave · Status: geldig*

De weergave die er nu staat is een instrumentenpaneel voor één gebruiker die
weet wat een arbiter is. Dat blijkt overal: `budget 1106/1972 W`,
`geblokkeerd: ac-zolder cool — stabilisation_active`, en een onboarding die
`climate.air_conditioning_woonkamer_2` in een keuzelijst zet.

Die laatste is het scherpste voorbeeld, want het is zelfgemaakt: de naam *Airco
woonkamer* en het gebied *Woonkamer* staan gewoon in het register. De
ontdekking leest ze en gooit ze in de weergave weg.

*Besluit:* in een bewonersweergave komen geen entity-ID's, geen blokkadecodes
en geen domeintermen voor. Namen komen uit Home Assistant — `friendly_name` en
de gebiedsnaam — en codes worden vertaald. Die vertaling bestaat al voor de
blokkaderedenen in `app.js`; die lijn trekken we door.

*Twee publieken, dezelfde gegevens.* Het instrumentenpaneel blijft bestaan, met
watts en codes en entity-ID's, want dat is wat je nodig hebt om te zien wat de
arbiter denkt. Daarnaast komt een bewonersweergave op precies dezelfde
`Explanation`. Geen tweede waarheid, wel een tweede taal.

*Waarom nu vastgelegd en niet straks gebouwd.* Het bewonersdashboard heeft pas
zin wanneer de dienst werkelijk schakelt — een mooie interface waarin je niets
kunt veranderen is een screensaver. Maar zonder deze regel groeit alles wat we
tussentijds bouwen verder de verkeerde kant op, en "dat maken we later mooi"
is hoe het nooit gebeurt.

---

## 46. Het huis leert wat het ís, niet wat het moet doen

*Onderwerp: visie en principes · Status: geldig*

Er zit leren in dit systeem, en er zit bewust geen leren in. Het onderscheid
loopt precies langs de grens tussen wereldbeeld en beleid.

*Wordt uit data geleerd:* hoe snel elke kamer afkoelt per graad verschil met
buiten, wat een apparaat werkelijk levert in graden per uur, hoe lang
voorverwarmen duurt bij dit weer, hoeveel zon er vanmiddag komt. Dat is het
wereldbeeld — wat het huis ís.

*Blijft vaste logica:* wanneer een zone om warmte vraagt, hoe overschot bij
schaarste wordt verdeeld, dat handmatig altijd wint, dat een assist-apparaat
wijkt voor comfort. Dat is beleid — wat het huis moet doen.

*Waarom die grens er is.* `decide(toestand, configuratie, tijd)` is zuiver:
dezelfde invoer geeft over een jaar hetzelfde antwoord. Dat is wat het mogelijk
maakte om na drie ingrijpende verbouwingen te zeggen dat de replay over 14.476
ticks byte voor byte identiek was. Een beleid dat zichzelf bijstelt maakt die
zin onmogelijk — en belangrijker: dan is "waarom staat de airco aan?" niet meer
te beantwoorden met een reden, alleen met "omdat het model dat vond".

*Voorspellingen mogen wél uit een model komen.* Zon, prijzen, aanwezigheid. Die
gaan als invoer de arbiter in en staan als getal in het logboek. Is de
voorspelling fout, dan is het besluit nog steeds navolgbaar: er stond gewoon
iets verkeerds in.

*En er is een praktische kant.* Eén huis, een handvol apparaten, een paar
seizoenen. Dat is te weinig data om gedrag uit te leren, en veel te weinig om
op te mogen experimenteren. Een regeling die verkent is een huis dat op dinsdag
koud is.

---

## 47. De opbrengst van de panelen is de instralingsmeter

*Onderwerp: meten, data en analyse · Status: geldig*

Het thermische model van fase 7 heeft drie termen: warmteverlies naar buiten,
wat een apparaat levert, en hoeveel de zon een kamer verwarmt. Voor die derde
stond er alleen `sun.sun` in het logboek — boven of onder de horizon. Dat is te
grof: een heldere februarimiddag en een grijze zijn allebei "boven".

*Besluit:* `solarProduction` komt in de configuratie en de gemeten waarde gaat
mee het beslislogboek in, als `zonW`. Een woning met panelen heeft daarmee de
beste instralingsmeter die er is al in huis staan — betere data dan een
weerdienst, want hij meet wat er op dít dak valt.

*Zelfde behandeling als de buitentemperatuur (besluit 30).* Waarneming, geen
invoer. De regeling leest hem niet, en de test die dat bewaakt is uitgebreid
zodat hij nu beide velden dekt in plaats van alleen de temperatuur.

*Waarom nu en niet in maart.* Precies de les van vorige week: een kolom die je
niet opneemt is een winter die je niet terugkrijgt. Toen ontbrak de
buitentemperatuur, nu deze. Het kost een halve dag en het scheelt een jaar
wachten.

*De ontdekking stelt hem voor,* met de eis dat de sensor in watt meet — een
omvormer die in kW rapporteert kan ook, maar dan klopt de eenheid in het
logboek niet meer met de rest. Bij deze woning wordt dat
`sensor.solaredge_huidig_vermogen`.

*De datasetmeter telt hem mee.* Zolang de kolom leeg blijft, staat hij bij de
ontbrekende invoer. Anders zou de meter volledigheid melden die er niet is.

*Aanvulling (29 november 2026):* sinds [364] begrenst de opbrengst, samen met
het net, wat apparaten zonder stroommeter aan ruimte geven. De kern leest het
veld nog steeds niet; de adapter rekent er het verbruik van het huis mee uit.

---

## 48. De dataset komt er met een knop uit, als tar.gz

*Onderwerp: meten, data en analyse · Status: geldig*

De opname van de NAS halen ging via de Samba-share, met een PowerShell-script
dat het pad hardgecodeerd had. Dat werkt zolang je thuis bent met de juiste
schijf gekoppeld. De weergave staat er al; een knop erbij is minder werk dan
dat script onderhouden.

*Besluit:* `/api/export` levert alle dagbestanden als één gzipte tar.

*Waarom tar en niet één samengevoegd NDJSON.* Dat plakt prima aan elkaar, maar
dan is de dagindeling weg — en `findLogFiles` zoekt juist naar
`decisions-JJJJ-MM-DD.ndjson`. Een export die je niet in de divergentietool kunt
terugzetten is een archief en geen dataset. Uitgepakt krijg je een map die je
rechtstreeks aan `--benchmark` of de analyse kunt voeren.

*Met de hand geschreven, geen pakket.* Een ustar-kop is 512 bytes met velden op
vaste posities; minder code dan de afhankelijkheid waard is voor een dienst die
maanden onbewaakt draait. `zlib` zit al in Node. De test pakt het archief uit
met de `tar` van het systeem en legt de inhoud naast het origineel — een
verkeerde checksum of een vergeten vulblok levert een bestand op dat er prima
uitziet en dat niets opent.

*Streamend, niet in het geheugen.* De opname is 50 MB en wordt een winter lang
groter. Alles eerst inlezen zou de dienst die de opname máákt kunnen omleggen.

*Wat dit wél verandert aan besluit 23.* De weergave heeft geen inlog, en dit
maakt de volledige opname downloadbaar voor wie op het netwerk zit. Dat is meer
dan de pagina al toonde: per minuut, maanden terug, inclusief wanneer er niemand
thuis was. Geen wachtwoorden en geen tokens, maar wel het gedrag van een
huishouden. Achter Ingress is dat geen punt; op de NAS is het een reden te meer
om er geen portforward op te zetten.

*De knop verschijnt alleen wanneer er iets te halen valt,* met het aantal dagen
en de omvang erbij. Het verschil tussen 3 MB en 300 MB bepaalt of je erop klikt
terwijl je op je telefoon zit.

---

## 49. De schaduw meet zijn eigen geschiedenis

*Onderwerp: kern en regeling · Status: gecorrigeerd door 49b*

`minutesSinceChange` leest `ActuatorState.lastChangeMs`, en de vertaling vulde
dat met `source.changedAt(climateEntity)` — de laatste schakeling van het échte
apparaat. In de schaduwmodus stuurt de arbiter niets (besluit 15), dus staat dat
apparaat waar het oude systeem het zette, meestal al uren. Daardoor was de
verstreken tijd vrijwel altijd groot en bleven `minRunMinutes` en
`minRestMinutes` zonder werk. Hetzelfde gold voor `currentZoneAction` in
`context.ts`, dat dezelfde stand leest om te bepalen of een zone al aan het
koelen was: ook de hysterese keek naar het oude systeem.

Over het augustusvenster was 57% van de ritten van `ac-zolder` korter dan de
ingestelde ondergrens van 15 minuten, over het septembervenster 50%. Niet omdat
de grens verkeerd stond, maar omdat hij de verkeerde geschiedenis las.

*Besluit:* de schaduw houdt een eigen boekhouding van wat de apparaten zouden
doen, gevuld met precies de commando's die de arbiter gaf
(`adapters/shadow-actuators.ts`). De vertaling legt die over de stand uit Home
Assistant. Weglaten geeft het oude gedrag, en dát is het juiste zodra de
actuator-laag werkelijk schakelt: dan ís het echte apparaat het antwoord.

*Niet hetzelfde als `OwnState`.* Die houdt bij wat de dienst bezit omdat Home
Assistant het niet heeft — modus en timers (besluit 39). Dit houdt bij wat er
niet is. Eigendom tegenover veronderstelling, dus aparte modules.

*Wat er meetbaar aan verandert.* Over beide vensters is nu 0% van de ritten
korter dan de ondergrens, tegen 21–57% ervoor. De mediane rit van `ac-zolder`
gaat van 10,0 naar 23,0 minuten (augustus) en van 12,5 naar 23,5 (september).
`min_run_not_elapsed` gaat van 31 naar 266 keer in september, `min_rest_not_-
elapsed` van 203 naar 697. De grenzen dóen nu iets, en dat is aantoonbaar in
plaats van aannemelijk.

*Het aantal wisselingen is tussen de twee opstellingen niet vergelijkbaar,* en
dat is geen detail. Zonder eigen stand staat het apparaat altijd `off`, en
`windDownIntent` laat een uitgeschakeld apparaat met rust — de afbouwketen
(koelen → standby → uit) was daardoor onbereikbaar en werd nooit geteld. De
oude cijfers zijn dus geen ondergrens voor het geklapper, ze zijn een
halfgelopen toestandsmachine. Het aantal ritten is de maat die wel vergelijkt.

*De gemeten vermogens blijven gemeten, met één regel erbij.* Wijkt de
veronderstelde stand af van de echte, dan meet die sensor een ander apparaat en
is de waarde onbruikbaar in plaats van verkeerd. Beide lezers —
`reclaimableW` en `claimW` — vallen dan terug op `estimatedW`, precies waar die
schatting voor is. Zonder die regel telt `reclaimableW` de gemeten 0 W van een
echt apparaat dat uit staat, terwijl het veronderstelde apparaat draait en dus
wél terug te winnen is.

*Wat dit blootlegt en nog geen besluit heeft.* Met werkende grenzen draait de
arbiter zijn airco's in het septembervenster 1.610 minuten terwijl het huis
netstroom invoert en het echte apparaat stilstond — ruwweg 22 kWh in 10,6 dagen,
als bovengrens. Slechts 266 van die momenten zijn `min_run_not_elapsed`; het
merendeel komt doordat het budget een draaiend apparaat aanvaardt, want zijn
eigen opname staat in `reclaimableW` en er is 50 W tolerantie. Dat is
`reclaimableW` die doet wat hij moet — niet uitschakelen voor een korte dip —
maar het betekent wel dat "wij koelen alleen op eigen stroom" niet houdbaar is
zoals het nu staat. Hoort bij besluit 50 over de comfortvloer voor koelen.

*Achteraf: dit getal was grotendeels een fout in de schaduw zelf.* Zie 49b
hieronder. Na de correctie blijft er ruwweg 2 kWh per tien dagen over.

*Wat er niet in zit.* `producing` blijft het echte apparaat: of een apparaat
werkelijk warmte levert is natuurkunde, en die rekenen we niet door zolang er
geen thermisch model is. Dit raakt alleen heat-assist. De temperatuur blijft
ook de gemeten temperatuur — dit is een schaduwvergelijking en geen gesloten
simulatie. Daardoor is het bovenstaande een bovengrens: onder echte regeling was
de zone eerder koud en de vraag eerder weg.

*De replay blijft bit-identiek* (938 bytes, sha256 `81a74044…`), want die geeft
geen eigen stand mee. `tools/onderzoek/decision-49.ts` rekent het verschil door over
beide vensters.

### 49b. De veronderstelling blijft bij de meter en bij de bewoner

*Onderwerp: kern en regeling · Status: geldig*

De 22 kWh hierboven klopte niet, en de fout zat in de boekhouding van 49
zelf. Op twee plekken liet de veronderstelde stand zich los van wat er werkelijk
gebeurde.

*Het budget rekende met een ander huis dan de meter.* Beschikbaar is
`−net + terugwinbaar + tolerantie`. Het netvermogen is gemeten aan het échte
huis, maar terugwinbaar volgde de veronderstelde apparaten. Draaide onze airco
en de echte niet, dan telde hij voor 750 W als terugwinbaar terwijl de meter
hem nooit zag. Bij 30 W invoer zag de arbiter 770 W ruimte waar er 20 was, en
bleef hij draaien waar hij onder echte regeling zou afbouwen.

*Besluit:* de adapter geeft wat de échte apparaten opnemen apart mee
(`PowerState.observedDrawW`), en de kern rekent terugwinbaar daarmee. Dan valt
de veronderstelling precies weg uit de ruimte: `−net + echt verbruik +
tolerantie` is de basislast van het huis, ongeacht welk apparaat er in welke
versie draait. Het logboek blijft daarmee de werkelijkheid — gemeten net,
werkelijk verbruik — en dat moest ook: de weergave toont `gridPowerW` als de
P1-meter, en de divergentie-analyse rekent netstroom aan het oude systeem toe
met `reclaimableW` als "wat er echt draaide". Met de boekhouding van 49 op de
NAS zou die analyse de veronderstelde apparaten zijn gaan tellen. Zonder
schaduw geeft de adapter het veld niet mee en rekent de kern zoals altijd.

*In handmatig bleef de veronderstelling hangen.* Dan geeft de arbiter bewust
geen commando's (besluit 8), dus hield de boekhouding zijn laatste opdracht
vast — terwijl de bewoner het echte apparaat allang anders had gezet. In het
septembervenster: 589 minuten een veronderstelde woonkamer-airco die "koelde"
terwijl hij uit stond.

*Besluit:* zolang de bewoner stuurt, laat de boekhouding los en geldt het echte
apparaat (`SchaduwApparaten.volg`). Onder echte regeling pakt de arbiter het na
handmatig ook op vanaf de stand waarin de bewoner het achterliet. Behalve bij de
failsafe: die stuurt ook in handmatig de assist-apparaten uit, en die commando's
gelden.

*En het meetscript maakte dezelfde fout.* `decision-49.ts` onthield het laatst
gegeven commando als stand. Na handmatig hoeft de arbiter niets te sturen — het
echte apparaat staat al uit — en dan telde het script een airco die koelde. Het
meet nu de stand waarmee de arbiter de minuut ingaat.

*Wat er overblijft* aan draaien tijdens invoer, met het echte apparaat stil, als
bovengrens:

| | augustus | september |
| --- | --- | --- |
| besluit 49 zoals vastgelegd | 5,3 kWh | 22,1 kWh |
| met 49b | 2,0 kWh | 2,0 kWh |
| met 49b en 51 | 1,8 kWh | 1,9 kWh |

Dat is ongeveer 0,2 kWh per dag: de prijs van `minRunMinutes`. Een apparaat dat
start en een kwartier moet blijven draaien, draait soms door een wolk heen. Dat
is waar de draaitijd voor bestaat, dus hier hoort geen apart besluit over een
"dip-grens" bij — de vraag uit besluit 49 is beantwoord.

---

## 50. Comfort mag koelen boven een plafond, ook op netstroom

*Onderwerp: kern en regeling · Status: geldig*

Comfort stelt alleen voor voor `primary`-apparaten, en in dit huis kan geen
enkele primary koelen: de Nest en de badkamerthermostaat verwarmen alleen. De
airco's zijn `assist`, en assist draait uitsluitend op overschot. Er bestond dus
geen comfortpad voor koelen. De zolder heeft zelfs helemaal geen primary. Op
een bewolkte dag van 28 graden koelt er niets, hoe warm het ook wordt. In het
septemberlogboek zat de woonkamer 96,6% van de tijd meer dan een halve graad
boven zijn doel — geen storing, een ontbrekend pad.

*Besluit:* een zone kan een `comfortMaxC` krijgen. Boven dat plafond, met de
gewone hysterese van de zone, stelt comfort koelen voor op het eerste apparaat
in de zone dat kan koelen — met `budgetW: 0`, dus onblokkeerbaar.

*Een plafond en geen doel.* Hij koelt tót het plafond, niet door naar het
koeldoel. "Het mag niet warmer worden dan dit" is iets anders dan "het moet hier
naartoe", en dat verschil is het grootste deel van de rekening. Naar het
koeldoel laden blijft het werk van pv-overschot, op eigen stroom.

*Alleen waar geen primary kan koelen.* Kan die het wel, dan verdedigt het
koeldoel al een strengere grens en voegt een plafond niets toe behalve een
tweede voorstel dat afgewezen wordt.

*Geen standaardwaarde.* Koelen op netstroom is een keuze met een prijs, en die
maakt de bewoner, niet het schema. Weglaten geeft het gedrag van vóór dit
besluit. Een plafond onder het koeldoel levert een waarschuwing: dan is de dure
regel strenger dan de zuinige en koelt hij altijd op netstroom.

*Wat de hoogte kost, over beide vensters* (`tools/onderzoek/decision-50.ts`, met
besluit 49 aan). De betrouwbare kolom is hoe lang de zone boven het plafond zat,
want die hangt niet af van wat koelen met de temperatuur doet:

| plafond | woonkamer aug | woonkamer sep | zolder aug | zolder sep |
| --- | --- | --- | --- | --- |
| 26 °C | 5% | 1% | 5% | 2% |
| 25 °C | 34% | 7% | 14% | 11% |
| 24 °C | 90% | 51% | 45% | 37% |
| 23 °C | 99% | 97% | 83% | 83% |

De netstroom die het script erbij geeft is alleen bij 26 °C bruikbaar als orde
van grootte — bovengrens 17 kWh in tien augustusdagen, 7 in september. Lager
wordt het getal onzin: de reconstructie speelt de gemeten temperatuur af, dus de
airco koelt de kamer nooit en draait door zolang de ongekoelde meting boven het
plafond staat. Een plafond van 24 lijkt dan 200 kWh te kosten; in werkelijkheid
zou de kamer binnen een kwartier onder de grens zijn. De echte prijs is pas te
berekenen met het thermisch model.

*Voor dit huis: 26 °C, op de woonkamer en de zolder.* Een vangnet en geen
regeling: het wordt nooit 28 terwijl er niets gebeurt, en het raakt maar 1–5%
van de tijd. Daaronder blijft koelen het werk van de zon. De badkamer krijgt er
geen; daar staat geen apparaat dat kan koelen.

*Wat het aan de replay verandert.* De replay-harness leest dezelfde
configuratie, dus zijn referentie verschuift: 939 bytes, sha256 `6fdeb5e2…`.
Met het plafond uit het bestand gehaald geeft dezelfde code nog steeds
`81a74044…` — het verschil komt alleen uit de waarde, niet uit de code. Over het
augustusvenster zou de arbiter 294 minuten extra koelen in de woonkamer en 694
op de zolder waar het oude systeem stil bleef (`arbiterLooser` van 153 naar 447
en van 731 naar 1.425). Dat is precies het gat dat dit besluit dicht: op
netstroom, boven 26 graden, wanneer de zon het niet deed.

`decision-49.ts` meet zonder plafond, zodat de getallen van besluit 49 uit dat
script te blijven halen zijn.


*Bevestigd, 2 oktober 2026.* Op 1 oktober zou de schaduw 's avonds anderhalf
uur op netstroom hebben gekoeld, toen de woonkamer naar 26,8 °C liep; het oude
systeem deed niets. De bewoner koos ervoor dat zo te houden: comfort weegt mee,
niet alleen zonnestroom, en dat maakt de regeling begrijpelijker. Een bewoner
denkt in "het is hier te warm", niet in watt. In de app wordt het een
instelling per huis onder "Wat mag het", standaard aan.
---

## 51. Starten vraagt meer dan draaien

*Onderwerp: kern en regeling · Status: geldig*

`power.startSurplusW` (1000 W) en `power.resumeSurplusW` (600 W) stonden in de
configuratie, werden ingelezen en gecontroleerd, en stonden in het model
beschreven als "overschot waarboven een apparaat mag starten". Geen strategie
en de arbiter zelf lazen ze. De arbiter startte een airco zodra zijn schatting in
het budget paste — de woonkamer bij ongeveer 850 W, de zolder bij 700. Precies
het soort stilte waar dit project om begonnen is: een instelling die er staat en
niets doet.

*Besluit:* een apparaat dat niet draait start pas wanneer er minstens
`startSurplusW` vrij is, geteld zonder de tolerantie van `stopImportW` — die is
er voor een apparaat dat al draait, niet om een start mee te halen. Een
geparkeerd apparaat (standby) valt onder `resumeSurplusW`: dat is kortstondig
uitvallen, geen koude start. Een draaiend apparaat merkt er niets van. De
afwijzing heeft een eigen code, `start_threshold_not_met`, zodat de weergave
"wacht op genoeg zon om te starten" kan zeggen in plaats van "te weinig budget".

*Wat het doet, eerlijk gezegd: weinig aan de netstroom.* Het haalt ongeveer
0,1 kWh per tien dagen weg (zie de tabel bij 49b); dat verschil maakte 49b. Wat
het wel doet is minder starts op de rand — in september 642 keer tegengehouden
— en de arbiter dichter bij het oude systeem, dat dezelfde drempel had. Over
het augustusvenster stijgt de overeenstemming van 13.803 naar 13.867 minuten
(woonkamer) en van 12.962 naar 13.211 (zolder), en zakken de momenten waarop de
arbiter ruimer is dan het oude systeem.

*De replay* krijgt een nieuwe referentie: 939 bytes, sha256 `e2c178fd…`. Het
verschil met `6fdeb5e2…` komt uit de drempel; 49b raakt de replay niet, want
die geeft geen eigen stand mee.

---

## 52. De dienst legt de ruwe historie zelf vast

*Onderwerp: meten, data en analyse · Status: geldig*

De replay leest een dataset met elke toestandswijziging van de entiteiten die de
regeling leest. Die kwam uit de recorder van Home Assistant, met de hand
geëxporteerd via `tools/export-history.ts`. De recorder ruimt op: op de
standaard van tien dagen was 5 tot 19 september al weg toen we op 30 september
exporteerden. Het beslislogboek over die dagen is er nog, maar daarmee kun je
niet opnieuw beslissen met een andere instelling — daar ontbreken de
apparaatstanden, de timers en de zon in.

Het plan was de export 's nachts te laten draaien. Maar de database staat op de
Pi en het logboek op de NAS: dat vraagt een geplande taak, een Samba-koppeling
en een wachtwoord op de NAS, voor een kopie van iets wat de schaduwdienst al
live binnenkrijgt — gefilterd op precies de entiteiten uit de configuratie.

*Besluit:* de schaduwdienst schrijft elke gevolgde wijziging weg in
`history-JJJJ-MM-DD.ndjson`, naast het beslislogboek, in het datasetformaat
(`adapters/homeassistant/history.ts`). Bij elk (her)verbinden legt hij de
volledige stand vast, zodat de replay weet waar hij begint.
`tools/stitch-history.ts` maakt er een replay-bestand van in hetzelfde formaat
als de recorder-export, dus elk meetscript leest het zonder aanpassing. De
exportknop neemt de historie mee.

*Waarom dit en niet een nachtelijke export.* Geen bewaartermijn om voor te
blijven, geen tweede systeem dat kan uitvallen, geen wachtwoord op een tweede
machine. En de lijst entiteiten klopt per definitie: de store volgt dezelfde
lijst als de vertaling leest, dus wat in de configuratie komt, komt in de
historie. De recorder-export blijft bestaan voor wat hiervoor lag.

*Het bestand volgt de dag van ontvangst, niet van de meting.* Een sensor die
drie dagen niet veranderde, heeft bij het verbinden een tijdstempel van drie
dagen terug. Die rij in het bestand van die dag zetten zou een afgesloten dag
openbreken. `loadHistory` sorteert per entiteit, dus de volgorde in het bestand
doet er niet toe.

*Het venster begint waar de dataset compleet is,* niet bij de vroegste tijd. De
momentopname bij het verbinden draagt de tijden van Home Assistant; een persoon
die een week thuis is heeft een rij van een week terug. Vanaf die tijd afspelen
zou een week failsafe geven, want de netmeter is dan nog onbekend.

*Wat het kost.* Gemeten op het septembervenster: 34.444 rijen en 2,1 MB per
dag, 0,77 GB per jaar ongecomprimeerd. 91% daarvan zijn drie vermogenssensoren
die om de paar seconden melden. In de export gaat het door gzip.

*Wat er niet in zit: de gaten.* Ligt de dienst eruit, dan mist de historie wat
er in die tijd gebeurde; bij het herverbinden komt alleen de stand op dat moment
binnen. Daarvoor blijft de recorder het vangnet, sinds 30 september 2026 met een
bewaartermijn van zestig dagen.

---

## 53. De NAS is de primaire omgeving; de add-on wacht tot stap B

*Onderwerp: uitrol en beheer · Status: geldig*

Er draaiden twee schaduwdiensten. De NAS volgt `main` en schrijft het
logboek waar alle analyses op rusten. De add-on op de Pi was een proef: kan de
dienst in de vorm die Home Assistant verwacht (besluit 36). Dat kon, maar hij
draaide sinds 10 september een verouderde versie, met een eigen logboek waar
niemand naar keek. Geen kwaad, wel verwarring: welke schaduw beslist er nu?

*Besluit:* de NAS is de enige draaiende schaduw. De add-on is op 30 september
2026 stilgezet, met "starten bij opstarten" uit. Hij blijft in de repository.

*Waarom niet weggooien.* De Pi zelf blijft sowieso nodig: daar draait Home
Assistant. En bij echt schakelen (stap B) is de add-on de betere plek om te
regelen. Een regelaar naast Home Assistant hangt van één machine af; vanaf de
NAS hangt het klimaat ook af van de NAS en het netwerk ertussen, en stopt de
regeling bij elke herstart voor een update. De add-on heeft daarbij het
Supervisor-token en de inlog van Home Assistant. En bij een tweede woning is de
add-on de vorm waarin het er komt; niet iedereen heeft een NAS.

*De verdeling op termijn:* de Pi regelt, de NAS onthoudt — logboek, historie,
analyse en export, want daar staat de opslag. Tot stap B doet de NAS allebei.

*Wat daarmee wacht:* de herkomstcontrole op de schrijfdeur en het vastzetten
van Node in de add-on (punt 6 en 7 uit het kwaliteitsrapport). Die horen bij het
moment dat de add-on weer aangaat.

---

## 54. Een machine kijkt mee

*Onderwerp: kwaliteitsbewaking · Status: aangevuld door 152*

Het kwaliteitsrapport van 30 september 2026 gaf "testen en bewaking" een 6. Het
patroon: wat misging werd gevonden door iemand die ging kijken, niet door iets
dat altijd kijkt. De startdrempel deed weken niets (51), de draaitijden
bewaakten in de schaduw niets (49), en de belangrijkste regressiebewaking —
de bit-identieke replay — draaide met de hand op één pc tegen een dataset
buiten git. Intussen rolt de NAS elke push naar `main` binnen vijf minuten uit.

*Besluit:* vijf dingen, samen het vangnet.

*1. Een CI-poort vóór de NAS.* GitHub Actions draait bij elke push typecheck,
tests en beide builds, in UTC zoals de container. Pas als alles groen is,
schuift de tak `stable` mee; de NAS volgt `stable`. `deploy.sh` hoefde daarvoor
niet te veranderen: het volgt al de tak die op de NAS is uitgecheckt. `stable`
schuift alleen vooruit; een herschreven geschiedenis laat de CI falen en is dan
een beslissing voor een mens.

*2. De replay als vaste test.* Eén dag — 26 augustus, met zowel overschot als
invoer — staat in git (`test/fixtures`), 135 kB. Hij wordt minuut voor minuut
afgespeeld zoals de NAS beslist, met de schaduwboekhouding van 49b. Het
verwachte resultaat is geen hash maar een leesbare samenvatting: elk commando
met zijn tijd, de blokkades en de aanvaarde voorstellen. Verandert het gedrag
bewust, dan maakt `npm run replay:record` hem opnieuw en is de diff in de
commit het verslag van wat er anders beslist wordt. Aanwezigheid staat in de
uitsnede de hele dag op thuis: wanneer er iemand thuis was, hoort niet in git.

De eerste run vond meteen iets: om 10:03 werd de zolder geparkeerd en om 10:04
stond hij uit, terwijl parkeren de stabilisatietijd hoort te duren. Zie
besluit 61.

*3. Een stiltetest.* Elk veld van de configuratie wordt ergens gelezen, of
staat met een reden op een lijst — en die lijst wordt zelf ook bewaakt. Doorgeven
telt niet als lezen: `configFrom` en de abonnementslijsten noemen velden zonder
er iets mee te doen, en zonder die uitzondering had de test besluit 51 alleen
via het broertje `resumeSurplusW` gevonden. Nagegaan tegen de arbiter van vóór
51: hij vindt nu beide velden. Op de lijst staan `thermalMass` (fase 7),
`adapter` (de naad voor andere platformen) en `manualOverride` (een timer die
wordt bijgehouden maar door niets gelezen).

*4. Een versie in `/api/health`.* De commit en de bouwtijd gaan als
bouwargumenten het image in. Op de commandoregel van `deploy.sh` en niet in het
compose-bestand: dat laatste moet op de NAS met de hand worden bijgewerkt, en
tot dan stopt `deploy.sh` met uitrollen. Een image zonder argumenten zegt
`onbekend`, en dat is ook een antwoord.

*5. Tests die niet op de klok wachten.* Drie tests leunden op vaste wachttijden
en vielen onder belasting om; één daarvan (de snelheidsbegrenzer) faalde in
ongeveer een op de drie runs. Alle wachttijden zijn vervangen door wachten op
een voorwaarde: tot er beslist is, tot de events verwerkt zijn, tot het record op
schijf staat.

*Wat het niet vangt.* Een ontwerpfout zoals die in besluit 49 slaagde voor al zijn
tests. De vaste replay legt gedrag vast; hij oordeelt er niet over. Daarvoor
blijft de meetdiscipline nodig: een kopgetal uitsplitsen naar oorzaak voordat
het in dit logboek komt.

*Aanvulling, dezelfde avond: de CI bouwt ook het image.* Om 23:46 kwam er een
commit op `stable` die in de repository klopte maar op de NAS niet te bouwen
was: een test importeerde uit `tools/`, en de Dockerfile kopieerde die map niet.
De poort deed wat hij moest — de NAS draaide door op de vorige versie, want
`deploy.sh` bouwt eerst en wisselt pas daarna om — maar de CI had het moeten
vangen. Nu bouwt een tweede taak het image met dezelfde Dockerfile en context
als de NAS, en schuift `stable` pas mee als ook dat lukt. De add-on-image zit
er nog niet bij: die wordt uit een platgeslagen map gebouwd (besluit 37), en
staat stil tot stap B.

---

## 55. De opstart is één zuivere functie

*Onderwerp: kwaliteitsbewaking · Status: geldig*

`main.ts` las de omgeving verspreid uit, tussen `process.exit`-aanroepen door,
en was daardoor niet te testen. Juist daar zitten de schakelaars die ertoe
doen: add-on of niet, luistert de weergave, mag de pagina configuratie
wegschrijven. De voorwaarde voor die schrijfdeur (besluit 42) stond er twee
keer in, en niets bewaakte dat ze gelijk bleven.

*Besluit:* `src/startup.ts` leidt alles af uit de omgeving in één zuivere
functie; `main.ts` voert het alleen nog uit. De schrijfdeur staat er één keer
in, met tests: open in de add-on, dicht op de NAS, dicht zodra iemand de add-on
naar een eigen Home Assistant wijst, open buiten Ingress alleen op
`HEMS_ONBOARDING=1` en dan met waarschuwing, en nooit zonder weergave.

*En instellingen die niet kloppen vallen nu op.* Een hartslag van "30s" werd
stil 30, en nul ging door — een hartslag zonder pauze. Nu weigert de dienst te
starten met een zin die zegt wat er mis is. Nul blijft toegestaan waar het iets
betekent: geen minimale pauze, of de bewaking uit.

---

## 56. Regels die voor elke toestand gelden

*Onderwerp: kwaliteitsbewaking · Status: geldig*

De tests beschreven gevallen die iemand bedacht. `test/invariants.test.ts`
genereert er 3.000 — temperaturen, netstanden, apparaatstanden, draaitijden,
modi, timers, haperende sensoren — en eist dat een paar regels altijd houden:
nooit meer toegewezen dan beschikbaar, per apparaat hooguit één
schakelcommando, nooit een stand die het apparaat niet kan, geen stop binnen de
draaitijd, geen start binnen de rusttijd of onder de startdrempel, setpoints
binnen bereik, niets in handmatig, geen airco aan bij de failsafe, en zelfde
toestand, zelfde besluit.

*Een eigen generator en geen bibliotheek:* met een vast startgetal is elke run
exact herhaalbaar, en een overtreding noemt het geval en het startgetal.

*Een generator die alleen saaie gevallen maakt, bewijst niets.* Een aparte test
telt of er genoeg starts, stops, budget- en draaitijdblokkades en failsafes
langskomen. Die vond meteen een fout in de generator zelf: de laatste schakeling
lag bijna altijd uren terug, dus de draaitijd werd nauwelijks op de proef
gesteld. Nagegaan door de draaitijd en de startdrempel tijdelijk uit de arbiter
te halen: gevangen bij geval 2 en geval 249.

---

## 57. Een linter met een handvol regels

*Onderwerp: kwaliteitsbewaking · Status: geldig*

ESLint met typescript-eslint, als dev-afhankelijkheid; het image houdt nul
runtime-afhankelijkheden. Geen stijlgids — de compiler staat al op zijn
strengst — maar de regels voor beloften (`no-floating-promises`,
`no-misused-promises`, `await-thenable`) en ongebruikte variabelen. Deze dienst
vuurt veel af zonder te wachten, en een vergeten `await` is een stille fout. De
CI draait hem na de typecheck.

De eerste run vond één ding, een ongebruikte import. Wie de code schreef, ging
dus al zorgvuldig met beloften om; de linter houdt dat zo. En `tsconfig.json`
neemt nu ook `tools/` mee: de gereedschappen werden nooit op typefouten
gecontroleerd. Ze bleken schoon.

---

## 58. Dagen ouder dan een week worden gecomprimeerd

*Onderwerp: meten, data en analyse · Status: geldig*

Logboek en historie schrijven samen ongeveer 5 MB per dag, rond 1,8 GB per
jaar. NDJSON comprimeert ruwweg dertig keer. De schaduwdienst comprimeert
daarom één keer per dag, en meteen na het opstarten, elk dagbestand van meer dan
een week oud. De recente week blijft gewoon leesbaar. Weggooien doet hij niets:
de dataset is het product van dit project.

*Eerst de lezers.* Elke plek die logboeken leest — divergentie, terugblik,
benchmark, `stitch-history`, `makeWinter` — gaat via `findLogFiles`,
`findHistoryFiles` en `regelsVan` in `divergence/read.ts`, die beide vormen
kennen. Ook `sync-start-divergence.ps1` haalt de `.gz` op. Anders waren de oude
dagen ongemerkt uit elke analyse verdwenen. Een test legt vast dat elke lezer
vóór en na het comprimeren precies hetzelfde ziet.

*Onderbreken mag.* Eerst een tijdelijk bestand, dan een atomaire rename, dan
pas de gewone weg. Staan beide er, dan telt de `.gz` en ruimt de volgende
ronde de gewone op. Een dag raakt nooit weg en telt nooit dubbel.

*Eén keer gezien, en later gevonden:* de integratietest faalde af en toe onder
de last van de volledige suite. Op 1 oktober zat de oorzaak in de test zelf. Hij
wachtte tot de `.gz` er stond en controleerde dan meteen dat het gewone bestand
weg was. Maar de dienst hernoemt eerst en haalt pas daarna weg, en daartussen
staan beide er even. De test wacht nu op allebei. De dienst deed het goed.

*Erbij, geen besluit maar een reparatie:* `deploy.sh` staat voortaan tussen
accolades met een `exit` erin, zodat overschrijven tijdens een run geen halve
regels meer uitvoert. Zie de commit van 30 september.

---

## 59. Namen in het Engels, de rest in het Nederlands

*Onderwerp: kwaliteitsbewaking · Status: geldig*

De code sprak twee talen door elkaar. De kern heette `decide`, `arbitrate` en
`SiteConfig`; wat er later bij kwam heette `SchaduwApparaten`, `leesOpstart` en
`comprimeerOudeDagen`. Wie een naam zocht, moest eerst raden in welke taal.

*Besluit:* namen in de code zijn Engels: typen, functies, velden, variabelen en
bestandsnamen. Commentaar, meldingen, de weergave, de documentatie en dit
logboek blijven Nederlands.

*Wat Nederlands blijft, omdat het gegevens zijn en geen namen:* de sleutels in
bestanden op schijf en in de API naar de weergave (`buitenC` en `zonW` in het
beslislogboek; `dekking`, `seizoen`, `patronen`, `bestanden` en `versie` in de
antwoorden), en waarden die uit Home Assistant of de configuratie komen
(`handmatig`, `strenger`, `ontbreekt`). Die hernoemen zou oude logboeken
onleesbaar maken of de pagina breken, en dat alleen voor een naam. De typen die
ze beschrijven, hebben wel een Engelse naam.

*Hoe:* ruim duizend declaraties in de backend en de weergave. Niet met
zoeken-en-vervangen, maar via de taaldienst van TypeScript, die elke verwijzing
kent. Daarna een controle die voor elke naam in de code nagaat of hij na het
hernoemen naar dezelfde declaratie wijst als ervoor. Zo kan een nieuwe naam
nooit stil een andere overschaduwen. Die controle ving vijftien botsingen
voordat er iets geschreven was. De golden replay (besluit 53) gaf daarna byte
voor byte hetzelfde.

*Wat het testpakket ving:* acht tests lazen een API-antwoord met een eigen
typebeschrijving, en daarin waren de sleutels mee hernoemd. De dienst stuurde
nog `versie`, de test zocht `version`. Hersteld in de tests; de dienst zelf was
goed.

*Oudere besluiten noemen de oude namen.* Die zijn niet herschreven. Alleen
bestandspaden en commando's zijn bijgewerkt, want die zijn om te volgen. De
belangrijkste vertalingen:

| Was | Is |
| --- | --- |
| `SchaduwApparaten`, `.volg()` | `ShadowActuators`, `.follow()` |
| `leesOpstart`, `src/opstart.ts` | `readStartup`, `src/startup.ts` |
| `comprimeerOudeDagen`, `adapters/archief.ts` | `compressOldDays`, `adapters/archive.ts` |
| `Historieschrijver`, `naarRij`, `historieGereed()` | `HistoryWriter`, `toRow`, `historySettled()` |
| `regelsVan`, `dagbestanden` | `linesOf`, `dayFiles` |
| `stikHistorie`, `schrijfDataset` | `stitchHistory`, `writeDataset` |
| `speelAf`, `Samenvatting` | `playBack`, `Summary` |
| `bovenComfortplafond`, `bovenPlafond` | `aboveComfortCeiling`, `aboveCeiling` |
| `versieUitOmgeving`, `Versie` | `versionFromEnv`, `Version` |
| `ontdek`, `pasKeuzesToe`, `Voorstel`, `Keuze` | `discover`, `applyChoices`, `Proposal`, `Choice` |
| `src/replay/besluit49.ts`, `besluit50.ts` | `tools/onderzoek/decision-49.ts`, `decision-50.ts` |
| `npm run besluiten:index`, `npm run replay:vastleggen` | `npm run decisions:index`, `npm run replay:record` |

---

## 60. De schaduw gebruikt zijn eigen stabilisatietimer

*Onderwerp: kern en regeling · Status: geldig*

De configuratie van dit huis noemde `timer.pv_stabilisatie` als bron van de
stabilisatietimer. Dat is de timer van het YAML-systeem, en die loopt alleen
wanneer dát systeem iets start of parkeert. Startte de arbiter iets, dan liep er
niets; startte het oude systeem iets, dan werd de arbiter tegengehouden zonder
dat hij zelf iets had gedaan. Besluit 39 liet dit bewust zo, om de schaduw met
het oude systeem te laten vergelijken. Besluit 49 trok voor de draaitijden de
tegenovergestelde conclusie, en die geldt hier net zo: de schaduw hoort zijn
eigen geschiedenis te meten, niet een stukje van zijn voorganger.

*Besluit:* `timers.stabilisation` gaat uit de configuratie van dit huis. De
dienst houdt de timer zelf bij, zoals besluit 39 al mogelijk maakte.
`timers.manualOverride` blijft uit Home Assistant komen. Daarvoor moest het
schema per timer optioneel worden: het eiste de stabilisatietimer zodra er een
`timers`-blok stond, terwijl besluit 39 "per timer afzonderlijk" beloofde.

*Gemeten* (`tools/onderzoek/decision-60.ts`, beide vensters, met alles zoals het op
de NAS draait):

| | augustus | september |
| --- | --- | --- |
| tegengehouden door de stabilisatietimer | 1.548 → 257 | 765 → 180 |
| starts, woonkamer + zolder | 123 → 160 | 95 → 102 |
| oude systeem zelf, ter vergelijking | 177 | 76 |
| tweede start 1–4 minuten na een eerste | 7 → 0 | 5 → 0 |

De timer van het oude systeem hield de arbiter dus vooral tegen op momenten dat
hij zelf niets had gestart. Zonder die koppeling start hij vaker, en is hij het
vaker oneens met het oude systeem. Dat is geen verslechtering: het is wat de
arbiter werkelijk zou doen, en dat zag de schaduw tot nu toe niet. Wat
overblijft onder "binnen vijf minuten" zijn twee airco's die in dezelfde minuut
starten, omdat het overschot ze allebei dekt (besluit 3).

*De vaste replay* (besluit 54) gaat van 113 naar 159 commando's op 26 augustus.
De replay-gereedschappen houden de eigen timer nu bij, zoals de NAS. Alleen de
meetscripts van besluit 49 en 50 lezen bewust nog de oude timer, zodat hun
getallen in dit logboek reproduceerbaar blijven.

*Wat dit níét oploste:* parkeren duurde ook met de eigen timer één minuut. Zie
besluit 61.

---

## 61. Parkeren start de stabilisatie

*Onderwerp: kern en regeling · Status: geldig*

Besluit 5 zegt: geparkeerd gaat na de stabilisatieperiode uit. De arbiter
startte die periode alleen wanneer hij iets aanzette. Een airco die werd
geparkeerd zonder dat er net iets was gestart, ging dus de minuut erna al uit,
en dan is de parkeerstand zinloos. Met de timer van het oude systeem viel dat
soms weg, omdat dat systeem op hetzelfde moment parkeerde. Met de eigen timer
(besluit 60) werd het zichtbaar: mediaan één minuut.

Het oude systeem doet het anders, en terecht. Bij parkeren zet het het setpoint
op 25 °C (of 18 °C bij verwarmen) én start het `timer.pv_stabilisatie`. Pas als
die is afgelopen, gaat de airco uit.

*Besluit:* de arbiter start de stabilisatietimer ook wanneer hij een draaiend
apparaat parkeert. Dezelfde reden als bij een start: parkeren verandert de
opname, en pas na de stabilisatie is de meting weer een basis voor de volgende
beslissing. Is de periode voorbij, dan hervat het apparaat op `resumeSurplusW`
als er weer zon is, of gaat het uit. Uitzetten na het parkeren start geen nieuwe
timer.

*Gemeten,* bovenop besluit 60: parkeren duurt nu mediaan vijf minuten, in beide
vensters en voor beide airco's. De vaste replay gaat van 159 naar 161 commando's.

*Gevonden doordat de test het niet toetste.* De bestaande test "zet een
geparkeerd apparaat pas uit als de rustperiode voorbij is" gaf de timer van
buitenaf mee. Of parkeren hem zelf startte, vroeg niemand. Nu wel, en die test
faalt zonder deze wijziging.

---

## 62. De eigen stand overleeft een herstart

*Onderwerp: kern en regeling · Status: geldig*

Wat de dienst zelf bijhoudt, zat alleen in het geheugen: de modus en de timers
(besluit 39) en de veronderstelde stand van de apparaten (besluit 49). Besluit
39 noemde dat voor de schaduw onschuldig. Dat was het niet meer sinds de NAS
zelf uitrolt (besluit 54): elke push herstart de dienst. Op 1 oktober waren dat
voor de middag drie uitrollen en één handmatige herstart. Na elke herstart begon de schaduw opnieuw vanaf het échte
apparaat, en mat hij een paar minuten de geschiedenis van het oude systeem. Een
lopende stabilisatie was weg, net als het moment waarop een veronderstelde rit
begon. Onder echte regeling wordt dat een fout die je voelt: een herstart
midden in een rit laat de minimale draaitijd vervallen.

*Besluit:* de dienst bewaart die stand in `own-state.json` in de logmap, zodat
hij in de back-up meegaat. Hij schrijft bij elke wijziging, en minstens elke vijf
minuten, zodat het tijdstip in het bestand zegt hoe vers het is. Eerst een
tijdelijk bestand, dan een atomaire rename. Bij het starten, vóór het eerste
besluit, neemt hij de stand terug:

- **modus en timers altijd.** Een verlopen timer is gewoon niet actief, en een
  gekozen modus is een keuze van de bewoner.
- **de veronderstelde apparaatstand alleen als hij hooguit een half uur oud
  is.** Een uitrol duurt minuten. Lag de dienst langer stil, dan heeft de
  arbiter in die tijd niets bestuurd, en is het echte apparaat het eerlijker
  beginpunt.

Een onleesbaar bestand is nooit een reden om niet te starten: dan begint de
dienst zoals vroeger, en zegt hij waarom.

*Waarom niet in Home Assistant:* dat zou schrijven zijn (besluit 15), en het
bestand hoort bij de dienst, niet bij de woning.

*Getoetst* met een dienst die stopt en een nieuwe die een minuut later start:
die start de zolder niet opnieuw en houdt de woonkamer tegen op de timer van
zijn voorganger. Zonder het terugnemen faalt die test.

*Eén keer gezien, en later gevonden:* op 2 oktober liep een van deze tests
onder de volledige suite tegen zijn tijdslimiet. De oorzaak zat niet in de
eigen stand en niet in een klok. De nagebootste Home Assistant kreeg van
Windows een willekeurige vrije poort, en die reeks begint hier bij 1024. Daar
zitten poorten tussen die de Fetch-standaard blokkeert, zoals 5060 en 6666.
Node's ingebouwde WebSocket weigert die zonder te verbinden, en de client
probeerde het na 1, 2 en 4 seconden opnieuw, op dezelfde poort. De testservers
openen nu een nieuwe als ze zo'n poort krijgen (`test/ports.ts`), ook die van
de weergavetests, die om dezelfde reden af en toe faalden. De dienst deed het
goed.

---

## 63. De terugblik gaat verder waar hij was

*Onderwerp: weergave · Status: geldig*

De terugblik las elk kwartier de hele opname opnieuw. Besluit 26 schatte dat
op vier seconden na een winter. Op de NAS was het na 26 dagen al 35 seconden,
na het comprimeren 16,6 (besluit 58). Na een winter zouden dat minuten van elk
kwartier worden. Maar een afgesloten dag verandert niet meer.

*Besluit:* na de laatste afgesloten dag bewaart de dienst de doorlopende stand
van de terugblik, en leest elke ronde alleen wat daarna kwam. Afgesloten is een
dag tien minuten na middernacht UTC, want zo heten de dagbestanden. De
tussenstand staat in het geheugen én in `review-checkpoint.bin` in de logmap,
zodat ook de eerste ronde na een uitrol snel is.

*Een tussenstand, geen uitkomst.* Besluit 26 wilde geen vooraf berekende
uitkomst bewaren, omdat die stil kan verouderen. Dat blijft zo: de uitkomst
wordt elke ronde berekend. Wat bewaard wordt, is de volledige doorlopende stand
van de lezer, de analyse en de datasetmeter. Die dragen dingen over dagen heen
mee: een afwijking die over middernacht doorloopt, of wat een kort record
weglaat. Daarom is voortzetten precies hetzelfde als opnieuw rekenen. De
analyse en de datasetmeter zijn daarvoor optellingen geworden (`Analyser`,
`DatasetCounter`); hun rekenregels zijn niet veranderd.

*Wanneer hij vervalt:* als een afgesloten dag anders is dan toen. Comprimeren
telt niet: dat verandert naam en grootte, niet de inhoud. Ook een andere versie
van de tussenstand of andere instellingen laten hem vervallen. Dan rekent de
terugblik één keer alles opnieuw: dat kost tijd, maar is nooit fout.

*Getoetst* met een generator over zes dagen, met afwijkingen over middernacht:
stap voor stap, na een herstart en na comprimeren gelijk aan in één keer. En op
de echte logboeken van 27 dagen (217.581 momenten): alles opnieuw 751 ms, verder
na een herstart 18 ms, dezelfde uitkomst. Gemeten op een pc; de NAS is ruim
twintig keer trager. Zonder de meegedragen stand van de lezer falen drie van de
zes tests.

De pagina toont erbij hoeveel dagbestanden er die ronde echt gelezen zijn.

---

## 64. Echt schakelen pas met een complete winter en alle functies

*Onderwerp: uitrol en beheer · Status: aangevuld door 312*

Stap B, de overdracht, had geen moment. De voorbereiding kon al, maar wanneer
de arbiter werkelijk iets mag aanzetten, was nooit besloten.

*Besluit:* er wordt pas geschakeld als de datasetmeter twee dingen laat zien.

- **Een winter:** 30 winterdagen. De meter telt december tot en met februari als
  winter.
- **Alle functies:** functiedekking 100%. Elke modus, elke strategie en elke
  richting moet op minstens twee losse dagen zijn voorgekomen.

Op 1 oktober 2026 stond de winter op 0 van 30. De dekking was 85%: alles was
langsgekomen behalve verwarmen (`heat`) en `heat-assist`. Het vroegste moment
is daarmee rond eind december 2026.

*Waarom niet eerder:* verwarmen is in de schaduw nog nooit afgegaan. Gaat het nu
live, dan draait een pad dat we nooit hebben zien werken, in het seizoen waarin
een fout het meest voelbaar is. En zolang het oude systeem regelt, levert elke
winterdag een vergelijking op. Die eindigt voor een apparaat zodra de arbiter
het overneemt.

*Wat niet in de eis zit:* lente en zomer. Het totaalcijfer van de meter rekent
die wel mee, en staat op dat moment dus nog onder de 100%. Dat is bewust. Koelen
is het best bekende deel van de regeling, en een volle seizoenscyclus afwachten
zou de overdracht tot de zomer van 2027 uitstellen.

*Tot die tijd:* de schaduw meet. De weg terug en de add-on horen bij het
schakelen zelf en komen een paar weken ervoor. Dan heeft de dodemansknop al
meegedraaid voordat iemand erop vertrouwt.

---

## 65. Wat het thermisch model nodig heeft, wordt nu al vastgelegd

*Onderwerp: meten, data en analyse · Status: geldig*

De replay kan elk besluit later opnieuw nemen, want de ruwe invoer wordt
vastgelegd (besluit 52). Wat hij niet kan terughalen, is invoer die nooit is
vastgelegd. Het gasverbruik ontbrak, terwijl de gasmeter in Home Assistant
staat (`sensor.gas_meter_gas`, via de HomeWizard P1). In de winter is gas de
grootste warmtebron in huis. Het thermisch model (stap D, besluit 46) moet weten
hoeveel warmte er in een kamer ging. Zonder gas ziet het alleen dát de Nest
stookt (`hvac_action`), niet hoeveel.

*Besluit:* een configuratieveld `recordOnly` voor entiteiten die de dienst
volgt en in de ruwe historie vastlegt, zonder dat de regeling ze leest. Een
wijziging is ook geen aanleiding om opnieuw te beslissen. Voor dit huis: de
gasmeter, en de binnen- en buitentemperatuur en luchtvochtigheid van de
ventilatie-unit (`sensor.cve_silent_*`), omdat ventilatie in de winter ook
warmte kost.

*Waarom nu:* het stookseizoen is nog niet begonnen. Elke stookdag zonder
gasmeting is een dag waarop het model de warmte-invoer moet raden. Home
Assistant bewaart voor een meter als deze meestal ook uurtotalen op lange
termijn, maar fijner dan per uur, en in onze eigen dataset, krijg je het alleen
door het zelf vast te leggen.

*Waarom niet in het beslislogboek,* zoals de buitentemperatuur (besluit 30): die
staat daar omdat de terugblik hem bij een besluit toont. Gas en ventilatie zijn
invoer voor een model dat nog niet bestaat. De ruwe historie is daar de plek
voor, en het beslislogboek blijft over beslissen gaan.

De stiltetest kent `recordOnly` als bewuste uitzondering: niets in de regeling
leest het, en dat is de bedoeling.

*Op 1 oktober gecontroleerd:* de gasmeter wordt vastgelegd. De ventilatie-unit
is in Home Assistant gekoppeld, maar nog niet in huis geïnstalleerd. Zijn
entiteiten bestaan dus nog niet; zie het open punt over de ventilatie.

---

## 66. Bij elk besluit is na te gaan welke versie het nam

*Onderwerp: meten, data en analyse · Status: geldig*

Het beslislogboek zei wat er besloten werd, niet door welke code en met welke
instellingen. Op 30 september en 1 oktober veranderden arbiter en configuratie
samen acht keer (besluit 49 tot 63). Verandert er deze winter iets, dan bestaat
de winterdataset uit stukken van verschillende versies. Die waren alleen uit het
uitroljournaal van de NAS te reconstrueren, en een gekopieerde configuratie
helemaal niet.

*Besluit:* bij elke start schrijft de dienst één regel in `runs.ndjson` in de
logmap, vóór het eerste besluit: het tijdstip, de commit, de bouwtijd, en een
vingerafdruk van de configuratie (twaalf tekens SHA-256 over de gelezen
configuratie). Een start is het enige moment waarop code en configuratie kunnen
veranderen, want ze worden alleen dan gelezen. Het bestand gaat mee in de
export. De terugblik markeert op de tijdlijn de dagen waarop de versie of de
configuratie veranderde. Een herstart met dezelfde versie telt niet.

*Achteraf aangevuld:* de zes uitrollen die het uitroljournaal nog kende (vanaf
1 oktober 00:26), met `source: "deploy.log"` en de configuratie op
"onbekend" (`tools/runs-from-deploy-log.ts`). Wat daarvoor gebeurde, staat in
dit logboek met datum, niet in het bestand.

*Mislukt het schrijven,* dan beslist de dienst toch. Zonder herkomst is de
dataset minder waard, zonder dienst is er geen dataset.

---

## 67. Een mail als de opname stilvalt

*Onderwerp: uitrol en beheer · Status: geldig*

Valt de opname stil, dan merkte niemand het tot iemand de pagina opende. Dat
gebeurt bijvoorbeeld als de NAS de verbinding met Home Assistant kwijtraakt, of
als de dienst in een herstartlus zit. De healthcheck van Docker kleurde de
container rood, maar alleen in Container Manager, en daar kijkt niemand
dagelijks. Van een week winter die ontbreekt, is de ruwe invoer alleen terug te
halen zolang de recorder van Home Assistant hem nog heeft. Dat is bij de
standaardinstelling tien dagen. De besluiten van die week zijn er nooit
geweest, en de winter laat zich niet overdoen.

*Besluit:* `deploy.sh` draait toch elke vijf minuten, en kijkt daarbij hoe oud
het nieuwste beslislogboek is. Is dat ouder dan een half uur, dan eindigt de
run met een foutcode. De Taakplanner van DSM stuurt dan een mail, als dat in de
taak aanstaat (zie `README-NAS.md`). De melding komt hooguit één keer per drie
uur per storing, en niet voor een container die bewust is stopgezet. Komt de
opname terug, dan zegt het journaal dat ook.

*Waarom niet in de dienst zelf:* de dienst is juist wat er stilvalt. De controle
moet van buiten komen, en het script dat de NAS al elke vijf minuten draait, is
het eenvoudigste buiten dat er is.

*Waarom een half uur:* de dienst beslist elke dertig seconden, en een uitrol
legt hem een paar minuten stil. Een half uur is ruim boven elke uitrol, en
ruim onder wat een winternacht kost.

Uitgeprobeerd in een wegwerpmap met een logboek van verschillende ouderdom:
vers, een half uur stil, al gemeld, na drie uur opnieuw, hersteld, en bewust
gestopt.

---

## 68. Hooguit één start per beslissing

*Onderwerp: kern en regeling · Status: geldig*

Dekte het overschot beide airco's, dan startte de arbiter ze in dezelfde
beslissing. Besluit 3 staat dat toe: het budget telt de schatting van allebei
mee, en de startdrempel van besluit 51 geldt voor elk. Maar dan wordt er op twee
schattingen gestart. De stabilisatie bestaat juist om eerst te meten wat de
eerste airco werkelijk trekt, en pas daarna over de volgende te beslissen
(besluit 61). Het oude systeem verbiedt een tweede start in dezelfde ronde, met
`zolder_started_now`.

*Besluit:* hooguit één start op het budget per beslissing. Een tweede voorstel
dat zou starten, krijgt `stabilisation_active` met als toelichting "er is deze
ronde al iets gestart", en komt na de stabilisatie opnieuw aan de beurt.
Hervatten uit standby telt ook als start. Wat niet op het budget start, valt
erbuiten, zoals comfort met een primair apparaat.

*Gemeten* (`tools/onderzoek/decision-60.ts`, met en zonder deze regel). Alleen de
zolder in het augustusvenster verandert; in september kwam het niet voor.

| Zolder, augustus | Was | Nu |
| --- | --- | --- |
| twee starts in dezelfde minuut | 8 | 0 |
| starts | 73 | 69 |
| "ik zou draaien", minuten | 1.785 | 1.738 |
| netstroom tijdens draaien (bovengrens) | 11,06 kWh | 10,89 kWh |

Een klein effect, maar het maakt de regeling consequent: wie na een start vijf
minuten wacht, hoort niet in dezelfde minuut nog iets te starten. De vaste
replay van 26 augustus gaat van 161 naar 151 commando's. De zolder start daar om
13:38 in plaats van tegelijk met de woonkamer om 13:32.

*Bewaakt* door een test, en door een nieuwe regel bij de invarianten (besluit
56): nooit meer dan één start op het budget per beslissing. Zonder deze
wijziging falen ze alle drie.

---

## 69. Ook de pagina en deploy.sh worden getest

*Onderwerp: kwaliteitsbewaking · Status: geldig*

Twee onderdelen vielen buiten de tests. De weergave is 1.144 regels JavaScript,
die de sleutels van de API letterlijk leest. Bij het hernoemen van besluit 59
bleek hoe dun de grens is: acht tests zochten al `version` waar de dienst
`versie` stuurde. En `deploy.sh` draait op de NAS en wordt met de hand
gekopieerd. Een fout erin merk je pas als de uitrol of de melding van besluit 67
het niet meer doet.

*Besluit:* twee taken in de CI, allebei vóór `stable`.

- **De pagina in een browser.** De echte pagina tegen de echte webserver, in
  headless Chromium via Playwright (`test/page.test.ts`). Met een echt besluit
  van de arbiter over 26 augustus, en een terugblik over drie dagen logboek met
  twee versies. De test eist: geen fout in de pagina, geen andere mislukte
  aanvraag dan de onboarding die buiten de add-on uitstaat, en modus, zones,
  budget, tijdlijn, versiemarkeringen en exportknop gevuld. Zonder
  `HEMS_PAGE_TEST=1` slaat hij zichzelf over, zodat de rest van de suite geen
  browser nodig heeft. Lokaal kan hij draaien met de Edge die er al staat.
- **`deploy.sh` nakijken.** ShellCheck vanaf "warning" op alle shellscripts, en
  `deploy/test-deploy.sh`, dat de syntaxis controleert en de melding van besluit
  67 in acht situaties naspeelt.

Playwright is een ontwikkelafhankelijkheid. Het image op de NAS blijft zonder
afhankelijkheden, en de browser komt alleen op de CI-runner.

*Getoetst door ze stuk te maken:* laat de pagina `versions` lezen in plaats van
`versies`, en de test faalt. Zet de drempel van de melding op 3.000 minuten, en
het testscript faalt. ShellCheck vond drie keer dezelfde stille fout in het
opstartscript van de add-on (`export X="$(…)"` slikt de foutcode in); die is
gesplitst.

---

## 70. Elke opstelling werkt; de regeling doet wat de opstelling toelaat

*Onderwerp: visie en principes · Status: geldig*

Een tweede huis heeft andere apparaten dan dit huis: misschien één airco, geen
ventilatie, geen zonnepanelen, of een warmtepomp in plaats van een Nest. Het
systeem mag zo'n huis niet weigeren, en de bewoner moet ook niet eerst iets
hoeven aanschaffen.

*Besluit:* elke combinatie van apparaten en sensoren wordt geaccepteerd. Het
systeem leidt uit de configuratie af wat het kan. Ontbreekt er iets, dan regelt
het minder slim of anders, maar het regelt. En het zegt erbij wat het daardoor
niet kan, en waarom. Dat principe zat al in de code voor een ontbrekende
netmeter; vanaf nu geldt het voor alles.

| Ontbreekt of anders | Wat de regeling dan doet | Stand op 1 oktober 2026 |
| --- | --- | --- |
| Slimme meter (netvermogen) | Geen zonnestrategie; comfort en heat-assist werken door | werkt, met een waarschuwing |
| Zon boven de horizon | Zonnestrategie zonder nachtbeveiliging | werkt, met een waarschuwing |
| Buitentemperatuur, zonne-opbrengst | Regelt gewoon; de dataset is minder compleet voor het model | werkt, met een waarschuwing |
| Modusknop of timers in Home Assistant | De dienst houdt ze zelf bij (besluit 39) | werkt |
| Ventilatie, gasmeter | Wordt niet vastgelegd; het model mist die invoer | werkt |
| Geen oud systeem ernaast | De terugblik vergelijkt met wat de thermostaten zelf deden (besluit 28) | werkt, maar de pagina spreekt nog over "het oude systeem" |
| Eén airco als enige apparaat | Moet zowel comfort houden als zonnestroom gebruiken | ontbreekt: elk apparaat heeft nu één rol, hoofd- of hulpapparaat |
| Alleen koelen, of alleen verwarmen | De datasetmeter en besluit 64 tellen alleen functies die het huis heeft | ontbreekt: de meter eist nu ook verwarmen en heat-assist |
| Warmtepomp via een SG-Ready-schakelaar | Stuurt via een schakelaar in plaats van een thermostaat | ontbreekt: een apparaat moet nu een `climate`-entiteit zijn |

*Hoe het bewaakt wordt:* met voorbeeldhuizen in de tests. Een set
configuraties (één airco; alleen koelen; geen zonnepanelen; geen meter; een
warmtepomp) gaat door de beslissing en door de invarianten van besluit 56. Een
opstelling die vastloopt of stil niets doet, laat de test falen.

*Wanneer:* de drie gaten horen bij stap C, vóór het tweede huis. Ze veranderen
niets aan dit huis, dus ze mogen ook eerder, zonder de winterdata te raken.

---

## 71. De schetsen van de app zijn de maatstaf

*Onderwerp: visie en principes · Status: aangevuld door 104*

Op 1 oktober 2026 zijn de schermen van de bewonersapp geschetst: vijf voor de
telefoon, vijf voor een tablet aan de muur. Ze staan in `design/app/`, met
screenshots. Een van de wandschermen is gevuld met het echte logboek van die
avond, om te zien of het ontwerp ook overeind blijft zonder zon en met rommelige
data. Dat doet het, al is het 's avonds een stuk rustiger.

*Besluit:* deze schetsen zijn de maatstaf voor stap F en G. Wat gebouwd wordt,
wordt ernaast gelegd; wijkt het af, dan is dat een keuze en geen toeval. De
regels die erachter zitten, gelden ook voor schermen die nog niet getekend zijn:

- **Elk getal is te herleiden.** Een getal op het scherm komt uit het logboek.
  Is het berekend of voorspeld, dan staat dat erbij, en ook hoe zeker het is.
- **Bij elk besluit een reden, in gewone taal.** Zonder entity-ID's (45). Weet
  het systeem iets niet, zoals waarom een kamer opliep, dan zegt het dat.
- **De assistent stelt voor; de regeling beslist (44).** Een voorstel kan eerst
  een week meekijken voordat het geldt.
- **Het scherm weet in welke fase het huis zit.** Leren, meekijken of regelen.
  "Je huidige regeling" staat er alleen zolang er een vorige regeling is; in een
  huis zonder is het "zoals jullie het zelf deden" (28, 70).
- **Eerst de lelijke momenten.** Nacht, geen zon, een sensor die wegvalt, één
  airco. Ziet een scherm er dan nog goed uit, dan valt het eindproduct niet
  tegen.
- **Eén ontwerptaal voor telefoon en wand.** Donker, met glazen kaarten, dezelfde
  letters, kleuren en de bol van de assistent; de telefoon houdt zijn eigen
  indeling in portret. Een tablet die altijd aanstaat, mag 's avonds de kamer niet
  verlichten, en de telefoon volgt dezelfde taal zodat het één product is.
  (Eerst stond hier "licht op de telefoon"; op 2 oktober 2026 rechtgetrokken naar
  de wand. Of de bewoner zelf licht kan kiezen, staat in `design/app/ONTWERP.md`
  bij de open vragen.)

*Wat het niet is:* een belofte over getallen. De besparingen, de zekerheid van
de voorspelling en het plan voor de middag zijn voorbeelden; ze worden pas echt
met het thermisch model (D) en de vooruitblik (E).

*Hoe het bewaakt wordt:* zodra F gebouwd wordt, krijgt de page-test (69)
screenshots die naast deze worden gelegd, met het echte logboek als invoer.

*Aangevuld in 0.263.1 (30 november 2026): Gisteren staat klaar.* Gisteren openen
duurde op de NAS de eerste keer 13,9 seconden, daarna 0,04. Gemeten op 29
november:

- **Het rekenen kost één seconde.** Een logboek van 4,8 MB kostte de eerste keer
  13,3 seconden om te lezen, en meteen daarna nog een keer 5 ms. De dienst
  antwoordde ondertussen gewoon. Waarschijnlijk ligt het bestand door het
  schrijven per regel in veel losse stukjes op de harde schijf. Dat is niet
  nageteld.
- **De dienst zet het rapport zelf klaar** (`gisteren-klaar.ts`): een minuut na
  de start en daarna één keer per dag. Dat gebeurt pas tien minuten na
  middernacht, zodat een late regel er nog bij hoort. Mislukt het, dan probeert
  hij het na vijf minuten opnieuw. Wat het rapport zegt, verandert niet.
- **De pagina toont meteen Gisteren, met Even laden.** Dat er niets gebeurde,
  zegt hij pas als hij dat weet. Dat geldt ook voor Vandaag. Begint er een
  nieuwe dag, dan haalt een open pagina Gisteren opnieuw op.

*Wat afviel:* de logboeken herschrijven of eerder inpakken (ze zijn het bewijs
van de wintertest), en het rapport op schijf bewaren (dan moet SunArc nagaan of
het nog past bij de versie en de instellingen). Andere dagen bij De motor lezen
hun logboek nog zelf; de eerste keer duurde dat op de NAS 23 seconden.

---

## 72. Kamers en zones horen bij de app; Home Assistant levert de apparaten

*Onderwerp: configuratie en onboarding · Status: aangevuld door 95*

De ontdekking leest de gebieden van Home Assistant en stelt per gebied een zone
voor (besluit 41); de onboarding laat dat bevestigen en schrijft het naar
`config/sites/` (besluit 42). De vraag was of kamers en zones in de app thuishoren
of in Home Assistant.

*Besluit:* elk zijn eigen waarheid, en nooit twee keer dezelfde.

- **Home Assistant is de bron voor de apparaten:** welke er zijn, wat ze meten
  en wat ze kunnen.
- **De app is de bron voor de kamers en zones:** hoe ze heten, welke apparaten
  en sensoren erbij horen, wat comfortabel is, welke voorgaat bij weinig zon,
  en wanneer het stil moet zijn. Dat staat in de eigen configuratie, niet in
  Home Assistant. Een gebied in Home Assistant ordent zijn menu; een zone is iets
  wat geregeld wordt, en daar heeft Home Assistant geen plek voor.
- **Een kamer is iets anders dan een zone.** Een kamer is wat de bewoner ziet:
  een naam, misschien een sensor. Een zone is wat de regeling stuurt: één of
  meer kamers die hetzelfde apparaat bedient. Keuken en woonkamer met één airco
  zijn twee kamers en één zone. Een slaapkamer met alleen een sensor is een
  kamer zonder zone: gemeten, niet geregeld (70).
- **Importeren, en daarna nooit stil overnemen.** Bij de installatie stelt de
  ontdekking kamers en zones voor uit de gebieden; de bewoner bevestigt of past
  aan. Daarna vergelijkt de dienst bij elke start. Een nieuw apparaat wordt een
  voorstel ("nieuwe airco in de slaapkamer, toevoegen?"). Een verdwenen
  entiteit wordt een melding, en de regeling werkt door met wat er nog is (70).
  Een gebied dat in Home Assistant een andere naam krijgt, verandert niets: de
  app houdt zijn eigen naam.
- **Aanpassen kan altijd,** in een scherm Kamers, niet alleen bij de installatie.
  Een kamer toevoegen, hernoemen, verplaatsen naar een andere etage of zone, of
  weghalen. Een apparaat toevoegen, naar een andere kamer verplaatsen, aanpassen
  (naam, rol, vermogen, bereik, stille uren) of uit de regeling halen. Uit de
  regeling halen is iets anders dan verdwijnen: het apparaat blijft in Home
  Assistant en wordt nog gemeten, maar Smart Climate stuurt het niet meer.
- **Wat er verandert in Home Assistant, ziet de dienst zelf** (aangevuld
  2 oktober 2026). Hij luistert naar de meldingen van Home Assistant als er een
  apparaat bijkomt, verdwijnt of naar een ander gebied gaat, net zoals hij nu
  naar metingen luistert en ook alleen lezend, en vergelijkt bij elke start.
  Per soort volgt een voorstel, nooit een stille wijziging:

  | Nieuw in Home Assistant | Voorstel |
  | --- | --- |
  | Thermometer in een kamer zonder meting | meten in die kamer |
  | Betere thermometer in een kamer met meting | deze gebruiken in plaats van de oude |
  | Raam- of deursensor | een functie (78): de airco in die kamer pauzeren als het raam openstaat; en mee in de dataset |
  | Airco of warmtepomp | toevoegen aan een kamer, met wat hij kan; daarna eerst leren of meekijken (73) |
  | Iets wat er niet toe doet (41) | overslaan, zichtbaar bij "niet gebruikt" |
  | Een apparaat dat de regeling gebruikte, verdwijnt | geen voorstel maar een melding, en doorregelen met wat er is (70) |

  Twee niveaus voor meldingen. Iets nieuws is niet dringend: een voorstel in de
  app, bovenaan Kamers en op Thuis, zonder pushmelding. Iets wat de regeling
  raakt (een verdwenen sensor, een airco die niet meer reageert, de failsafe)
  krijgt wel een pushmelding: de bewoner moet weten dat de regeling iets anders
  doet dan hij verwacht. Een bevestigd voorstel verandert de configuratie, en
  dat legt `runs.ndjson` vanzelf vast (66).
- **Een apparaat toevoegen zijn twee stappen** (aangevuld 2 oktober 2026).
  Het apparaat in Home Assistant krijgen (een integratie van het merk, een
  Zigbee-sensor aanmelden, inloggen bij de cloud van de fabrikant) blijft werk
  van Home Assistant: dat kent honderden merken, en de inloggegevens horen daar.
  Het apparaat in Smart Climate opnemen (kamer, zone, rol, grenzen) gebeurt in
  de app. De app maakt de eerste stap kort met de vaste links van Home Assistant
  ("my links"), die meteen het koppelscherm van het gekozen merk of het
  Zigbee-scherm openen; daarna ziet de dienst het nieuwe apparaat en volgt het
  voorstel om het aan een kamer toe te voegen. Later, voor een product waarin
  Home Assistant onzichtbaar is (34), kan de app de koppelschermen van Home
  Assistant ook zelf starten en invullen. Dat is schrijven naar Home Assistant
  en vraagt een eigen besluit: alleen een korte, geteste lijst integraties
  (klimaat, P1-meter, omvormers), inloggegevens rechtstreeks naar Home
  Assistant zonder dat de app ze bewaart, en pas met een eigen inlog (23, 77).
- **Kamers horen bij een etage.** Home Assistant kent sinds 2024 etages, met
  gebieden erin. De ontdekking neemt ze over; de bewoner kan ze aanpassen of zelf
  aanmaken als Home Assistant ze niet heeft. De app toont kamers per etage, en de
  doorsnede op de wand wordt eruit opgebouwd: etages boven elkaar, kamers
  ernaast. Zo hoeft niemand per huis een tekening te maken.

*Wat het vraagt:* een modelwijziging. Naast `zones` komen `rooms` en `floors`
in het schema; de kern blijft alleen zones kennen, en kamers en etages dienen de
uitleg en de weergave. De witte lijst van `HaClient.query` (41) krijgt het
etageregister erbij, nog steeds alleen lezen. En schrijven vanuit de app vraagt
de inlog op de weergave (23, stap C). Tot dan kan het alleen achter Ingress (42).

*Wanneer:* het model bij stap C, het scherm bij F. Niets hiervan raakt de
winterdata van dit huis.

---

## 73. Elk huis doorloopt drie fasen, en de bewoner doet vanaf dag één mee

*Onderwerp: visie en principes · Status: geldig*

In dit huis kijkt Smart Climate mee naast een YAML-systeem. In een nieuw huis is
er geen voorganger, en dan moet de app iets anders zeggen en vragen.

*Besluit:*

- **Drie fasen: leren, meekijken, regelen.** Leren: het systeem meet en stuurt
  niets. Meekijken: het legt zijn besluiten naast wat er werkelijk gebeurde,
  door een vorige regeling of door de bewoners zelf (28). Regelen: het stuurt.
  De fase kan per apparaat verschillen, en de bewoner beslist wanneer het een
  stap verder gaat. Terug kan altijd. De fase bepaalt de woorden op het scherm
  (71): "je huidige regeling" alleen waar er een is, anders "zoals jullie het
  zelf deden".
- **Leren is geen wachttijd.** De regeling van nu werkt met vaste regels en
  heeft geen geleerd model nodig. Wie meteen wil, kan beginnen met de
  basisregels; het leren maakt het daarna slimmer (D). Meekijken is er voor het
  vertrouwen en het bewijs, niet omdat het anders niet werkt.
- **Wat de bewoner tijdens het leren doet, is data.** Gewoon gebruik is de
  basis voor het meekijken. Daarnaast kan de bewoner:
  - zeggen hoe het voelt: te koud, goed of te warm, met één tik op de wand;
  - een moment toelichten dat sensoren niet zien, zoals koken, een open raam,
    gasten of vakantie. Het systeem vraagt het zelf bij een sprong die het niet
    kan verklaren, zoals de 2 °C in de woonkamer op de avond van 1 oktober;
  - meehelpen met een proef: de bewoner zet een apparaat aan, het systeem meet.
    Ook dan stuurt het systeem zelf niets;
  - vooraf kiezen wat het straks mag: koelen op netstroom boven het plafond,
    stille uren. Dat zijn dezelfde instellingen als later.
- **Gevoel en context horen bij de dataset.** Ze worden per dag naast het
  logboek bewaard, met tijd en kamer, gaan mee in de export, en zijn invoer voor
  het thermisch model. Ze zijn zo gevoelig als de aanwezigheid. Het precieze
  formaat volgt bij het bouwen.

*Hoe het bewaakt wordt:* een test die de pagina in elke fase rendert en faalt
op woorden die bij een andere fase horen.

*Wanneer:* de schermen bij F, het gebruik van gevoel en context bij D. Dit huis
legt ze deze winter al vast, via de testpagina (besluit 84).

---

## 74. Wie zelf ingrijpt, wordt herkend en met rust gelaten

*Onderwerp: kern en regeling · Status: geldig*

Het oude systeem zet een apparaat dat de bewoner zelf bedient na een paar
minuten terug in zijn eigen stand. De nieuwe regeling kent alleen "handen af"
voor het hele huis (8, 8b), en gaat daarna verder vanaf de stand waarin de
bewoner het apparaat achterliet (49b). Zelf merken dat iemand de
afstandsbediening of de thermostaat gebruikt, kan hij niet: `manualOverride` in
het model is een lege plek die de kern niet uitleest. Onder echte regeling zou
hij dus precies doen wat het oude systeem nu doet.

*Besluit:*

- **Herkennen, per apparaat.** Staat een apparaat anders dan de regeling het
  zette (aan of uit, stand, setpoint), en is er geen eigen opdracht onderweg,
  dan heeft de bewoner ingegrepen. Een ingreep via de app telt net zo.
- **Alleen dat apparaat valt buiten de regeling.** De rest regelt door. Het
  verbruik van het overgenomen apparaat telt mee in het budget, zoals het
  werkelijke verbruik dat nu al doet (49b).
- **Geen vaste minuten, maar een natuurlijk eindpunt.** De bewoner kiest hoe
  lang: een uur, tot vanavond, of tot hij het teruggeeft. Kiest hij niets, dan
  duurt het tot het volgende dagdeel van het dagritme. Zet hij het apparaat zelf
  uit of geeft hij het terug, dan is het meteen voorbij. Daarna gaat de regeling
  verder vanaf zijn stand (49b).
- **Het scherm zegt het.** Wie het overnam, wanneer en tot wanneer, met een
  knop "Geef terug".
- **Herhaald ingrijpen is een signaal.** Zet de bewoner hetzelfde apparaat een
  week lang steeds op dezelfde manier, dan stelt de assistent voor de instelling
  aan te passen (44, 73). Hij past zelf niets aan.
- **De failsafe wint,** net als bij handen af (8).
- **Handen af voor het hele huis blijft bestaan,** als de modus Handmatig.

*Wat het vraagt.* De adapter moet weten welke opdracht hij zelf het laatst gaf
en wanneer, om een eigen wijziging te scheiden van die van de bewoner. Een
apparaat dat een opdracht traag of afgerond uitvoert, mag geen ingreep lijken;
daarvoor komt er een marge in tijd en waarde. En een apparaat dat een opdracht
niet uitvoert, is geen ingreep maar een storing: de bewoner verandert iets, een
storing laat het staan. Bij twijfel tussen ingreep en geen ingreep wint de
ingreep. Een apparaat ten onrechte met rust laten is zichtbaar en onschuldig;
de bewoner overrulen is precies wat hier wordt opgelost.

*Hoe het bewaakt wordt:* tests in de kern en de adapter. Na een ingreep gaan er
geen commando's naar dat apparaat tot het eindpunt; de andere apparaten regelen
door; de failsafe stuurt wel; een eigen opdracht telt niet als ingreep, ook niet
als het apparaat er een minuut over doet.

*Wanneer:* het is een voorwaarde voor stap B. Zonder dit gaat het echte
schakelen niet aan.

*Stand op 2 oktober 2026: de regels zijn gebouwd, het aansluiten niet.*
- In de kern: `SystemState.residentOverrides`. Een overgenomen apparaat krijgt
  geen opdrachten en wordt niet afgebouwd (blokkade `resident_override`); de
  failsafe gaat voor. Zijn verbruik telt niet als terugwinbare ruimte. De
  uitleg krijgt `overrides`, maar alleen als er iets overgenomen is, zodat het
  logboek en de vaste replay zonder ingrepen niets veranderen.
- In `core/override.ts`: tot wanneer een ingreep duurt (een uur, vanavond, tot
  hij wordt teruggegeven, of het volgende dagdeel; in de tijdzone van het huis)
  en hoe een afwijking wordt beoordeeld (gelijk, onderweg, storing, ingreep).
- In `adapters/override-detector.ts`: de herkenner die de laatste opdracht per
  apparaat onthoudt, ingrepen begint en beëindigt (eindtijd, zelf uitgezet,
  teruggegeven) en zijn stand kan bewaren.
- Bewaakt door tests in de kern en voor de herkenner, en door een invariant
  over 3.000 gegenereerde toestanden: een overgenomen apparaat krijgt nooit een
  opdracht, behalve van de failsafe. Die invariant faalt aantoonbaar als de
  controle uit de arbiter wordt gehaald.

Nog te doen bij stap B: de herkenner aansluiten op de actuator-laag (opdrachten
vastleggen als ze uitgaan, waarnemingen erlangs halen), zijn stand meenemen in
`own-state.json` (62), en een deur in de app om over te nemen en terug te geven
(75), die pas met een inlog kan (23, 77). In de schaduwmodus geeft de adapter
`observedDrawW` mee; bij echt schakelen hoort het verbruik van overgenomen
apparaten daar niet in.

---

## 75. Een opdracht aan de assistent wordt een ingreep met een eindtijd

*Onderwerp: visie en principes · Status: geldig*

"Zet de zolder op 21" is geen vraag maar een opdracht van de bewoner. Besluit 44
zegt dat de assistent nooit zelf een dienst aanroept, maar een verzoek omzet in
een intentie voor de arbiter. Besluit 74 zegt dat een ingreep van de bewoner met
rust wordt gelaten tot een eindpunt. Dit besluit legt vast hoe die twee op
elkaar passen.

*Besluit:*

- **Een opdracht via de assistent of de app is een ingreep van de bewoner**
  (74), met de assistent als vertaler. Ze gaat als intentie naar de arbiter
  (44). Over dat apparaat beslist de bewoner; de arbiter bewaakt alleen wat de
  bewoner niet ziet: de failsafe, en de rusttijd die de compressor beschermt.
  Kan iets niet meteen, dan zegt de assistent waarom ("over drie minuten, de
  airco moet eerst rusten").
- **Daarna altijd de vraag tot hoe laat.** Een uur, tot vanavond, of tot ik
  het teruggeef. Met spraak kort: "Tot vanavond, goed?" Zonder antwoord geldt
  het volgende dagdeel (74).
- **Een voorstel voor later, als dat beter is.** Kost het nu netstroom en komt
  er binnen afzienbare tijd zon over, dan zegt de assistent dat erbij, met de
  keuze: "Nu kost het 0,3 kW van het net. Om 15:00 is er zon over. Nu, of om
  15:00?" Eén voorstel, zonder aandringen; de bewoner kiest. Zonder prognose
  (E) baseert hij het op het verloop van vandaag, en als hij niets beters weet,
  zegt hij niets.
- **Hij bevestigt wat er werkelijk gebeurde,** uit het besluit van de arbiter
  en niet uit wat hij dacht te doen (44).

*Wanneer:* met de assistent (G). De knoppen in de app (F) volgen dezelfde
stappen: opdracht, tot hoe laat, en het voorstel voor later als dat er is.

---

## 76. De testpagina is een prototype; de echte app krijgt een bewonerscontract

*Onderwerp: weergave · Status: aangevuld door 94*

Sinds 2 oktober 2026 staat `nieuw.html` naast de schaduwpagina: de ontwerptaal van
besluit 71 op live gegevens. Om snel te kunnen kijken leest hij interne vormen
letterlijk (het `Explanation`-object, redencodes, waarnemingen als `cool@22`) en
rekent hij zelf uit wat een kamer doet, welke kop erboven staat en welke stroom
er loopt. Dat gaat in tegen de regel dat er geen logica in de frontend hoort. Voor
een prototype is dat te verdedigen, voor het product niet. Verandert het besluit
met stap B, D of E, dan breekt de pagina. En de wand, de telefoon en straks de
assistent zouden elk hun eigen uitleg hebben.

*Besluit:*

- **`nieuw.html` blijft een prototype.** Hij is er om rond te kijken en ideeën te
  toetsen, leest alleen, en is niet de basis van stap F. Hij wordt niet verder
  uitgebouwd dan nodig is om iets te toetsen.
- **De echte app krijgt een bewonerscontract van de dienst:** per kamer de status
  in woorden en de soort, de kop van het moment, de stromen in kW, het
  dagoverzicht, wat er opviel. Uitgerekend en getest in de dienst; de app toont
  alleen. Interne vormen veranderen dan achter dat contract, niet in de app.
- **Dezelfde teksten voeden de assistent** (44): één uitleg, op elk scherm gelijk.
- **`/api/vandaag` is het eerste stuk ervan,** en blijft.

*Hoe het bewaakt wordt:* contracttests in de dienst, zoals de sleutels die de
page-test sinds besluit 69 bewaakt.

*Wanneer:* bij stap F. Tot dan alleen kleine aanpassingen aan het prototype.

---

## 77. De add-on opent via Home Assistant; een eigen link pas met een eigen inlog

*Onderwerp: veiligheid · Status: geldig*

De vraag was of de add-on straks een eigen link geeft die elke browser opent,
zonder Home Assistant eromheen.

*Besluit:*

- **De add-on draait naast Home Assistant, op hetzelfde apparaat.** Bij dit huis
  is dat de Pi. Op telefoon, tablet of pc is alleen een browser nodig.
- **Hij opent via Ingress,** achter de inlog van Home Assistant: een menu-item
  "Smart Climate", in elke browser waarin Home Assistant opent en in de app van
  Home Assistant. Geen `ports:` in `addon/config.yaml`, zoals nu (23).
- **Een eigen link** (bijvoorbeeld `http://homeassistant.local:8099`) komt pas
  als de weergave een eigen inlog heeft (stap C). Dan als optie, voor een tablet
  aan de muur in kioskstand.
- **Tot dan, voor de wand:** een eigen gebruiker in Home Assistant voor de
  tablet, één keer inloggen, en een kioskbrowser die rechtstreeks naar de pagina
  van de add-on gaat. De inlog van Home Assistant blijft de deur.
- **Wie Home Assistant zonder add-ons draait** (Container of Core), gebruikt het
  Docker-image, zoals de NAS.

*Wanneer:* de add-on gaat weer aan bij stap B (53).

---

## 78. Geavanceerde functies volgen uit wat het huis heeft; ingrijpende vragen een bewuste keuze

*Onderwerp: visie en principes · Status: geldig*

Op 2 oktober 2026 kwam de omvormer van dit huis lokaal binnen via Modbus. Dat
maakt functies mogelijk die verder gaan dan klimaat: nul-op-de-meter, niet
terugleveren bij een negatieve prijs, en beveiliging tegen overbelasting. Niet
iedereen heeft zo'n koppeling, en wie hem heeft, heeft er een handeling met
gevolgen voor gedaan.

*Besluit:*

- **Wat een huis kan, volgt uit wat het heeft (70),** niet uit een schakelaar
  voor gevorderden:

  | Functie | Wat ervoor nodig is |
  | --- | --- |
  | Koelen en verwarmen op zon | P1-meter |
  | Beveiliging tegen overbelasting | P1-meter met stroom per fase, en de waarde van de hoofdzekering |
  | Negatieve prijs opvangen door zelf te verbruiken | Dynamisch tarief (stap E) |
  | Negatieve prijs opvangen door de omvormer te begrenzen | Dynamisch tarief en besturing van de omvormer |
  | Nul-op-de-meter | Besturing van de omvormer |

- **Overbelasting is een tweede budget naast vermogen.** De arbiter start geen
  apparaat dat de stroom op een fase boven de hoofdzekering zou brengen. Een
  P1-meter met stroom per fase is genoeg; Modbus is er niet voor nodig. De
  waarde van de hoofdzekering vraagt de onboarding.
- **Eerst verbruiken, dan pas begrenzen.** Een negatieve prijs vangt de
  regeling eerst op met wat hij al doet: koelte of warmte opslaan, een boiler,
  een laadpaal (via evcc). Begrenzen van de omvormer is de laag erbovenop, voor
  wie die besturing heeft.
- **Ingrijpende functies vragen drie dingen.** Ingrijpend is alles wat de
  omvormer of het net begrenst, of draaiende apparaten afschakelt.
  1. De bewoner zet ze bewust aan; niets daarvan staat vanzelf aan.
  2. Eerst meekijken, per functie, zoals nu met de airco's.
  3. Een veilige terugval: valt de verbinding weg, dan gaat de omvormer terug
     naar 100%. Een omvormer die op een begrenzing blijft hangen, kost stil
     opbrengst.

  Schrijven naar de omvormer is een nieuwe soort apparaat. De witte lijst van
  `HaClient` (15) krijgt die pas met een eigen besluit.
- **De app laat zien wat het huis kan.** Per functie: beschikbaar of niet, wat
  hij oplevert, en wat ervoor nodig is, met hoeveel moeite: "zelf te doen",
  "geavanceerd" of "installateur nodig". Een gewone gebruiker ziet wat kan; wie
  meer wil, ziet de volgende stap.
- **Bij drie fasen** krijgt elke fase een eigen budget. Op welke fase een
  apparaat zit, leert de regeling uit de sprong in de stroom wanneer het
  aangaat; de bewoner hoeft het niet op te zoeken.

*Voor dit huis:* één fase, hoofdzekering 1 × 35 A (volgens Liander, 2 oktober
2026). Komt in de configuratie zodra het schema er een veld voor heeft.

*Wanneer:* het budget voor overbelasting kan na stap B, als de regeling echt
start en stopt. De stroom per fase kan nu al mee de dataset in (65), net als de
spanning: wat je niet vastlegt, krijg je niet terug. Begrenzen van de omvormer
komt na stap E.

*Aangevuld 6 en 7 oktober 2026: het stroombudget is gebouwd in de schaduwmodus.*
Op 6 oktober koos de bewoner ervoor het niet na B te bouwen maar nu, in de
schaduw: er wordt niets geschakeld, maar het logboek zegt wanneer de arbiter een
start zou tegenhouden, en de dataset telt hoe vaak. Hoe het werkt:

- **De configuratie** kent `grid`: per fase de stroommeter, eventueel de
  spanning, en de zekering in ampère, plus een marge (standaard 2 A). Zonder
  `grid` blijft alles zoals het was. Voor dit huis: één fase, `L1`, 1 × 35 A met
  `sensor.p1_meter_current_phase_1` en `sensor.p1_meter_voltage_phase_1`, die
  daarmee van `recordOnly` naar echte invoer gingen.
- **Een start** wordt afgewezen met `insufficient_current_budget` als de stroom
  op een fase plus wat het apparaat vraagt (geschat vermogen ÷ spanning) boven
  de zekering min de marge komt. Zolang niet bekend is op welke fase een
  apparaat zit, telt het op elke fase.
- **De richting.** Bij één fase volgt die uit het netvermogen: bij teruglevering
  maakt een start de stroom door de zekering juist kleiner. Bij drie fasen geeft
  de P1-meter per fase geen richting, en komt de extra stroom bovenop: voor een
  zekering is voorzichtig de goede kant. Een eerste versie telde ook bij één fase
  altijd bovenop, en zou zo juist bij de meeste zon een start tegenhouden; een
  test ving het.
- **Een ontbrekende meting** is geen reden om stil te staan: dan schat de arbiter
  de stroom uit het netvermogen (`bron: geschat`). Ontbreken beide, dan start
  hij niets, en zegt waarom.
- **Nooit tegengehouden:** afbouwen, parkeren, bijstellen, en de failsafe.
- **Uitleg en logboek:** `Explanation.phases` (stroom, grens, bron), een zin
  voor de assistent en de pagina, en in elk logrecord `fasen`, met
  `stroomGeweigerd` als een start daarop sneuvelde.
- **Bewaakt** door unit-tests (één fase, drie fasen, teruglevering, ontbrekende
  meting, afbouwen), een regel voor duizenden gegenereerde toestanden die
  faalt als de controle uit staat, en een schaduwtest die het logboek leest.
  De vaste replay van 26 augustus blijft gelijk: die heeft geen stroommeting,
  en de schatting uit het netvermogen komt daar nergens bij de grens.

Nog niet: leren op welke fase een apparaat zit (deel 2 van dit besluit), de
hoofdzekering vragen in de onboarding, en draaiende apparaten afschakelen bij
overbelasting; dat laatste is ingrijpend en vraagt een bewuste keuze.

*Voor dit huis, vooruit:* er loopt een aanvraag voor drie fasen, 3 × 25 A,
die eind 2026 gerealiseerd wordt (volgens de bewoner, 7 oktober 2026). Dan
krijgt `grid` drie fasen met de P1-sensoren per fase, en wordt het budget per
fase hier ook in de praktijk getest; tot dan alleen met tests.

---

## 79. Wat een pushmelding krijgt, en wat in de app blijft

*Onderwerp: weergave · Status: aangevuld door 183*

Een app die te vaak meldt, wordt uitgezet; een app die het belangrijke niet
meldt, wordt niet vertrouwd. Op 2 oktober 2026 koos de bewoner per soort.

*Besluit:*

| Wat | Hoe |
| --- | --- |
| Iets nieuws in Home Assistant (72) | alleen in de app, als voorstel bovenaan Kamers en op Thuis |
| Iets wat de regeling raakt: een verdwenen sensor, een airco die niet reageert, de failsafe (72) | pushmelding |
| Een voorstel van de assistent (44, 74) | alleen in de app, bij "Opgevallen"; een voorstel heeft geen haast |
| Opgevallen sluipverbruik | één pushmelding de ochtend erna, alleen als de nacht duidelijk boven de laagste nachten van het huis ligt |
| Een ingreep die afloopt (74) | een pushmelding een kwartier vooraf, met "Nog een uur" en "Laat maar"; alleen bij een ingreep met een eindtijd |

*Nachtrust:* tussen 23:00 en 07:00 alleen wat dringend is, dus wat de regeling
raakt. De rest wacht tot 07:00.

*Wat ervoor nodig is:* een manier om de telefoon te bereiken. In de add-on is
dat de app van Home Assistant (een melding via de notify-dienst), en dat is
schrijven naar Home Assistant: het hoort bij de inlog en het besluit over
schrijven (23, 77). De niveaus en de nachtrust worden later per bewoner
instelbaar; dit zijn de standaarden.

---

## 80. Iedereen in huis bedient; één beheert

*Onderwerp: veiligheid · Status: geldig*

Een huis heeft meer dan één bewoner, en niet iedereen hoeft alles te kunnen.
Gekozen op 2 oktober 2026.

*Besluit:* twee rollen.

- **Bewoner:** een kamer bijsturen, een apparaat overnemen en teruggeven (74,
  75), de modus kiezen, zeggen hoe het voelt en een moment toelichten (73).
- **Beheerder:** daarnaast de comfortgrenzen, de kamers en zones (72), wat de
  regeling mag (zoals koelen op netstroom, 50), ingrijpende functies (78) en
  de fase: leren, meekijken of regelen (73).

In de add-on volgt de rol uit Home Assistant: een beheerder daar is beheerder
hier, de rest is bewoner. Alle gevoelstikken tellen even zwaar; het model
middelt over wie er thuis is.

*Wanneer:* met de inlog (23, 77).

---

## 81. Een zone met meer sensoren koelt op de warmste en verwarmt op de koudste

*Onderwerp: kern en regeling · Status: aangevuld door 95*

Met kamers en zones uit elkaar (72) kan één zone meer kamers met elk een
thermometer hebben, zoals keuken en woonkamer op één airco. Gekozen op 2
oktober 2026.

*Besluit:* bij koelen telt de warmste kamer, bij verwarmen de koudste. Niemand
in de zone krijgt het te warm of te koud; dat kost iets meer dan regelen op een
gemiddelde, en dat is de afspraak. De hysterese (de schakelbanden) geldt op die
kamer. De app laat zien op welke kamer de zone op dat moment regelt.

*Wanneer:* met het model voor kamers (72, stap C). Tot dan heeft elke zone één
thermometer en verandert er niets.

*Aanvulling, dezelfde dag: twee meters in één ruimte.* De regel hierboven is
voor aparte kamers. Hangen er twee meters in dezelfde ruimte, zoals in dit huis
de Nest aan de keukenkant en de screenschakelaar in de zithoek, dan zou "de
warmste telt" bij koelen op de keukenkant regelen, ook als er gekookt wordt.
Daarom wijst de bewoner per ruimte aan welke meter telt: de plek waar je zit.
De andere meet mee, voor de dataset en het thermisch model (D), maar stuurt
niet. Wijst niemand iets aan, dan telt de meter die de ruimte als eerste kreeg.
De app laat beide zien, met het verschil.

Een thermostaat die zelf de ketel regelt, zoals de Nest, blijft op zijn eigen
meting stoken. Telt een andere meter, dan zet Smart Climate de Nest zoveel hoger
of lager als het verschil dat het thermisch model tussen de twee meters kent.
Daarvoor moet dat verschil eerst gemeten zijn. In dit huis schrijft de
schakelaar sinds 2 oktober mee (`recordOnly`). De woonkamer blijft op de Nest
regelen tot de vergelijking er ligt, en tot het moment van echt schakelen (64),
want het oude systeem regelt ook op de Nest.

---

## 82. Zonder verbinding toont de tablet de laatste stand, gemarkeerd

*Onderwerp: weergave · Status: geldig*

Een tablet aan de muur verliest weleens de verbinding: de wifi, een herstart
van de NAS, een update van Home Assistant. Gekozen op 2 oktober 2026.

*Besluit:* het scherm blijft staan met de laatste waarden, grijs gemaakt, met
"Geen verbinding sinds 14:02". De regeling draait niet op de tablet maar in de
dienst, en dat staat erbij: "De regeling loopt gewoon door." Bedienen kan niet
tot de verbinding terug is; de knoppen zijn dan uitgeschakeld en zeggen
waarom. De tablet herstelt de verbinding zelf.

Is niet de verbinding weg maar de dienst zelf, dan zegt het scherm dat ook, met
wat het vangnet doet: "Smart Climate reageert niet; je huidige regeling heeft
het overgenomen" (het teken van leven uit stap B).

*Gebouwd op 7 oktober 2026, het eerste deel.* Valt de stroom van besluiten
langer dan vijftien seconden weg, dan wordt de app grijs met de laatste stand,
met bovenaan "Geen verbinding sinds 14:02" en dat de regeling op de NAS gewoon
doorloopt; knoppen en velden doen dan niets. Een korte onderbreking, zoals bij
een uitrol, telt niet. De browser maakt de verbinding zelf opnieuw. Het tweede
deel, de dienst zelf die niet reageert met het vangnet erbij, volgt met stap B.

---

## 83. Ruwe data twee jaar, daarna samengevat

*Onderwerp: meten, data en analyse · Status: geldig*

Gevoel, toelichting en aanwezigheid zijn persoonlijke gegevens; het logboek en
de ruwe historie bewaren ze nu onbeperkt. Het thermisch model heeft wel een
paar winters nodig. Gekozen op 2 oktober 2026.

*Besluit:* ruwe gegevens, per minuut en met wie er thuis was, blijven twee jaar
bewaard. Daarna worden ze samengevat per uur en zonder aanwezigheid; de
samenvatting blijft. Het thermisch model leert in die twee jaar en houdt zijn
geleerde getallen. Exporteren (48) en alles verwijderen kan de beheerder
altijd.

*Wanneer:* het eerste moment waarop iets ouder dan twee jaar is, is september
2028; het samenvatten hoort uiterlijk dan te bestaan. Tot dan blijft alles
staan, ook in de back-up.

---

## 84. Gevoel en toelichting mogen deze winter via de testpagina, naar een eigen bestand

*Onderwerp: veiligheid · Status: geldig*

Besluit 73 maakt gevoel ("te koud, goed, te warm") en toelichting ("we kookten")
tot data voor het thermisch model. Zonder ze deze winter vast te leggen, leert
het model een winter lang zonder. De weergave op de NAS leest alleen (42), en
een inlog is er nog niet (23). Op 2 oktober 2026 koos de bewoner bewust voor
een uitzondering: de testpagina mag ze afgeven.

*Besluit:* een tweede, smalle deur: `POST /api/gevoel`.

- **Naar een eigen bestand, nooit naar Home Assistant.** `gevoel.ndjson` in de
  logmap, regel per regel. Besluit 15 blijft staan: `HaClient` schrijft niets.
- **Alleen vaste woorden voor een bestaande zone.** Gevoel: `te_koud`, `goed`,
  `te_warm`. Toelichting: `koken`, `raam_open`, `gasten`, `douche`,
  `zon_door_raam`, `weet_niet`. Geen vrije tekst, en wat er verder in een
  verzoek staat, komt niet in het bestand.
- **Een grens op het tempo:** dertig per tien minuten voor het hele huis, en de
  grens op de grootte die de server al had.
- **Dezelfde schakelaar als de onboarding:** de route bestaat alleen als `main.ts`
  het logboek meegeeft, en dat doet hij alleen als er gelogd wordt. Elke andere
  route en methode blijft achter de muur; tests bewijzen beide.
- **Het hoort bij de dataset:** de export neemt het bestand mee (48), en het
  thermisch model leest het (D).

*Het risico, bewust genomen:* iedereen op het thuisnetwerk of in het tailnet kan
een tik afgeven. Het ergste dat dat oplevert, is ruis in de dataset, en die is
eruit te filteren. Het huis is alleen daar bereikbaar (besluit 23, aantekening
van 1 oktober). Bij een product buiten dit huis gaat deze deur achter de inlog
(77, 80).

---

## 85. Bij zon over: eerst comfort, dan de batterij, dan de auto

*Onderwerp: kern en regeling · Status: geldig*

Zodra er een laadpaal en een thuisbatterij bij komen (via evcc en Predbat),
vragen drie verbruikers om dezelfde zonnestroom. Gekozen op 2 oktober 2026.

*Besluit:* de volgorde is comfort (de airco's, de verwarming op zon), dan de
batterij (voor de avond), dan de auto. Met één uitzondering die de bewoner zet:
"auto vol om 7:00" geeft de auto voorrang tot hij genoeg heeft voor dat
tijdstip. Smart Climate stuurt laadpaal en batterij niet zelf, maar ziet ze in
het budget en geeft evcc en Predbat door hoeveel er over is.

*Wanneer:* met de koppeling van laadpaal en batterij; niet voor dit huis
nodig zolang die er niet zijn.

---

## 86. De app is vanaf het begin toegankelijk en tweetalig

*Onderwerp: weergave · Status: geldig*

Achteraf toegankelijk maken is duurder dan het meteen doen. Gekozen op 2
oktober 2026.

*Besluit:*

- **Grote tekst en contrast.** De app volgt de tekstgrootte van de telefoon, en
  alle tekst haalt het contrast van WCAG AA, ook op de donkere wand.
- **Bedienbaar zonder kijken.** Alles werkt met een schermlezer (VoiceOver,
  TalkBack): echte knoppen met namen, en elke tekening heeft een beschrijving
  die zegt wat er gebeurt, niet alleen wat er staat.
- **Engels naast Nederlands.** Alle teksten komen uit één plek en zijn
  vertaalbaar; Engels is de tweede taal. Dat geldt ook voor de uitleg uit het
  bewonerscontract (76) en voor de assistent.

*Hoe het bewaakt wordt:* een toegankelijkheidscontrole in de page-test (69)
zodra stap F gebouwd wordt.

---

## 87. Donker, met later een lichte versie en een eigen accentkleur

*Onderwerp: weergave · Status: aangevuld door 181*

Gekozen op 2 oktober 2026, als aanvulling op besluit 71.

*Besluit:* alles begint in de donkere ontwerptaal. Op de telefoon komt een
lichte versie als keuze zodra de app staat; de wand blijft donker. En de
bewoner kan een accentkleur kiezen voor de app: het menu, de knoppen, het logo.

*Wat de accentkleur niet raakt:* de kleuren die iets betekenen. Blauw is
koelen, oranje verwarmen, amber wachten, groen goed. Die blijven overal gelijk,
anders zegt een kleur op de ene telefoon iets anders dan op de andere. En de
kiezer biedt alleen kleuren die het contrast van besluit 86 halen.

---

## 88. De app noemt alleen een oorzaak die gemeten is

*Onderwerp: weergave · Status: geldig*

Op 3 oktober 2026 bevestigde een proef dat ongeveer 140 W 's nachts bij de pc
hoorde: de pc ging uit en de nacht kwam op 165 W. Maar de P1-meter ziet het hele
huis, niet de pc. Een kaart die "je pc stond aan" zegt, gokt. Bij de volgende
keer kan het net zo goed een kachel, een lader of een vergeten lamp zijn. Gekozen
door de bewoner op 3 oktober 2026.

*Besluit:* wat de app zegt, is gemeten. Een oorzaak noemt hij alleen als een
meter hem aantoont.

- **Zonder eigen meter: het wat, het wanneer en het hoeveel.** "Vannacht 140 W
  meer dan je laagste nachten, van 23:10 tot 07:30. Staat er iets aan?" Geen
  apparaat, ook niet met "waarschijnlijk" ervoor.
- **Met een eigen meter: het apparaat bij naam.** Een slimme stekker of een
  energiesensor die in de app aan een apparaat gekoppeld is (72), en die het
  verschil ook echt meet. Dan mag het: "Je pc verbruikte vannacht 140 W."
- **Wat de bewoner zelf zegt, blijft van de bewoner.** Antwoordt hij op de vraag
  "dat was de pc", dan onthoudt de app dat als zijn toelichting (73, 84), en
  toont hij het zo: "Jij zei: de pc." Komt hetzelfde patroon terug, dan mag de app
  vragen "Weer de pc?", maar hij stelt het niet vast.
- **Dit geldt voor alles wat opvalt,** niet alleen voor het sluipverbruik: een
  kamer die sneller afkoelt (een raam?), een airco die meer vraagt dan anders. De
  app beschrijft het patroon en vraagt; de redenen die de regeling zelf geeft
  (het `Explanation`-object) zijn wel gemeten en blijven zoals ze zijn.

*Hoe het bewaakt wordt:* in het bewonerscontract (76) heeft een melding over iets
dat opviel alleen een veld voor een apparaat als er een meter van dat apparaat
achter staat; een contracttest bewijst dat het zonder meter leeg blijft.

---

## 89. Elke omvormer werkt; de app meet hoe snel de zonnesensor is en wijst de lokale weg

*Onderwerp: kern en regeling · Status: geldig*

Op 3 oktober 2026 lag de vergelijking er: de Modbus-sensor van de SolarEdge
geeft elke 61 seconden een waarde, de cloud elke 15 minuten, als momentopname.
De waarden komen overeen (mediaan −10 W), maar bij wisselend weer zit de cloud
honderden watts naast wat er op dat moment binnenkomt. Andere merken hebben
hetzelfde verschil, met een andere weg naar lokaal. Een Growatt bijvoorbeeld
heeft Modbus op een RS485-aansluiting, niet via het netwerk, en de standaard
WiFi-stick praat alleen met de cloud. Gekozen op 4 oktober 2026.

*Besluit:*

- **De regeling is niet aan een merk gebonden.** `solarProduction` is een gewone
  sensor in W. Elk merk werkt, via de cloud of lokaal.
- **De app meet zelf hoe vaak de zonnesensor een nieuwe waarde geeft,** overdag,
  bij de onboarding en daarna doorlopend. Dat is een meting, geen aanname over
  het merk (88).
- **Is dat trager dan eens per twee minuten, dan zegt hij het,** met wat het
  kost: "Je zonnesensor geeft eens per 15 minuten een waarde. Met een lokale
  koppeling zie ik een wolk binnen een minuut, in plaats van na een kwartier."
  Eén keer bij de onboarding en bij "Wat je huis kan" (78), geen pushmelding
  (79).
- **Met de lokale weg voor dat merk,** en de moeite die erbij hoort, op de
  schaal van besluit 78:

  | Merk | Lokale weg | Moeite |
  | --- | --- | --- |
  | SolarEdge | Modbus TCP aanzetten in SetApp, met de integratie SolarEdge Modbus Multi | geavanceerd, soms de installateur |
  | Growatt | RS485 naar het netwerk (bijvoorbeeld een Elfin EW11) of een USB-stick aan Home Assistant; of de WiFi-stick met andere firmware | geavanceerd |
  | Elk merk | Een kWh-meter op de groep van de panelen, naast de P1-meter | zelf te doen of installateur |

  De tabel groeit met de huizen die erbij komen. Wat er voor een merk staat,
  is nagegaan, niet aangenomen; wat nog niet is nagegaan, krijgt alleen de
  kWh-meter als weg.
- **Het merk leidt de app af uit Home Assistant** (de integratie van de sensor).
  Weet hij het niet, dan vraagt hij het, en zonder antwoord noemt hij de
  kWh-meter.
- **Een andere zonnesensor is een breukpunt in de dataset.** De app zet de
  nieuwe eerst naast de oude (65), vergelijkt een paar dagen, en legt de datum
  van de overstap vast, zoals in dit huis.

*Wat dit niet regelt:* het begrenzen van de omvormer. Dat blijft bij besluit
78, met een eigen besluit voor het schrijven. Per merk moet dan nagegaan worden
of een vermogensgrens via Modbus in geheugen terechtkomt dat slijt bij vaak
schrijven; dan mag de regeling hem niet elke minuut bijstellen.

*Wanneer:* de meting en de melding bij de onboarding (stap F). De meting kan
eerder in de dienst, als deel van het bewonerscontract (76).

*Voor dit huis: omgezet op 4 oktober 2026.* Tot dan kwam `solarProduction` uit de
cloudkoppeling van SolarEdge (`sensor.solaredge_huidig_vermogen`), die precies
elke 15 minuten bijwerkt. Sinds 2 oktober 10:11 liep de Modbus-sensor mee in
`recordOnly`. Na drie dagen (een wisselende op 2 oktober, twee rustiger en
zonniger) was de uitkomst: elke 61 seconden een waarde, nooit onbeschikbaar,
's avonds netjes 0, en per dag 2 tot 3% onder de cloud, wat past bij een
momentopname per kwartier. Sindsdien is `solarProduction`
`sensor.solaredge_i1_ac_power`; de cloudsensor schrijft mee in `recordOnly`, net
als de stroom en spanning op fase 1 van de P1-meter (78). Het breukpunt in de
kolom `zonW` is de herstart van de dienst op 4 oktober, na deze wijziging. De
besluiten merken het niet: de regeling rekent het budget op de P1-meter (47),
en het oude systeem gebruikt de cloudsensor alleen voor de weergave
(`sensor.zonnepanelen_vermogen_w` in `pv_overschot.yaml`).

---

## 90. Alleen sturen wat afwijkt; slimmere timing moet eerst in de replay winnen

*Onderwerp: kern en regeling · Status: geldig*

Het oude systeem laat de airco's vaak piepen. Als het ingrijpt, stuurt het
altijd `set_hvac_mode: cool` én `set_temperature`, ook als alleen de temperatuur
anders is. En de PV-logica stuurt opnieuw zolang een airco "niet actief koelt",
ook als hij gewoon zijn temperatuur heeft gehaald en de compressor terugschakelt.
De kern doet dat al anders: `commandsFor` in de arbiter stuurt een stand alleen
als die afwijkt, een setpoint alleen buiten de tolerantie, en niets als alles al
goed staat. Gekozen op 5 oktober 2026.

*Besluit, deel 1: sturen in stap B.* De dienst die echt stuurt:

- **Leest de stand opnieuw vlak voor hij stuurt,** niet de momentopname van de
  beslissing. Wat dan al goed staat, gaat niet de deur uit.
- **Stuurt stand en temperatuur samen** als het apparaat uit staat en de
  koppeling dat in één opdracht kan. Per koppeling na te gaan; voor de
  LG-airco's van dit huis eerst testen hoeveel piepjes dat geeft.
- **Controleert na het sturen of het aankwam,** met de wachttijd van de
  detector (74). Kwam het niet aan, dan is dat een storing en geen reden om te
  blijven herhalen.
- **Heeft een piepbudget:** per apparaat hooguit een paar opdrachten per uur,
  en een setpoint alleen in hele stappen bijgesteld. Goed voor de oren en voor
  het apparaat.

*Besluit, deel 2: de timing blijft tot B gelijk aan het oude systeem.*
Stabilisatie (5 minuten, ook na parkeren, 61), minimale draaitijd, rusttijd,
standby op 25/18 en één start per beslissing (68). In de schaduw moeten de regels
gelijk zijn, anders vergelijk je twee regelingen. Slimmer kan wel, en dit zijn de
kandidaten:

1. **Stabiliseren op meting:** klaar zodra het vermogen van het apparaat een
   minuut stabiel is, met de 5 minuten als maximum.
2. **Parkeren of uit, op wat er nog komt.** Zie hieronder.
3. **De compressor beschermen met starts per uur,** met de minimale draaitijd
   als ondergrens.
4. **Het piepbudget van deel 1** ook als regel in de arbiter, zodat de replay
   het kan tellen.

Een kandidaat gaat pas in de regeling als hij in de replay op de eigen dataset
wint: minder starts en minder opdrachten, bij hetzelfde comfort en niet meer
netstroom. Pas na de start van B, zodat de vergelijking deze winter zuiver
blijft.

*Parkeren of uit: op de stand van de zon, niet op de klok of de zonsondergang.*
De kern kent nu alleen "zon boven de horizon" (`sun.sun`): de strategie voor
zonnestroom stopt als de zon onder is. De dagdelen (nacht, voorverwarmen, dag)
volgen de klok, en dat blijft zo, want die gaan over het ritme van de bewoners.
Maar voor zonnestroom is de zonsondergang te laat: op 2 oktober leverden de
panelen om 18:00 nog 260 W, en de zon ging om 19:05 onder. Wanneer er niet
genoeg meer komt, hangt af van de ligging van de panelen, van schaduw en van
het seizoen. Daarom:

- **De stand van de zon wordt uitgerekend** uit de tijd en de ligging van het
  huis (hoogte en richting van de zon). Dat is zuiver, dus in de kern, en
  hoeft niet uit Home Assistant te komen. De ligging hoeft maar op één
  decimaal (ongeveer 10 km): genoeg voor de zon, niet genoeg om het huis te
  vinden.
- **Het huis leert wat zijn panelen bij elke zonnestand hooguit leveren,** uit
  de eigen dataset: het hoogste van de afgelopen weken bij die stand. Dat is de
  opbrengst bij een heldere hemel, voor dit dak.
- **Bij een dip vergelijkt de regeling met dat plafond.** Kan er bij deze
  zonnestand nog genoeg komen voor het apparaat, dan is het een wolk: parkeren.
  Kan dat niet meer, dan is de zonnige dag voorbij: meteen uit, geen standby
  die eindigt in een tweede schakeling.
- **Met E (prognose) en D (hoe snel de kamer verwarmt)** wordt het beter: of de
  wolk lang duurt, en of de kamer de dip kan opvangen.

Dit is kandidaat 2 en moet dus ook eerst in de replay winnen.

*Wanneer:* deel 1 bij stap B. De kandidaten daarna, elk na een replay. Het
plafond per zonnestand kan nu al worden uitgerekend uit de dataset; daarvoor
is sinds 4 oktober de zonnestroom per minuut er (89).

*Aangevuld 7 oktober 2026: kandidaat 2 gemeten.* Het plafond per zonnestand
wordt nu geleerd (aanvulling bij 93), en `tools/onderzoek/decision-90.ts` speelt
dezelfde minuten af met en zonder de kandidaat. Het plafond komt telkens uit
de andere dagen, nooit uit de dag die wordt afgespeeld. Venster 20 tot 30
september (15.262 minuten; de zon uit het beslislogboek, want dat venster kent
geen zonnesensor):

| | starts | hervat | parkeren | opdrachten | standby (min) | draaien (min) |
| --- | --- | --- | --- | --- | --- | --- |
| woonkamer, zoals nu | 43 | 13 | 54 | 268 | 292 | 2.165 |
| woonkamer, verbruik van nu | 52 | 1 | 9 | 147 | 48 | 2.138 |
| woonkamer, laagste van het uur | 43 | 13 | 51 | 262 | 277 | 2.165 |
| zolder, zoals nu | 36 | 12 | 48 | 227 | 269 | 1.570 |
| zolder, verbruik van nu | 37 | 8 | 18 | 140 | 110 | 1.489 |
| zolder, laagste van het uur | 36 | 12 | 45 | 220 | 254 | 1.570 |

- **Met het verbruik van dit moment verliest hij.** Veel minder opdrachten,
  maar meer koude starts, en van de 69 keer meteen uit hervatte de huidige
  regeling er 34 binnen een kwartier. Koken of een wasmachine laat de dag
  voorbij lijken terwijl de zon er nog is.
- **Met het laagste verbruik van het afgelopen uur wint hij, nipt:** minder
  opdrachten en minder standby, evenveel starts, draaiminuten en netstroom. Van
  de 6 keer meteen uit hervatte de huidige regeling er één. De winst is klein
  omdat de meeste parkeerbeurten echte wolken zijn, en dan is parkeren goed.

Dus: kandidaat 2 gaat met het laagste verbruik van het uur in de regeling,
volgens deel 2 pas na de start van B, en na een tweede meting op een venster
met meer einde-van-de-dag-momenten (het voorjaar). Kandidaat 1 (stabiliseren
op meting) vraagt het vermogen van een airco die de arbiter zelf bestuurt; dat
bestaat pas bij B. Kandidaten 3 en 4 zijn grenzen op starts en opdrachten per
uur; die kan de replay nu al tellen, en dat is de volgende meting.

*Aangevuld 7 oktober 2026: kandidaten 3 en 4 gemeten.* `tools/onderzoek/decision-90-limits.ts`
telt per airco en per klokuur de starts en opdrachten, en speelt dezelfde
minuten af met een grens erin. Een start of een nieuw setpoint boven de grens
vervalt; afbouwen nooit. Augustus (14.476 minuten), woonkamer:

| | starts | opdrachten | draaien (min) | netstroom (kWh) |
| --- | --- | --- | --- | --- |
| zoals nu | 84 | 391 | 3.092 | 10,76 |
| hooguit 2 starts per uur | 79 | 372 | 2.983 | 10,57 |
| hooguit 3 starts per uur | 84 | 391 | 3.092 | 10,76 |
| hooguit 4 opdrachten per uur | 46 | 227 | 1.951 | 8,70 |
| hooguit 6 opdrachten per uur | 63 | 301 | 2.608 | 9,75 |

De zolder en het septembervenster laten hetzelfde beeld zien.

- **Kandidaat 3 doet bij 3 starts per uur niets:** de regeling komt daar nooit
  boven, door de stabilisatie (61) en één start per beslissing (68). Bij 2 per
  uur vallen er een paar starts weg, maar ook ruim 100 minuten draaien. Dat is
  minder comfort, dus geen winst. Hij mag als vangnet in de regeling, op 3: dan
  verandert er niets, en beschermt hij de compressor als iets anders misgaat.
- **Kandidaat 4 verliest.** De regeling geeft vaak drie of meer opdrachten per
  uur, want één keer starten, parkeren en uitzetten is al vijf opdrachten (stand
  en setpoint bij starten en parkeren). Een harde grens van 4 of 6 per uur kost
  16 tot 37% van de draaitijd. Minder gepiep moet daarom uit deel 1 komen: stand
  en temperatuur samen sturen, en niets sturen wat al goed staat. Dat hoort bij
  de actuator-laag van B, niet bij de arbiter.

---

## 91. De add-on krijgt een eigen integratie; de bewoner plakt geen YAML

*Onderwerp: visie en principes · Status: aangevuld door 184*

Fase 1 van de assistent (ONTWERP §7) werkt in dit huis met twee bestanden die
de bewoner zelf in Home Assistant zet: zinnen in `custom_sentences/nl/` en een
`rest_command` met `intent_script` in `configuration.yaml` (`ha-assist/`).
Voor een test is dat goed. Voor een product niet: een bewoner hoort geen YAML
te plakken, net zoals hij nooit een entity-ID ziet (45). Gekozen op 5 oktober
2026.

*Besluit:* naast de add-on komt een eigen integratie van Smart Climate.

- **Installeren is: add-on, integratie, één klik.** De add-on meldt zich aan
  bij Home Assistant. Die toont "Nieuw apparaat gevonden: Smart Climate", en
  met één klik staat de integratie erin. Zolang de integratie niet in Home
  Assistant zelf zit, installeert de bewoner hem eerst via HACS.
- **De integratie registreert de vragen voor Assist in code.** Geen
  `intent_script` en geen `rest_command` in de configuratie van de bewoner.
  Kan de integratie de zinnen niet zonder bestand aanbieden, dan schrijft hij
  één eigen bestand in `custom_sentences/`. Dat bestand is van de integratie:
  hij maakt het, werkt het bij en haalt het weg bij verwijderen.
- **Niet: de add-on schrijft in de configuratie van de bewoner.** Dat kan
  technisch, maar het botst met wat er al staat, vraagt een herstart en is
  slecht terug te draaien.
- **Niet: een eigen gespreksagent.** Dan gaat ook "doe het licht aan" eerst
  langs Smart Climate. Dat is te breed voor een klimaatregeling.
- **De integratie is ook de weg voor stap B.** Een opdracht die echt schakelt,
  loopt door Home Assistant met diens inlog, in plaats van een losse sleutel
  (77, 80). En de stand per kamer kan als sensor beschikbaar komen, voor wie
  hem in een eigen dashboard of automatisering wil.

*Nog uit te zoeken:* of een integratie zinnen voor Assist kan aanbieden zonder
bestand, via hetzelfde mechanisme als de zin-triggers van automatiseringen.

*Voor dit huis:* tot die integratie er is, blijven de bestanden in
`ha-assist/` de manier om de assistent te testen.

*Wanneer:* bij het product (H), samen met de add-on (53, 77).

---

## 92. Zonwering hoort bij het klimaat; verlichting regelt Smart Climate niet

*Onderwerp: visie en principes · Status: aangevuld door 97*

Na de laatste fase kwam de vraag of slimme verlichting in de app hoort.
Gekozen op 5 oktober 2026.

*Besluit, deel 1: zonwering wordt een klimaatapparaat.* Een screen die op tijd
dichtgaat, houdt warmte buiten die een airco anders weer moet wegkoelen, vaak
goedkoper dan koelen, ook op zon. In de winter andersom: open laten is gratis
verwarmen. Het past op wat er al ligt:

- **De stand van de zon** wordt al uitgerekend (90), en de toelichting "zon door
  het raam" wordt al vastgelegd (84).
- **Het thermisch model (D)** leert hoeveel zon er door elk raam binnenkomt, en
  dus wat een screen scheelt.
- **In de arbiter** is een screen een apparaat dat geen vermogen vraagt, met
  dezelfde regels voor de bewoner die zelf ingrijpt (74). Wie de screen zelf
  bedient, wordt met rust gelaten.
- **Een eigen meting gaat voor een aanname (88).** Somfy-screens melden wie ze
  vergrendelde (de bewoner, wind, een andere bediening). Dan kan de app zeggen
  dat de wind hem ophaalde, in plaats van te raden.

*Voor dit huis:* de screens hangen aan de voorkant, in de woonzone op de
begane grond, en krijgen de ochtendzon (volgens de bewoner, 5 oktober 2026). Ze
zitten via Somfy (Overkiz) in Home Assistant: `cover.screen`,
`cover.zonnescherm` en `cover.io_2243641_1`, met een eigen zonnesensor op de
screen (`sensor.screen_screen_luminance` in lux en
`sensor.screen_screen_sun_energy` in W). Die meet de zon op de gevel, los van
de ligging van de panelen. Sinds 5 oktober schrijven ze mee in `recordOnly`
(65), met de stand van de screen (`current_position`) in de historie. Wie hem
vergrendelde (`sensor.screen_priority_lock_originator`) en het doel van de
beweging (`sensor.screen_target_closure`) staan in Home Assistant standaard
uit; de bewoner zette ze op 5 oktober aan.

*Besluit, deel 2: verlichting regelt Smart Climate niet.* Bij licht valt weinig
energie te winnen; LED vraagt weinig, dus het budget, de zon en de tarieven
doen er nauwelijks toe. Home Assistant doet het al goed (automatiseringen,
Adaptive Lighting), en Assist begrijpt "doe het licht aan" zelf. Daarom:

- **Licht blijft invoer.** De avondstand loopt door zolang er licht brandt
  (`eveningExtensionLights`).
- **De app mag licht tonen en bedienen,** via Home Assistant: welke lampen aan
  zijn, met een knop, in het huis waarop je inzoomt (ONTWERP §4, "Het huis is
  de navigatie"). Dan hoeft de bewoner niet uit de app, zonder dat Smart
  Climate het licht regelt.
- **Spraak over licht** blijft bij Assist van Home Assistant (91).

*Wanneer:* zonwering na D, als het thermisch model laat zien wat een screen
scheelt. Licht tonen en bedienen kan met de schermen (F). Vastleggen doet de
dienst nu al. *Aangevuld 5 oktober 2026:* licht bedienen kan al in de proef, met
een eigen smalle deur (97).

---

## 93. Hoe het huis en de panelen liggen, meet de app zelf; de bewoner bevestigt

*Onderwerp: meten, data en analyse · Status: geldig*

Een plattegrond met een kompas, een zonneprognose, het maximum per zonnestand
(90) en het thermisch model hebben allemaal nodig hoe het huis en de panelen
liggen. Een bewoner weet dat zelden precies, en hoort het niet op te zoeken:
geen kompasrichting, geen helling, geen wattpiek, geen omvormertype. Gekozen
op 5 oktober 2026, op voorstel van de bewoner.

*Besluit:*

- **Twee vragen in de onboarding, met een tekening van het huis.** "Waar
  liggen je panelen?" (dak aan de voorkant, aan de achterkant, beide kanten,
  plat dak, weet ik niet) en "Hoeveel ongeveer?" (mag leeg). De ligging van het
  huis komt uit Home Assistant, op één decimaal (90).
- **De richting en helling van de panelen meet de app,** door de opbrengst per
  minuut te vergelijken met de stand van de zon. Het moment van de piek zegt de
  richting, de vorm van de dagcurve en later het verschil tussen de seizoenen
  de helling. Alleen de heldere momenten tellen (de bovenkant van de metingen).
  Een brede, platte curve wijst op twee vlakken, zoals oost en west, en dan
  zoekt hij er twee.
- **Het vermogen ook:** de wattpiek, en of de omvormer de piek afkapt. Een
  afgekapte piek telt niet mee voor de richting.
- **De richting van de gevels** volgt uit een zonnesensor op die gevel, zoals
  die van de screen (92). Een gevel staat rechtop, dus de piek zegt de richting
  meteen. Met de antwoorden van de bewoner (de panelen liggen aan de
  achterkant) geeft dat het kompas van het hele huis, en de twee metingen
  controleren elkaar.
- **De bewoner bevestigt,** in gewone woorden: "Je panelen liggen ongeveer op
  het zuiden, helling rond 35°, samen zo'n 2,4 kWp. Klopt dat?" Met een knop om
  het te verbeteren. Wat hij verbetert, wint van de meting; wat de meting later
  anders ziet, wordt een vraag en geen stille wijziging.
- **Zekerheid hoort erbij.** Na een paar heldere dagen is de richting
  betrouwbaar, de helling en het vermogen na een paar weken. Tot dan zegt de
  app "ongeveer" en hoeveel heldere dagen hij nog nodig heeft.

*De eerste poging in dit huis (5 oktober, drie dagen per minuut):* met één vlak
kwam er "ongeveer het zuiden" uit, met de piek rond het middaguur. Dat was
fout. De bewoner zei daarna: zes panelen ongeveer op het oosten, zes ongeveer op
het westen. Een dak op oost en west geeft samen precies zo'n brede curve met de
piek rond het middaguur, en 1.084 W om 09:25 was de oostkant. Met twee vlakken
tegenover elkaar past het acht keer beter: het oostvlak rond 95 tot 100° (oost,
iets naar het zuiden), het westvlak rond 275 tot 280°, helling rond 45 tot 50°.
Het vermogen komt grof uit op zo'n 5 kWp, ongeveer 410 Wp per paneel; dat is nog
onzeker, want het hangt af van het model voor een heldere hemel. De voorgevel
krijgt de ochtendzon, dus het oostvlak ligt waarschijnlijk aan de voorkant.
Volgens de bewoner is het werkelijk 4.680 Wp (390 Wp per paneel), met een
omvormer van 3.000 W: de schatting zat 7% te hoog, na drie bewolkte dagen. Met
een omvormer van 3.000 W op 4.680 Wp kapt hij op heldere zomerdagen rond het
middaguur af. Bij oost-west gebeurt dat minder, want de twee vlakken pieken op
verschillende tijden. De meting moet die afgekapte uren dus herkennen en niet
gebruiken voor richting en helling.

Wat dit leert voor de app: één vraag ("waar liggen je panelen?") voorkomt een
verkeerde fit, en de meting moet twee vlakken altijd proberen en de bewoner
laten kiezen als ze allebei passen. Opnieuw na een paar heldere dagen, samen
met de gevel uit de zonnesensor van de screen.

*Waar het naartoe gaat: de voorspelling (E met D).* Met de ligging wordt het
weerbericht een voorspelling voor dit huis:

- **Zonnestroom:** de voorspelde instraling (bewolking, of direct de instraling
  op een schuin vlak) op het vlak van de panelen, maal het gemeten vermogen, en
  bijgesteld met wat het huis zelf leerde: het maximum per zonnestand, en hoe
  vaak de voorspelling er voor dit dak naast zat.
- **Warmte door de ramen:** dezelfde instraling op elke gevel, met de stand van
  de screens. Dat is invoer voor het thermisch model.
- **Samen:** het thermisch model rekent met de voorspelde buitentemperatuur, de
  zon op de gevels en wat de regeling van plan is, hoe warm elke kamer wordt.
  Daar komt het plan van `Wand-Plan` uit: "om 10:30 de screens dicht", "tussen
  12:00 en 14:00 voorkoelen op zon".
- **Eerst bewezen in de replay:** de voorspelling naast wat er werkelijk
  gebeurde, over een winter. De app laat zien hoe vaak hij ernaast zat ("Hoe
  zeker ben ik?").

*Welk weerbericht* is een besluit voor E. Home Assistant heeft er al twee
(`weather.home` van Met.no en `weather.buienradar`), met bewolking en
temperatuur per uur, maar geen instraling. Een dienst als Open-Meteo levert de
instraling op een schuin vlak voor een opgegeven helling en richting, en bewaart
oude voorspellingen, zodat de replay ook achteraf kan toetsen. Dat vraagt een
verbinding naar buiten, met alleen de afgeronde ligging.

*Wanneer:* de vragen bij de onboarding (F), de meting zodra er een paar heldere
weken zijn, de voorspelling met E en D.

*Gebouwd op 5 oktober 2026: de zoninval.* De stand van de zon en de hoek op een
vlak in `core/sun.ts` (zuiver, getoetst aan het middaguur en de equinox), de
gevels en dakvlakken als optioneel blok `geometry` in de configuratie, met per
richting waar hij vandaan komt (`bewoner`, `gemeten`, `schatting`), en
`/api/zon` met de gevel in de zon en de panelen bij een heldere lucht. De
ligging van het huis vraagt de dienst bij het verbinden aan Home Assistant
(`get_config`), rondt af op één decimaal en houdt hem alleen in het geheugen.
De assistent zegt bij "hoeveel zon vandaag?" op welke gevel de zon staat, en de
testpagina tekent de heldere lucht als stippellijn in Vandaag. Voor dit huis
staan de gevels en dakvlakken als `schatting`: de voorgevel op 97°, de
achtergevel op 277°, de dakvlakken op 97° en 277° met een helling van 47° en
elk 2.340 Wp, en een omvormer van 3.000 W. De toets volgt met de zonnesensor op
de screen: als de voorgevel op het oosten kijkt, valt de zon er rond 13:40 af.

*De toets, 5 tot 7 oktober 2026:* de zonnesensor op de screen verloor de directe
zon al rond 10:15, bij een zonnehoogte van zo'n 20°, terwijl de panelen helder
doorleverden. Volgens de bewoner hangt de sensor onder de dakgoot: zodra de zon
hoger staat, valt hij in de schaduw. De sensor zegt dus iets over zon op het
raam onder de goot, niet over de richting van de gevel. De voorgevel blijft op
97° (oost), afgeleid van het oostdak en de ochtendzon, als `schatting`. Voor de
app volgt eruit: een gevel meten uit een zonnesensor kan alleen als die vrij op
de gevel hangt, en dat vraagt de app eerst ("hangt hij onder een goot of
overstek?") voordat hij de richting eruit afleidt.

*Aangevuld 7 oktober 2026: de lijn voor een heldere lucht is geleerd.* Naast
de echte opbrengst van 26 dagen (10 september tot 6 oktober) bleek het model met
zijn vaste 0,85 zo'n 20 tot 40% te laag: op de helderste kwartieren haalden de
panelen 5 tot 25% méér dan het model zonder enig verlies, en bij een lage zon in
het westen bijna de helft meer. Het model telt het verstrooide licht bij een
lage zon te zuinig. De lijn heet nu geleerd:

- **Per afgesloten dag de zon per kwartier,** uit het beslislogboek, bewaard in
  `zon-kwartieren.json` in de logmap. Gewone wattages, zonder de ligging van het
  huis; die blijft alleen in het geheugen.
- **Per vak van de hemel** (15° richting, 5° hoogte) een factor op het model: de
  op één na beste dag, zodat één wolkenrand die de zon even versterkt niet als
  maximum telt. Pas na vijf dagen in een vak; daarbuiten het midden van de
  geleerde vakken. Afgekapt door de omvormer telt niet mee.
- **Lager dan het midden pas na vijftien dagen:** echte schaduw komt elke dag
  terug, een reeks bewolkte dagen niet. In één najaar schuift de zon sneller
  door de vakken, dus schaduw herkennen gaat langzaam. Dat is de voorzichtige
  kant: tot dan blijft de lijn op het midden.
- **Waar de lijn vandaan komt, staat in de schaduwweergave,** bij de dataset:
  "zonplafond geleerd uit 26 dagen · factor 0,99 op het model", of "nog
  geschat". De app tekent alleen de lijn: voor een bewoner voegt de herkomst
  niets toe (de bewoner, 7 oktober). Een nieuw huis begint bij de schatting.

Uitkomst voor dit huis: het midden is 0,99 in plaats van 0,85, met per vak
0,89 tot 1,47. Onder 5° hoogte blijft het model het zwakst; dat vak leert pas
wat als de zon er op heldere dagen genoeg langskomt.

---

## 94. De schaduwweergave is voor de cijfers, de proefomgeving voor de app

*Onderwerp: weergave · Status: geldig*

Besluit 76 noemde `nieuw.html` een prototype dat niet de basis van stap F is,
omdat hij zelf logica bevatte. In de praktijk werd hij iets anders. Op 5 oktober
2026 bracht hij, samen met de assistent in Assist, in een paar uur zes dingen
boven die geen test vond: zinsbouw, een doel van 20° bij een kamer van 22,3°,
een getal dat drie keer terugkwam. De bewoner zei het zo: de schaduwweergave is
voor de dataset en de cijfers; de proefomgeving is om de app nu al op kwaliteit
en gebruiksgemak te testen, zodat niet alles pas na de winter boven komt.
Gekozen op 5 oktober 2026.

*Besluit:*

- **Twee weergaven, twee taken.** `index.html` is de schaduwweergave: cijfers,
  de vergelijking met het oude systeem, de dataset. `nieuw.html` is de
  proefomgeving: de app in de ontwerptaal van besluit 71, op echte data, voor
  kwaliteit en gebruiksgemak.
- **De proefomgeving wordt de app, en blijft daarom dun.** Alles wat hij laat
  zien, komt kant-en-klaar uit de dienst: zinnen, getallen, de stand per kamer,
  de zoninval. Zoals `/api/vraag` en `/api/zon` al doen. Wat de pagina nu nog
  zelf uitrekent (de stand per kamer, de stromen, de kop) verhuist stap voor
  stap naar het bewonerscontract (76). Dan is wat getest wordt ook wat er
  straks staat, en hoeft stap F niet opnieuw te bouwen.
- **Bedienen wordt ook nu al getest.** Knoppen werken in de proefomgeving en
  zeggen wat Smart Climate zou doen, net als de assistent in fase 1 (ONTWERP
  §7): kamer, wens, tot hoe laat, en het voorstel voor later. Er gaat niets naar
  Home Assistant. Zo wordt het gebruiksgemak van bedienen getest, en ziet de
  schaduw welke opdrachten de deur uit zouden gaan.
- **In stap B gaat dan één knop om:** van "zou ik doen" naar "doe ik". Wat
  daaronder zit (de opdrachtroute, de detector van 74, opnieuw lezen en
  controleren, het piepbudget van 90) wordt in B gebouwd, maar zoveel mogelijk
  eerst in de schaduw beproefd.
- **Ook in de proefomgeving geldt besluit 88:** wat er staat, is gemeten of
  komt uit een besluit. Voorbeeldgetallen horen alleen in schetsen.

*Aangevuld 7 oktober 2026:* de stand per kamer komt uit de dienst. `/api/state`
en de besluitenstroom geven naast het onbewerkte besluit `bewoner.kamers`: per
kamer de soort, de korte stand voor de kaart ("Wacht op meer zon"), de zin van
de assistent en wat het echte apparaat doet (`residentRooms`). De pagina rekent
die niet meer zelf uit. Nog op de pagina: de kop van Thuis, de stromen in de
tekening en de tijdlijn van Waarom; die volgen.

*Later op 7 oktober: de rest van Thuis en Waarom ook.* Naast `kamers` geeft
`bewoner` nu de kop (`kop`: boven, titel, zin), de stromen in kW
(`stromen`), wat Smart Climate per apparaat zou doen (`apparaten`, en `rust`
voor de apparaten zonder iets te doen) en de woorden bij een besluit
(`besluit`: wat en waarom). `/api/vandaag` geeft bij elk besluit van vandaag
dezelfde woorden (`wat`, `waarom`). De stromen zijn zo afgerond dat ze
optellen: zon plus net is wat het huis gebruikt, en dat is de airco plus de
rest. Los afgerond zei de tekening eerder "zon 0,6, huis 0,4, 0,1 terug". Een
test eist dat dit in duizenden gegenereerde toestanden klopt. Op de pagina
staan nu geen woordenlijsten voor redenen en blokkades meer.

*Wat dit verandert aan 76:* de testpagina is niet langer alleen een prototype
dat niet verder groeit; hij is de proefomgeving die de app wordt, onder de
regel dat hij niets zelf uitrekent. Het bewonerscontract en de contracttests
blijven zoals 76 ze vastlegde.

*Gebouwd op 5 oktober 2026: het huis als navigatie.* `/api/huis` bouwt uit de
registers van Home Assistant de etages, de ruimtes met hun zone en de apparaten
erin: klimaat uit de configuratie, zonwering (één per apparaat), lampen zonder
groepen, elk met de stand in woorden. Daarvoor mag de client ook het
etageregister lezen (`config/floor_registry/list`); de leeslijst van besluit 15
blijft een lijst van leesopdrachten. Kent Home Assistant geen etages, dan is het
één etage "Huis". De proefomgeving zoomt in van huis naar etage naar ruimte
(`#huis`), de kamers op Thuis zijn aan te tikken, en elk apparaat opent een blad
met knoppen die zeggen wat er zou gebeuren: klimaat via de assistent, screens en
licht met een vaste zin. De paginatest loopt die weg door.

---

## 95. Etage, kamer en zone: een vaste opbouw in de app, herkend uit Home Assistant

*Onderwerp: configuratie en onboarding · Status: aangevuld door 112*

Op 5 oktober 2026 las de dienst voor het eerst het huis uit Home Assistant
(`/api/huis`). Het klopte maar half. De Nest hing in een gebied "Beneden" zonder
etage, de airco in "Woonkamer" op de begane grond, dus één kamer stond er twee
keer. Het merendeel van de lampen en beide screens hingen in geen enkel gebied.
Gebieden komen in Home Assistant uit allerlei koppelingen, zoals Hue, en zijn
daardoor vaak versnipperd. De bewoner trok de conclusie: een vaste opbouw in de
app, die Home Assistant als voorstel gebruikt maar er niet van afhangt.

*Besluit:*

- **Een vaste set etages:** begane grond en eerste verdieping, en als het huis
  ze heeft een tweede verdieping en "Buiten" (tuin, oprit, een zonnescherm aan
  de achterkant). Elke etage is te hernoemen, bijvoorbeeld "Beneden" of
  "Zolder". Meer soorten zijn niet nodig, en een vaste set maakt de tekening van
  het huis eenvoudig (de doorsnede: etages boven elkaar).
- **De opbouw is etage, kamer, zone,** met deze betekenis:
  - een **kamer** is wat de bewoner ziet en wat Smart Climate regelt: een naam,
    een temperatuur, apparaten;
  - een **zone** is een deel van een kamer, als die er een heeft: de keuken en
    de zithoek in één woonkamer, elk met hun eigen sensoren en apparaten op hun
    plek. Hangen er twee meters in één kamer, dan kiest de bewoner welke zone
    telt (aanvulling op 81);
  - twee ruimtes die één apparaat delen, zoals een keuken en een woonkamer met
    één airco, worden één kamer met twee zones.
  - **de regel voor de bewoner: een deur ertussen maakt een eigen kamer, open
    maakt een zone** (aangevuld 5 oktober 2026). Achter een deur mengt de lucht
    niet vanzelf: een airco in de woonkamer koelt de hal nauwelijks. Open, zoals
    keuken en zithoek, is dezelfde lucht op een andere plek. In dit huis is de
    hal met de trap daarom een eigen kamer op de begane grond, zonder regeling
    (70), en de woonkamer één kamer met de zones keuken en woonzone. Dit is ook
    de uitleg in de onboarding, zodat niemand hoeft te weten wat een zone is;
  - **regelen gebeurt per kamer.** Heeft een open ruimte twee eigen apparaten,
    elk met een eigen meter in hun eigen zone, dan kan de bewoner later kiezen
    voor "regel per zone". In dit huis is dat niet nodig: de woonkamer regelt
    als één kamer, met de meter die de bewoner kiest (81).

  Dit vervangt de betekenis van "zone" in besluit 72, waar een zone één of meer
  kamers was. In de code heet wat de regeling stuurt nog `zone` (het
  regelgebied); dat blijft intern, en de bewoner ziet het woord alleen in de
  betekenis hierboven.
- **Herkennen, voorstellen, en dan van de app.** Bij de installatie stelt de app
  de opbouw voor uit Home Assistant: etages en gebieden waar ze er zijn, en
  anders uit namen (een gebied "Zolder", een lampgroep `bg_alles`). De bewoner
  bevestigt of past aan. Daarna is de opbouw van de app en verandert er niets
  stil (72).
- **Wat nergens hoort, is een taak, geen gat.** Apparaten zonder gebied in Home
  Assistant komen bij "nog in te delen", met een voorstel waar het waarschijnlijk
  hoort ("Woonkamer 2" in de woonkamer). De bewoner deelt ze in met een tik.
- **Apparaten zijn te verplaatsen en te hernoemen,** net als kamers, zones en
  etages, in het scherm Kamers en vanuit het huis (ONTWERP §4).
- **De naam in de app is de naam overal:** in de app, op de wand, in de
  assistent, en straks in de zinnen van Assist, die de integratie uit die namen
  opbouwt (91). De naam uit Home Assistant is alleen het voorstel bij de
  installatie.

*Wat het vraagt:* in het schema `floors`, `rooms` en per apparaat een eigen naam
en plek; de kern blijft alleen regelgebieden kennen. En schrijven vanuit de
app: in het product onder de inlog (77, 80), voor de proef in dit huis met een
smalle deur zoals bij het gevoel (84), die een eigen besluit vraagt.

*Wanneer:* de opbouw en het bewerken met stap C (het model met kamers, 72). Tot
dan toont de proefomgeving het huis zoals Home Assistant het kent, en noemt hij
wat in geen gebied staat.

---

## 96. Stap C loopt naast de schaduw en B; indelen kan al in de proefomgeving

*Onderwerp: visie en principes · Status: geldig*

Stap C (het model met etages, kamers en zones, 72 en 95) stond na B, en B wacht
op een complete winter (64). Maar de opbouw van het huis hangt niet af van echt
schakelen, en de proefomgeving (94) laat juist nu zien wat er aan de opbouw uit
Home Assistant ontbreekt. Gekozen door de bewoner op 5 oktober 2026.

*Besluit:*

- **C loopt parallel** aan de schaduw (nu) en aan B (echt schakelen). Wat C
  oplevert, wordt in de proefomgeving getest zodra het er is, net als de
  assistent en het huis.
- **Indelen kan al in de proefomgeving,** via een derde smalle deur, met
  dezelfde voorzorgen als het gevoel (84):
  - naar een eigen bestand naast de dataset (`indeling.json`), nooit naar Home
    Assistant en nooit over de configuratie van het huis heen;
  - alleen wat bij de indeling hoort: de namen van de etages, de kamers met hun
    etage en zones, en per apparaat een eigen naam en een plek (kamer, zone);
  - streng gecontroleerd: alleen de vaste etages (95), alleen apparaten die
    Home Assistant kent, en een grens op het tempo en de grootte;
  - de route bestaat alleen als `main.ts` hem meegeeft, en dat doet hij alleen
    als er gelogd wordt. Elke andere route en methode blijft achter de muur;
    tests bewijzen beide.
- **Het huis gebruikt de indeling waar die er is,** en vult de rest aan uit Home
  Assistant als voorstel. Zo wordt de indeling stap voor stap van de app (95).
- **Het risico, bewust genomen:** iedereen op het thuisnetwerk of in het tailnet
  kan de indeling veranderen. Het ergste dat dat oplevert, is een verkeerde naam
  of plek; de regeling leest de indeling niet, en het bestand staat in de
  dagelijkse back-up. In het product gaat deze deur achter de inlog (77, 80).
- **Wat C verder vraagt** (de inlog, voorbeeldhuizen, en de indeling als deel
  van de configuratie zodat de regeling er ook mee werkt), volgt in deze stap,
  in deze volgorde: eerst de indeling in de proef, dan de inlog, dan het schema.

*Gebouwd op 5 oktober 2026: de indeling in de proef.* `GET`/`POST
/api/indeling` met `indeling.json` in de logmap (en in de export). Het huis gaat
altijd uit van een indeling: de eigen, of anders een voorstel uit Home Assistant
(`proposeLayout`), zodat er één weg door de code is en het voorstel precies is
wat de eerste wijziging vastlegt. Een apparaat zonder eigen plek staat in de
kamer die uit zijn gebied kwam; zonder gebied, of als die kamer weg is, bij "nog
in te delen". In de proefomgeving: "Indeling bewerken" op elk niveau, etages en
kamers hernoemen, kamers toevoegen, verhuizen en weghalen, zones aanmaken, het
regelgebied kiezen, en apparaten hernoemen en verplaatsen. Tijdens het bewerken
ververst het huis niet, zodat een veld niet leeg raakt. De paginatest loopt het
door: een etage hernoemen, een lamp indelen, een kamer toevoegen.

*Aangevuld 5 oktober 2026: lampen in groepen, en wat Home Assistant niet meer
kent.* De bewoner zette in Home Assistant de losse lampen uit die al in een groep
zaten (een Hue-zone of -kamer, of een groep van Home Assistant). Daarna gaf elk
bewaren "onbekend apparaat": de vastgelegde indeling noemde die lampen nog, en de
deur weigerde de hele indeling. Ook verdwenen de groepen uit het huis, want alleen
een groep met *verborgen* peren telde als één lamp. Nu:

- **Een groep waarvan de lampen verborgen of uitgezet zijn, is zelf de lamp** (een
  armatuur). Per peer telt de kleinste groep waar hij in zit, zodat een Hue-zone
  voor de Hue-kamer gaat en "BG alles" of "Alles" nooit als lamp telt. Een
  uitgezette groep van Home Assistant is geen peer. Een uitgezette lamp heeft geen
  toestand; noemt een Hue-groep zijn lampen alleen bij naam, dan komt die naam uit
  de registers (entiteit of apparaat).
- **"Alleen apparaten die Home Assistant kent" betekent: wat hij niet meer kent,
  valt weg,** in plaats van het bewaren te blokkeren. Een oude indeling mag een
  nieuwe nooit tegenhouden. De kamer en zone van een uitgezette lamp gaan naar de
  groep die hem nu toont, als die nog geen eigen plek had; de eigen naam van de
  lamp niet, want die hoorde bij de losse lamp. Het huis doet hetzelfde bij het
  tekenen, zodat de groep meteen staat waar zijn lampen stonden.
- **Bewust geaccepteerd:** zit een uitgezette lamp alleen in een Hue-kamer waarin
  ook zichtbare lampen staan, dan staat die Hue-kamer als lamp naast die lampen.
  De bewoner lost dat op met een eigen Hue-zone voor de uitgezette lampen.

*Aangevuld 7 oktober 2026: ook de app (F) loopt al mee.* De proefomgeving wordt
de app (94), en wat C oplevert, groeit daar al in: het huis als navigatie, het
indelen, de lampen, de assistent die uitlegt. F begint dus niet pas na D, maar
loopt nu mee en wordt na B afgemaakt. De reden van de bewoner: B wordt na de
winter bewezen, dus werk aan de app is nu geen verloren tijd, en wat de winter
aan gebruik oplevert, maakt de app beter.

## 97. Lampen aan en uit vanuit de app; "alles"-groepen zijn geen lamp

*Onderwerp: veiligheid · Status: aangevuld door 100*

Op 5 oktober 2026 werkte de indeling weer (96), maar twee dingen bleven. De
groepen "Etage 2 alles" en "Achtertuin alles" stonden als lamp in het huis: een
uitgezette lamp zat alleen nog in zo'n groep, en de kleinste groep werd dan de
armatuur. En de knoppen bij een lamp zeiden alleen "in deze proef nog niet",
terwijl de bewoner per etage en voor het hele huis alles in één keer uit wil
kunnen zetten. Besluit 92 stond licht bedienen al toe; alleen het moment lag
bij de schermen (F). De bewoner koos ervoor om het nu te doen, alleen voor
licht.

*Besluit:*

- **De app zet lampen aan en uit,** rechtstreeks via Home Assistant. Smart
  Climate regelt het licht nog steeds niet (92): dit is een knop van de bewoner,
  geen besluit van de arbiter. Per lamp aan, uit, gedimd en fel; per kamer, per
  etage en voor het hele huis "alle lampen uit". Een hele etage of het huis gaat
  nooit in één keer *aan*: dat is zelden de bedoeling, en 's nachts een
  vervelende vergissing.
- **De schrijfgrens van 15 blijft structureel, met één smalle uitzondering.**
  `HaClient` krijgt naast `allowWrites` een eigen `allowLights`. Daarmee gaat
  precies `light.turn_on` en `light.turn_off` door, en alleen met
  `light.`-entiteiten als doel: geen gebied, apparaat of label, want daar kan van
  alles onder hangen. Klimaat, screens en elke andere dienst blijven werpen;
  `allowWrites` blijft uit. Een test bewijst beide.
- **Alleen wat het huis toont.** De dienst bepaalt welke lampen een doel raakt
  (`lampsFor`): de lampen in die kamer, op die etage of in het huis, volgens de
  indeling. Wat de bewoner verborg of wat in geen kamer staat, raakt hij nooit.
  De pagina zegt alleen het doel, en rekent niets uit (76).
- **De vierde smalle deur in de muur** (na 42, 84 en 96): `POST /api/licht`,
  alleen als `main.ts` hem meegeeft, met een grens op het tempo. Achter Ingress
  staat hij standaard aan (de add-on-optie `licht_bedienen`), want daar staat de
  inlog van Home Assistant voor. Elders alleen met `HEMS_LIGHTS=1`, met een
  waarschuwing bij het starten.
- **Het risico, bewust genomen:** op de NAS heeft de weergave geen inlog, dus
  iedereen op het thuisnetwerk of in het tailnet kan dan de lampen schakelen. Het
  ergste is een lamp die aan of uit gaat; geen klimaat, geen screens. In het
  product gaat deze deur achter de inlog (77, 80).
- **Een "alles"-groep is een overzicht, geen lamp.** Een groep waarvan de naam
  "alles" zegt, of die zelf groepen bevat, wordt nooit een armatuur (96). Alles
  uit op een etage of in het huis doet de app zelf, met de lampen uit de
  indeling; zo volgt het de indeling ook als de groepen in Home Assistant
  achterlopen. Een uitgezette lamp die alleen in zo'n groep zit, kan het huis
  niet tonen. *Aangevuld 5 oktober 2026:* de pagina zei dat eerst in een
  melding, maar de bewoner had zijn lampen al zoals hij ze wilde en kon er niets
  mee; de melding is weg (de dienst noemt ze nog in `onvindbaar`). "Alles uit"
  staat nu ook per etage op het huis, en op elke kamer, etage en het huis
  altijd, ook als er niets brandt.
- **Verbergen.** In de bewerkstand kan elk apparaat verborgen worden: het
  staat dan in geen kamer, telt nergens mee en wordt nooit geschakeld. Het staat
  in de indeling (`verborgen`) en is in de bewerkstand terug te halen.
  *Aangevuld 5 oktober 2026:* "Niet tonen" bleek verwarrend: het haalde een lamp
  ongemerkt uit zijn kamer. Een apparaat in een kamer vraagt nu eerst
  bevestiging, met wat verbergen doet en hoe het terugkomt. Terughalen kan op
  een plek naar keuze, ook vanuit de kamer zelf ("Toevoegen aan deze kamer").
  Bij het indelen is een plek nu een kamer of meteen een zone erin.

*Aangevuld 7 oktober 2026: alleen de eigen pagina door de deuren.* De
QA-ronde vond dat alle vier de deuren een verzoek aannamen van elke website.
Een site die iemand in huis opent, kon een POST als gewone tekst sturen (dan
vraagt de browser niets vooraf) en zo de lampen schakelen, de indeling
overschrijven of gevoel in de dataset zetten. Dat de NAS geen inlog heeft, is
bewust voor wie er zelf bij kan, maar zo kon ook een vreemde site erbij, via de
browser van iemand in huis. Nu, voor elke deur op één plek achter de 405-muur:

- **Alleen JSON.** Een vreemde site kan dat niet sturen zonder eerst toestemming
  te vragen, en die vraag beantwoordt de dienst niet. Anders 415.
- **Een Origin moet de dienst zelf zijn**, of de host waarvoor Ingress het
  doorgaf (`x-forwarded-host`). Anders 403. Zonder Origin (een script, curl) mag
  het: dat is geen browser van een ander.

Tests bewijzen beide, en falen als de controle uit staat. Wat open blijft is
DNS-rebinding: een site die zijn eigen naam naar het adres van de NAS laat
wijzen, is voor de browser "dezelfde" herkomst. Daartegen helpt een lijst met
toegestane hostnamen; die hoort bij de inlog van stap C.

---

## 98. Uitstelbare apparaten: de droger draait op zon, via de arbiter

*Onderwerp: kern en regeling · Status: aangevuld door 101*

De bewoner wil dat slimme grootverbruikers (wasmachine, droger, vaatwasser) op
zon draaien zodra ze klaarstaan om op afstand gestart te worden. In dit huis is
er één: een Bosch-warmtepompdroger (WTX87M) via Home Connect. Het oude systeem
doet dat al met een automatisering: start bij meer dan 600 W overschot gedurende
een minuut en een verwachting van meer dan 600 W in het komende uur
(`sensor.power_production_next_hour`, Forecast.Solar), anders uiterlijk om 15:00,
alleen als "start op afstand" aanstaat, en beveiligd tegen twee keer starten.
Gekozen op 7 oktober 2026.

*Besluit:* Smart Climate neemt dat over als een eigen soort apparaat in de
arbiter, eerst in de schaduw.

- **Een uitstelbaar apparaat** draait één programma en stopt dan; het is niet
  halverwege te pauzeren. In de configuratie: de startknop, de sensor "start op
  afstand toegestaan", de status en de resterende tijd, en een geschat vermogen.
- **Eén budget.** De droger en de airco's delen het vermogensbudget en het
  stroombudget (78), met hooguit één start per beslissing (68). Zo starten ze
  niet samen op hetzelfde overschot, zoals de losse automatisering nu kan.
- **Na de start houdt hij zijn deel vast** tot het programma klaar is: hij
  kan niet terug, dus het budget rekent hem als draaiend. Hoe lang en hoeveel,
  leert de dienst uit de programmaduur die Home Connect meldt en uit wat de
  meter ziet.
- **Een eindtijd van de bewoner** in plaats van vast 15:00: "klaar voor 18:00",
  per keer, vanuit de app of de assistent. Komt er niet genoeg zon, dan start hij
  op tijd om die eindtijd te halen, ook op netstroom.
- **De machine houdt de veiligheid.** Smart Climate start alleen als de machine
  "start op afstand toegestaan" meldt: de bewoner koos een programma, sloot de
  deur en zette op afstand starten aan. Gaat de deur open of de machine uit, dan
  vervalt de aanvraag, zoals de automatisering nu ook doet.
- **Een prognose** helpt kiezen tussen nu en straks; Home Assistant heeft er al
  een (Forecast.Solar, `sensor.power_production_next_hour`). Dat sluit aan op E.
- **Schrijven is een nieuwe deur,** net als licht (97): alleen de startknop van
  een apparaat dat in de configuratie als uitstelbaar staat, en alleen als
  "start op afstand" aanstaat. Een eigen besluit en een test die bewijst dat de
  rest blijft werpen, vóór het aangaat.
- **Eerst in de schaduw:** de dienst zegt wanneer hij zou starten, naast wanneer
  de oude automatisering startte, en de proefomgeving toont het als "dit zou ik
  nu doen" (94). Zo is te zien of Smart Climate een beter moment kiest voordat
  hij iets indrukt.

*Voor dit huis:* de droger komt via twee koppelingen binnen. De bron wordt
Home Connect Alt (via HACS): die heeft een echte startknop (`start_pause`), die
de oude automatisering al gebruikt, en levert de geschatte totale duur, de
resterende tijd en de bedrijfsstatus apart. De officiële koppeling heeft
mooiere namen, maar start alleen door een programma te kiezen
(`select.droger_actieve_programma`), en dat is meer dan op de knop drukken. De
lange namen doen er niet toe: de app gebruikt zijn eigen naam (95). Valt Alt
ooit weg, dan is de officiële koppeling de terugval; het uitstelbare apparaat
kent daarom twee manieren van starten, een knop of een programma kiezen. Sinds
7 oktober schrijven de status, "start op afstand", de deur, het programma, de
duur, de resterende tijd, de voortgang en het startteken van de oude
automatisering (`input_boolean.droger_auto_gestart`) mee in `recordOnly`. Zo
laat de dataset zien wanneer de droger klaarstond en wanneer het oude systeem
hem startte. De oude automatisering blijft draaien tot stap B.

*Wanneer:* de schaduwversie kan nu, naast het werk aan de kern. Echt starten
hoort bij B, met de schrijfdeur.

*Aangevuld 7 oktober 2026: gebouwd in de schaduw.* De configuratie kent
`deferrables`: per apparaat "start op afstand", de bedrijfsstatus, een geschat
vermogen (600 W, de drempel van de oude automatisering) en de uiterlijke
starttijd (15:00). Die twee sensoren gingen daarmee van `recordOnly` naar echte
invoer. Elke beslissing zegt per apparaat wat het nu zou doen (`deferrables` in
de uitleg, `uitstel` in het logboek):

- **zou starten** als het overschot na de airco's het draagt, gerekend zoals de
  arbiter een start rekent, of na de uiterlijke starttijd ook zonder zon;
- **wacht** als er te weinig zon is, als er deze ronde al een airco startte of
  de stabilisatie loopt (68), als de hoofdzekering het niet draagt (78, ook na
  15:00), in de failsafe, of in handmatig;
- **niet klaar** zonder "start op afstand", of als het programma klaar is;
  **draait** als het programma loopt.

De kern geeft geen opdracht voor de droger; een test en de invarianten bewaken
dat, net als dat hij nooit zou starten zonder "start op afstand". Thuis toont
het bij "Wat ik nu zou doen": "zou nu starten: er is genoeg zon over", of "wacht
op zon, uiterlijk tot 15:00". Nog na te gaan: welke waarden Home Connect Alt
voor de bedrijfsstatus geeft. De herkenning is ruim ("Run", "Finished", ook in
de lange vorm), en de dataset legt de echte waarden vast zodra de droger draait.
Nog niet: de prognose voor het komende uur (E), en een eindtijd die de bewoner
per keer kiest.

---

## 99. Bedienen vraagt een inlog, met je Home Assistant-account; kijken blijft open

*Onderwerp: veiligheid · Status: geldig*

Stap C begint met de inlog. Er waren vier schrijfdeuren (42, 84, 96, 97) en er
komen er meer (100, 101). Op de NAS kon tot nu toe iedereen op het thuisnetwerk
of in het tailnet ze gebruiken, en voor een tweede woning kan dat niet. Gekozen
door de bewoner op 7 oktober 2026, uit drie opties: een koppelcode per
apparaat, één wachtwoord voor het huis, of het account van Home Assistant.

*Besluit:*

- **Inloggen gaat via Home Assistant.** De app stuurt je naar het inlogscherm
  van je eigen Home Assistant; die stuurt je terug met een code, en de dienst
  vraagt Home Assistant wie je bent. Het token van Home Assistant gooit hij
  daarna weg: de dienst bewaart geen wachtwoord en geen token van de bewoner,
  alleen een eigen sessie.
- **De rol volgt uit Home Assistant** (80): een beheerder daar is beheerder
  hier; ieder ander is bewoner.
- **Alleen bedienen vraagt een inlog.** Kijken blijft open op het thuisnetwerk
  en in het tailnet, zoals nu. Lampen, scènes, gevoel en "klaar voor" vragen een
  bewoner; de indeling en de onboarding een beheerder.
- **Een sessie blijft lang geldig,** zodat de tablet aan de muur één keer
  inlogt. Een cookie dat alleen de eigen pagina meekrijgt (`HttpOnly`,
  `SameSite=Strict`); in het bestand staat alleen een vingerafdruk, niet de
  sessie zelf. Uitloggen kan altijd.
- **Alleen bekende hostnamen.** De dienst antwoordt alleen op een IP-adres,
  `localhost`, een naam zonder punt, en namen op `.local`, `.lan`,
  `.home.arpa` of `.ts.net`, plus wat de beheerder erbij zet. Dat sluit
  DNS-rebinding uit, het punt dat na 97 open bleef.
- **Achter Ingress** (de add-on) heeft Home Assistant de bezoeker al
  vastgesteld; daar is geen tweede inlog.

*Wanneer:* nu, als eerste stap van C.

*Gebouwd op 7 oktober 2026.* `web/auth.ts` en de routes `/auth/login`,
`/auth/callback`, `/auth/logout` en `/api/sessie`. De toegang is verplicht bij
het starten van de webserver (`sessions`, `ingress` of `open`), zodat een
nieuwe opstelling er niet per ongeluk zonder komt. De paginatest draait met de
echte inlog en een sessie in de browser; webtests lopen de hele inlog door
(naar Home Assistant en terug, een terugweg naar een andere site, uitloggen,
een onbekende hostnaam), en een nep-Home Assistant bewijst dat het token na het
inloggen wordt weggegooid. Op de NAS: `HEMS_HA_LOGIN_URL` als Home Assistant
onderweg onder een andere naam bereikbaar is, `HEMS_HOSTS` voor een eigen
hostnaam (`deploy/README-NAS.md`).

---

## 100. Licht in kleur en wit, en de scènes van Hue (aanvulling op 97)

*Onderwerp: veiligheid · Status: geldig*

De bewoner wil een lamp ook in kleur of in een tint wit zetten, en de scènes
uit Hue kiezen (schetsen `Lamp` en `Lamp-wit`). Gekozen op 7 oktober 2026.

*Besluit:*

- **Kleur en wit gaan door de deur van 97,** `light.turn_on`, met twee vaste
  velden erbij: `color_temp_kelvin` (binnen wat de lamp kan) en `hs_color`
  (tint 0–360, verzadiging 0–100). Geen andere velden.
- **Scènes krijgen een eigen, even smalle deur:** alleen `scene.turn_on`, alleen
  voor een `scene.`-entiteit die bij een ruimte in de indeling hoort (via de
  Hue-kamer of -zone waar hij bij hoort). Een scène van een ruimte die er niet
  is, `hue.activate_scene` en elke andere dienst blijven werpen; een test
  bewijst het.
- **Wat een lamp kan, zegt Home Assistant** (`supported_color_modes`, het bereik
  in kelvin). Een lamp zonder kleur krijgt geen tab Kleur.
- **Welke scène actief is,** zegt Hue niet. "Gekozen" is de laatst aangezette
  in die ruimte.
- Zoals bij 97: dit is een knop van de bewoner, geen besluit van Smart Climate,
  en hij vraagt een inlog (99).

*Gebouwd op 7 oktober 2026.* De client laat met `allowScenes` alleen
`scene.turn_on` op één `scene.`-entiteit zonder velden door, en bij het licht
alleen de velden helderheid, kelvin en kleur (ook geen `flash` of `effect`).
Het huis zegt per lamp wat hij kan (`licht`: het bereik in kelvin, of hij kleur
kan, en de stand van nu) en per ruimte de scènes: een Hue-scène via de naam van
zijn Hue-kamer (de groep van een lamp, een Hue-groep die zelf als armatuur in de
ruimte staat, of de naam van de ruimte), een scène uit Home Assistant via de
meeste van zijn lampen. `POST /api/scene` zet alleen een scène die zo bij een
ruimte staat; de rest krijgt 404. In de app staan wit en kleur als tabs in het
blad van de lamp, met de scènes van de ruimte eronder; de paginatest kiest
blauw, daglicht en een scène, en kijkt wat er naar Home Assistant zou gaan.
Scènes staan aan met dezelfde schakelaar als het licht (`HEMS_LIGHTS=1` of
Ingress).

*Aangevuld 7 oktober 2026, na de eerste dag op de NAS:* er stond nog geen
enkele scène, omdat de dienst de stand van `scene.`-entiteiten niet bijhield.
Nu wel, en een scène die niet via zijn Hue-kamer bij een ruimte past, hangt
aan het gebied van het Hue-apparaat waar hij bij hoort (192 scènes in dit
huis). Kleur kiest de bewoner nu op een kleurenwiel: de hoek is de tint, de
afstand tot het midden de verzadiging; bij loslaten gaat de kleur naar de lamp.
De vaste kleuren blijven eronder als snelkeuze.

*Aangevuld 7 oktober 2026, 's avonds:* een ruimte als de achtertuin heeft in
Hue meerdere kamers en zones (achtertuin, tuinhuis, border), elk met zijn eigen
"Energie" en "Lezen": 58 scènes, veel dubbel. Een lamp toont nu alleen de
scènes van zijn eigen Hue-groep, de laatst gebruikte eerst, zes per groep met
"Alle scènes" erachter; actief is per groep. De plaatjes uit de Hue-app geeft
Home Assistant niet door. In plaats daarvan krijgt een scène een bolletje in
zijn eigen kleuren: zes tellen na het aanzetten kijkt de dienst naar de lampen
van zijn groep en onthoudt hun kleur (`scene-kleuren.json`, alleen lezen). Tot
dan hebben de standaardscènes van Hue vaste kleuren bij hun naam. Wie de plaatjes
van de Hue-app zelf heeft, zet ze in `logs/scene-plaatjes/`; de app toont ze op
de naam van de scène, met een tabel van de Nederlandse naar de Engelse namen
van de bekende verzameling. Smart Climate levert ze niet mee: ze zijn van
Philips Hue (`deploy/README-NAS.md`).

*Aanvulling 8 oktober 2026.* De scènes staan niet meer in het blad van de kamer,
maar pas bij een lamp: alleen die van zijn eigen Hue-groep, uit het hele huis.
Zit een lamp in meer groepen (het tuinhuis en de hele achtertuin), dan staat
elke naam er één keer, die van de kleinste groep. Een lamp zonder kleur krijgt
alleen de witte scènes: de witte standaardscènes, en een eigen scène waarvan de
lampen wit lieten zien. Een scène uit de galerij van Hue telt als kleur.

---

## 101. "Klaar voor" bij de droger is per keer te kiezen

*Onderwerp: kern en regeling · Status: geldig*

Besluit 98 wilde een eindtijd van de bewoner in plaats van vast 15:00. Gekozen
op 7 oktober 2026: per keer, in de app (schets `Apparaten`), niet als vaste
instelling.

*Besluit:*

- **Een vijfde smalle deur** bewaart alleen de eindtijd: per uitstelbaar
  apparaat een tijd van vandaag of morgen, in een eigen bestand naast de dataset
  (`uitstel.json`). Nooit naar Home Assistant.
- **De kern rekent ermee:** de uiterlijke start is de eindtijd min de duur van
  het programma (die Home Connect meldt); zonder eindtijd geldt `latestStart`
  uit de configuratie. Is het programma klaar of gaat de deur open, dan vervalt
  de eindtijd.
- Vraagt een inlog als bewoner (99).

*Gebouwd op 7 oktober 2026.* `POST /api/uitstel` met `{ id, klaarVoor: "18:00" }`
(of `null`) bewaart de eindtijd in `uitstel.json`, alleen als het apparaat
klaarstaat; de tijd is de eerstvolgende keer dat het zo laat is, vandaag of
morgen, in de tijdzone van het huis. De dienst beslist daarna meteen opnieuw.
De duur komt uit `programDuration` in de configuratie (Home Connect meldt
"2:48"); is die onbekend, dan rekent de kern met drie uur. De hoofdzekering
gaat ook dan voor (78). De app heeft een scherm Apparaten (vanaf Thuis, "Wat ik
nu zou doen"): wat de droger doet, hoe lang het programma duurt, en "klaar
voor" met de tijden die nog te halen zijn, of een eigen tijd. "Nu starten" uit
de schets komt pas met B.

*De droger draaide op 7 oktober voor het eerst met de dataset erbij*, en dat
liet twee dingen zien die de kern van 98 nog niet wist:

- **Hij zegt het in het Nederlands:** "Klaar" bij aanzetten, "Loopt" tijdens
  het programma, een tel "Afgerond" en dan weer "Klaar". "Loopt" kende de kern
  niet, dus bleef hij "zou starten" zeggen terwijl de droger draaide. "Klaar"
  betekent gereed, niet afgelopen.
- **"Start op afstand" blijft na het programma aanstaan.** Daardoor bleef de
  kern de hele middag "zou starten" zeggen: onder B had hij de lege droger
  opnieuw aangezet. De oude automatisering voorkomt dat met
  `input_boolean.droger_auto_gestart`. Nu: wisselde de status ná het
  klaarzetten (met een minuut speling) weer naar "Klaar", dan heeft er sindsdien
  een programma gedraaid, en is het apparaat "klaar, het programma is
  afgelopen" tot de bewoner opnieuw klaarzet. Dat leest de kern uit wanneer
  beide meetpunten in Home Assistant wisselden, zonder eigen geheugen; een
  haperende koppeling valt zo aan de veilige kant (niet starten). Met dezelfde
  data van die dag zegt de kern nu: 15:20 zou starten (na 15:00, zoals de oude
  automatisering), 15:51 draait, 15:55 klaar, en daarna niets meer.

---

## 102. Opbrengst: meters en prijzen in de app, de cijfers uit Home Assistant

*Onderwerp: weergave · Status: geldig*

De bewoner wil terugkijken: per dag, week, maand of jaar wat het huis gebruikte,
waar het vandaan kwam, wat het kostte, per apparaat, en vergelijken met eerder
(schetsen `Opbrengst-terug` en `Wand-Opbrengst`). Gekozen op 7 oktober 2026.

*Besluit:*

- **De app bewaart de meters en de prijzen** (`energie.json` naast de dataset),
  te beheren via Instellingen bij Opbrengst. Wie Home Assistant al heeft
  ingericht, neemt het Energie-dashboard in één keer over; wie nieuw is, kiest
  de meters uit een lijst en vult de prijzen in. Daarna is de app de bron, ook
  als het dashboard later verandert. Bewaren vraagt een beheerder (99).
- **De cijfers komen uit de statistiek van Home Assistant**
  (`recorder/statistics_during_period`), in kWh en m³, dus ook van vóór Smart
  Climate. Alleen lezen: de client kent drie nieuwe leesopdrachten
  (`energy/get_prefs`, `recorder/list_statistic_ids`,
  `recorder/statistics_during_period`), en alleen de laatste twee krijgen
  velden mee.
- **Zelf gebruikt** is opgewekt min teruggeleverd, per uur; verbruik is van het
  net plus zelf gebruikt. **Per apparaat** telt het aandeel eigen zon van elk
  uur: een schatting, maar dezelfde regel voor elk apparaat. Wat de apparaten
  met een eigen meter niet verklaren, is "rest van het huis".
- **Kosten** met de prijzen uit de app; teruglevering tegen de stroomprijs
  zolang er gesaldeerd wordt, tenzij er een eigen vergoeding staat. Vanaf 2027
  vraagt dat een vergoeding, en met E de prijs per uur.
- **Vergelijken:** twaalf periodes tot en met deze, met dezelfde een jaar
  eerder ernaast; bij een jaar de jaren zelf.

*Gebouwd op 7 oktober 2026.* De dienst: `GET /api/energie` (wat er staat, het
voorstel uit Home Assistant en de meters om uit te kiezen), `POST /api/energie`
en `GET /api/opbrengst?soort=maand&datum=2026-09-01`, met de verschillen tegen
de periode ervoor en een jaar eerder erbij. De app: Opbrengst met de drie
getallen, de zonnepanelen, de sankey (stroom, of stroom en gas in kWh), per
apparaat, per uur, dag of maand, vergelijken en kosten, met "Wat Smart Climate
had gescheeld" onderaan; en een scherm Meters en prijzen achter Instellingen,
met "Overnemen" uit Home Assistant en zelf kiezen. Zonder meters zegt
Opbrengst eerst waar je ze instelt. De oude cijfers van het meekijken (−% voor
de airco's) staan nu in die onderste kaart.

*Wat het dashboard van dit huis liet zien (7 oktober):* Home Assistant gebruikt
de nieuwe opbouw, met een netbron per tarief (afname en teruglevering samen)
en de prijs van teruglevering in velden met `_export`; het overnemen leest
beide opbouwen. En bij de kosten staat de meter zelf als kostensensor
(`stat_cost` is de kWh-meter), waardoor Home Assistant elke kWh en m³ als een
euro telt. Dat neemt Smart Climate niet over: Meters en prijzen zegt het, en
vraagt de prijzen. `GET /api/energie` geeft het dashboard ook letterlijk terug
(`dashboard`), om zoiets na te gaan.

---

## 103. De zon en je aansluiting: de app vraagt, de regeling vult aan waar de configuratie zwijgt

*Onderwerp: configuratie en onboarding · Status: aangevuld door 117*

Een paar dingen haalt de app niet uit Home Assistant: waar de panelen liggen
(93), hoe zwaar de hoofdzekering is (78), welk stroomcontract je hebt, en of
een apparaat dat op afstand kan starten op zon mag beginnen (98). De schets
`Onboarding-Zon` vraagt ze op één scherm. De onboarding van besluit 41 schrijft
alleen bij een lege installatie, dus voor een huis dat al draait deed hij
hiermee niets. Gekozen door de bewoner op 7 oktober 2026.

*Besluit:*

- **De antwoorden staan in de app** (`aansluiting.json` naast de dataset, en in
  de export), te beheren via Bediening › Je huis › Zon en aansluiting.
  Bewaren vraagt een beheerder (99).
- **De regeling leest mee waar de configuratie zwijgt.** Zonder `grid` worden
  de zekering en de gevonden stroommeters het stroombudget (78); een apparaat
  op zon dat de configuratie niet noemt, wordt uitstelbaar, met "uiterlijk om
  15:00 beginnen" (98). Wat de configuratie wel noemt, gaat altijd voor, en de
  app zegt dat erbij ("uit je configuratie").
- **Bij het starten, door het eigen schema.** De dienst vult de configuratie
  aan voordat de regeling begint, en alleen als het resultaat door
  `parseSiteConfig` komt; anders draait hij zoals het bestand zegt, en zegt hij
  waarom. Een nieuw antwoord gaat in bij de volgende start, en de app zegt dat
  ook. Elk besluit blijft zo na te gaan: de vingerafdruk van de configuratie
  (66) is die van de aangevulde.
- **De pagina stuurt alleen antwoorden.** Welke stroommeters en apparaten erbij
  horen, zoekt de dienst zelf in Home Assistant, zoals bij de onboarding (42);
  de pagina krijgt en noemt nooit een entiteit (45). Een fase telt alleen met
  één duidelijke meter, liefst die van het net: een verkeerde meter kost meer
  dan geen meter (41). Kies je drie fasen terwijl de meter er één geeft, dan
  bewaart de app het, maar rekent de regeling er nog niet mee, en zegt de app
  waarom.
- **Apparaten herkent de dienst aan "op afstand starten toegestaan"**, met de
  bedrijfsstatus en de duur van het programma van hetzelfde apparaat. De soort
  komt uit de naam of de modelcode (bij Bosch en Siemens is WT een droger, WA of
  WG een wasmachine); het vermogen is een schatting per soort (droger 700 W,
  vaatwasser 1.800 W, wasmachine 2.000 W, voor het opwarmen).
- **Hoe snel de zonnesensor is, meet de dienst** (89): de mediaan tussen twee
  nieuwe waarden, overdag, vanaf zes metingen. Trager dan eens per twee minuten
  zegt de app, met de lokale weg voor het merk.
- **De ligging van de panelen** (voorkant, achterkant, beide, plat, weet ik niet,
  en het aantal; bij beide kanten per kant) gaat nog niet naar de regeling: die is voor de meting
  van besluit 93, die de bewoner daarna laat bevestigen.
- **Het stroomcontract** (vast, dynamisch, weet ik niet) wordt bewaard voor E;
  wat stroom en gas kosten, blijft bij Meters en prijzen (102).
- **Gewone teksten.** Het scherm spreekt niet als "ik", maar zegt kort wat iets
  is en wat de regeling ermee doet (op verzoek van de bewoner, 8 oktober 2026).

*Gebouwd op 7 oktober 2026.* `GET`/`POST /api/aansluiting` (alleen met een
logmap en een configuratie; elke andere route blijft achter de muur, en bewaren
vraagt een beheerder), `web/aansluiting.ts` met de herkenning, het bewaren, het
aanvullen en het overzicht voor de pagina, en in `main.ts` het aanvullen bij
het starten en de meting van de zonnesensor. In de app: het scherm met het huis
van opzij (de panelen kleuren mee met je keuze), de zonnesensor, de
hoofdzekering, het stroomcontract en de apparaten op zon; liggend in twee
kolommen. Getoetst met het echte configuratiebestand: zonder `grid` en
`deferrables` vult het aan tot een configuratie die het schema aanneemt, en met
blijft hij gelijk.

*Voor dit huis:* de zekering (1 × 35 A) en de droger staan al in de
configuratie; het scherm toont ze als "uit je configuratie". Als eind 2026 de
drie fasen komen, kan `grid` uit de configuratie, en zet de bewoner 3 × 25 A in
de app; de dienst vindt dan zelf de drie stroommeters van de P1-meter.

---

## 104. Ontwerp 2 is de maatstaf, en de schets is de code

*Onderwerp: visie en principes · Status: geldig*

Op 8 oktober 2026 lag de app op de NAS naast de schetsen van besluit 71, en het
verschil was groot. De schetsen toonden het mooiste moment (12:09, volle zon),
de app moest elk moment tonen en had de lege momenten nooit ontworpen. Het huis
was klein gemaakt en in een kader gezet, er was per besluit een kaartje
bijgekomen en nooit een weggehaald, en wat bij het meekijken hoort ("je huidige
regeling", "besluit 08:06") stond tussen wat de bewoner moet zien. En de
schetsen waren getekende plaatjes: de app moest ze opnieuw bouwen, en onderweg
ging verloren wat ze goed maakte. Gekozen door de bewoner op 8 oktober 2026.

*Besluit:*

- **Ontwerp 2 (`design/app2/`) is de maatstaf** voor de app, in plaats van de
  schetsen van besluit 71. De regels van 71 blijven gelden: elk getal is te
  herleiden, bij elk besluit een reden, eerst de lelijke momenten.
- **De schets is de code.** Het huis, de stijlbasis, de sankey en de navigatie
  staan in `frontend/kit/` (eerst `design/app2/kit/`; de NAS checkt `design/`
  niet uit), en de schetsen en de app gebruiken diezelfde bestanden, de app met
  de echte gegevens. Het huis in de app is dus letterlijk het huis uit de schets.
- **Het huis in 3D, in de lucht van het moment.** Een opengewerkt huis dat zich
  opbouwt uit wat het huis heeft (de indeling, panelen, buitenunit, batterij,
  laadpaal met auto); wat er niet is, staat er niet. De achtergrond is de lucht
  van dat moment: dag, avond, nacht, bewolkt, winter. Het vermogen staat bij de
  panelen, niet bij de zon.
- **Vijf tabs:** Thuis, Vandaag, Apparaten, Opbrengst, Assistent. Bedienen
  gebeurt in het huis (etage, kamer, apparaat), de modus staat bovenin Thuis,
  en instellen zit achter het tandwiel, ook de indeling (de bewerkstand). Vandaag
  is Waarom en Plan samen.
- **De wand scrolt nooit.** De tablet draait schermvullend (kiosk). De
  wandschermen zijn gebouwd op de maat van de schetsen, 1280 × 800, en worden
  als geheel gelijkmatig naar het scherm geschaald: zo past alles altijd, en is
  het pixel voor pixel de schets. De telefoon mag langer zijn en schaalt mee.
- **Geen concessies aan het beeld; wel eerlijk over de data.** Wat er nog niet
  is, wordt niet nagemaakt: het plan en de voorstellen komen met het thermisch
  model (D), batterij en auto alleen als ze er zijn, en klimaat en screens
  bedienen tot stap B als "zo zou ik het doen". De lampen en scènes werken echt.
- **Elke stap wordt naast de schets gelegd.** De paginatest maakt van de echte
  app schermafdrukken op de maten van de schetsen; een stap is pas klaar als ze
  overeenkomen.

*Volgorde:* de bouwstenen en Thuis op de wand en de telefoon; de navigatie en
Apparaten; Kamer met de bladen voor screen, airco, thermostaat en lamp, en de
rondleiding; Vandaag en Opbrengst; Instellingen, de indeling, Leren en Wat je
huis kan.

*Aanvulling 8 oktober 2026.* De indeling staat in `indeling.html` (schets
Wand-Indeling): de etages links, de etage zonder dak in het midden, een blad
met de gekozen kamer of het gekozen apparaat rechts, en onderin wat nog
nergens staat. Een apparaat sleep je naar een kamer in het huis of in het blad,
of je tikt erop en kiest de kamer. Elke wijziging gaat meteen door dezelfde
deur als voorheen (besluit 96); "Ongedaan maken" zet de vorige indeling terug.
Etages toevoegen kan niet: de vier etages liggen vast (besluit 95).

*Aanvulling 8 oktober 2026, later.* Zon en aansluiting (`aansluiting.html`) en
Meters en prijzen (`meters.html`) staan nu ook in ontwerp 2. Daarmee stond alles
uit de proef van besluit 71 in de app, en is `nieuw.html` weggehaald. Wie na het
inloggen geen terugweg heeft, komt op `thuis.html`. Zonder verbinding (besluit
82) toont elke pagina de laatste stand grijs, met sinds wanneer.

*Aanvulling 8 oktober 2026, 's avonds.* De wand is 800 hoog en minstens 1280
breed. Is het scherm breder dan 16:10, zoals een tablet waar de balken van het
systeem van de hoogte afgaan (de Tab A9+: 1280 × 728), dan groeit de wand mee
in de breedte, tot 1700, en vult hij het scherm. Smaller dan 16:10 blijft hij
1280 breed en past hij op de breedte.

---

## 105. Het weer van de komende dagen, met wat de panelen dan leveren

*Onderwerp: weergave · Status: geldig*

Op 8 oktober 2026 vond de bewoner dat de voorspelling op Thuis "totaal niet
klopt". Er was geen voorspelling: de stippellijn bij Vandaag is wat de panelen
bij een heldere lucht zouden leveren, een bovengrens. Op een bewolkte dag ligt
die ver boven wat er komt, en dan leest hij als een voorspelling die mislukt.
Home Assistant heeft Buienradar al, met per dag een verwachting voor vijf dagen.
De bewoner vroeg of die samen met wat het huis weet bruikbaar is, en of het weer
van vandaag aan te tikken is. Gekozen op 8 oktober 2026.

*Besluit:*

- **De dienst leest de verwachting van Buienradar** uit Home Assistant: per dag
  de hoogste en laagste temperatuur, de kans op regen en op zon, en de soort
  weer; en het weer van nu. Herkend aan de vaste `translation_key`
  (`sunchance_1d`), niet aan de naam en nooit aan de `unique_id`, want daar zet
  Buienradar de ligging van het huis in (besluit 93). `_1d` is morgen: de feed
  begint bij de volgende dag.
- **Wat de panelen leveren, komt van het huis.** Per dag de opbrengst bij een
  heldere lucht zoals het huis die van zijn eigen panelen leerde (besluit 93),
  maal een deel bij de zonkans. Dat deel begint als schatting (een vijfde bij
  0 %, negen tiende bij 100 %) en schuift mee met wat de panelen werkelijk
  haalden: elke tien minuten bewaart de dienst de zonkans van morgen
  (`weer-verwachting.json`, in de export), en na die dag ligt hij naast de echte
  opbrengst. Na vijf dagen weegt het geleerde even zwaar als de schatting.
- **Vandaag** is wat er al was, plus de rest van de dag naar hoe hij tot nu toe
  verliep en wat gisteren voor vandaag werd verwacht; hoe later op de dag, hoe
  zwaarder het eerste weegt. Is er voor vandaag nog niets verwacht, dan telt het
  weer van nu. Per kwartier wordt dat de stippellijn bij de zon van vandaag, op
  Thuis en Apparaten: een echte verwachting in plaats van het gunstigste geval.
  Alleen zonder weer staat er nog de zon bij een heldere lucht, met die naam.
- **Nakijken en beter worden.** Elke tien minuten bewaart de dienst wat hij
  voor morgen verwacht, in kWh en per kwartier; de laatste stand voor
  middernacht telt. Na die dag staat in het weerblad "Hoe goed het klopte":
  verwacht naast werkelijk, met de gemiddelde afwijking, en op Vandaag legt
  Gisteren de verwachte lijn naast wat er kwam. Met tien of meer dagen met
  genoeg verschil in zonkans leert het huis het hele verband tussen zonkans en
  opbrengst, in plaats van alleen een factor op de schatting; hoe meer dagen,
  hoe zwaarder dat weegt.
- **Op Thuis** opent de knop met de buitentemperatuur het weer: vandaag en de
  vijf dagen erna, elk met een balk voor de opbrengst. De kaart Vandaag noemt
  naast wat er is opgewekt wat er verwacht wordt.
- **Alleen om te tonen.** De regeling gebruikt het weer niet; dat komt met de
  tarieven en de prognoses (E).

---

## 106. De camera's bekijken in de app, alleen lezen en alleen met inlog

*Onderwerp: veiligheid · Status: geldig*

Op 8 oktober 2026 vroeg de bewoner of de camera op de oprit in de app te
bekijken is, met de vloeiende stream. Home Assistant heeft twee Reolink-camera's
(de oprit en de deurbel), elk met een vloeiende en een heldere stream, en
dezelfde camera's nog eens via de Synology-NAS. Gekozen op 8 oktober 2026.

*Besluit:*

- **Een camera is een apparaat in het huis,** in de kamer van zijn apparaat in
  Home Assistant, of waar de bewoner hem indeelt. Per camera één: de vloeiende
  stream (Reolink `sub`), licht genoeg voor de tablet; een tweede integratie
  met dezelfde camera telt niet dubbel, het buienradarplaatje is geen camera.
- **Alleen lezen.** De dienst haalt het beeld op bij Home Assistant
  (`camera_proxy` voor één plaatje, `camera_proxy_stream` voor live) met zijn
  eigen token, en geeft het door. Het token komt nooit bij de pagina. Er gaat
  niets naar een camera toe; de schrijfgrens van besluit 97 blijft gelijk.
- **Kijken vraagt de inlog van besluit 99,** ook al is de rest van de weergave
  open op het thuisnetwerk en in het tailnet: het beeld van de oprit en de
  voordeur is privé. Alleen camera's die het huis toont, en hooguit vier live
  beelden tegelijk. Het beeld wordt nergens bewaard.

---

## 107. Aanbellen: het beeld van de deurbel meteen op het scherm

*Onderwerp: weergave · Status: geldig*

Op 8 oktober 2026 vroeg de bewoner om bij aanbellen het scherm aan te zetten
en het beeld van de deurbel direct te tonen. De Reolink-deurbel meldt een
bezoeker met een eigen melder (`visitor`) op hetzelfde apparaat als de camera.
Gekozen op 8 oktober 2026.

*Besluit:*

- **Gaat de bezoekersmelder van een deurbel aan,** dan stuurt de dienst over
  de live-stroom een melding "aanbellen" met welke camera, naar elke open
  pagina. Die toont het live beeld schermvullend, tot iemand het sluit of na
  twee minuten.
- **Het beeld vraagt de inlog van besluit 106,** ook bij aanbellen: zonder
  inlog staat er de weg ernaartoe. De tablet aan de wand moet dus ingelogd
  zijn om het beeld te tonen.
- **Het scherm aanzetten** kan een webpagina niet. In Fully Kiosk Browser wel,
  via zijn eigen JavaScript (`fully.turnScreenOn`); draait de app daarin, dan
  gaat het scherm aan. In een gewone browser niet.
- **Alleen lezen,** zoals bij 106: de dienst leest de melder en het beeld, en
  stuurt niets naar de deurbel.

---

## 108. Https in het tailnet, met Tailscale serve

*Onderwerp: weergave · Status: aangevuld door 160*

Op 8 oktober 2026 stond de app geïnstalleerd op de telefoon, maar met de
adresbalk erboven. Chrome laat een geïnstalleerde app alleen schermvullend
draaien over https, en de NAS geeft de app over gewone http (besluit 23). De
uitzondering in `chrome://flags` maakt installeren mogelijk, niet de balk weg.
Een reverse proxy was uitgesloten (besluiten 23 en 99), omdat die op de NAS de
app naar buiten zet. Gekozen op 8 oktober 2026.

*Besluit:*

- **Tailscale serve, nooit Funnel.** De NAS geeft de app binnen het eigen
  tailnet ook over https, onder zijn naam daar (`<nas>.<tailnet>.ts.net`), met
  een echt certificaat van Tailscale. Alleen apparaten in het tailnet kunnen
  erbij; van buiten is er niets bijgekomen. Funnel, dat het adres op internet
  zet, blijft uitgesloten.
- **Serve wijst alleen naar de dienst** op de NAS zelf (`http://127.0.0.1:8099`).
  Geen andere poort, geen andere dienst, geen portforward.
- **De dienst hoeft er niets voor te veranderen.** Hij antwoordt al op een naam
  op `.ts.net`, leest https uit wat Tailscale meegeeft (`X-Forwarded-Proto`),
  geeft Home Assistant dat adres bij het inloggen, en zet het cookie dan
  `Secure`. Een test legt dat vast.
- **Inloggen gaat per adres.** Wie de app via het https-adres opent, logt daar
  één keer opnieuw in; een sessie op het gewone adres telt daar niet.
- **Het gewone adres blijft,** voor de tablet aan de wand en voor wie thuis
  zonder Tailscale kijkt.

*Kosten:* het certificaat komt in de openbare certificaatlogboeken, met de naam
van de NAS en van het tailnet erin. Bereikbaar is het daardoor niet, maar de
namen zijn niet meer geheim. Wie dat niet wil, geeft de NAS in Tailscale eerst
een nietszeggende naam.

---

## 109. Wat van dit huis is, wordt een instelling; camera's en de deurbel eerst

*Onderwerp: configuratie en onboarding · Status: geldig*

Op 8 oktober 2026 vroeg de bewoner om na te gaan wat er in de code op dit huis
is toegesneden, met het oog op de add-on voor anderen (53, 77, 91). De
regeling zelf staat al in de configuratie van het huis (9, 40, 41): zones,
apparaten, vermogen, schema, zekering en zon. Wat op dit huis leunde, zat in de
weergave en in wat de dienst vanzelf koos: elke camera met het beeld dat
Reolink "sub" noemt, een deurbel die alleen een Reolink-melder kon zijn, vaste
namen van de airco's in Thuis, "woonkamer" als eerste kamer, twaalf panelen op
het dak ook zonder panelen. Gekozen op 8 oktober 2026.

*Besluit:*

- **Wat per huis verschilt, legt de app vast als instelling,** niet de code.
  Zoals de indeling (96) en de aansluiting (103): de dienst doet een voorstel
  uit wat Home Assistant heeft, de bewoner past het aan, en de app schrijft het
  weg in een eigen bestand naast de dataset. Zonder bestand geldt het voorstel.
  Nooit naar Home Assistant.
- **Camera's en de deurbel zijn een functie** (`functies.json`, Instellingen ›
  Camera's en deurbel): welke camera's de app toont en met welk beeld, en welke
  melder de deurbel is, bij welke camera, of het scherm aangaat en hoe lang het
  beeld blijft staan. Een deurbel herkent de dienst van verschillende merken:
  de bezoekersmelder van Reolink, een gebeurtenis met de klasse deurbel (Ring,
  Nest en andere), en als kandidaat wat alleen zo heet. Een gebeurtenis belt bij
  een nieuw tijdstip, niet als hij terugkomt na een storing. Opslaan vraagt een
  beheerder; alleen camera's en melders die Home Assistant kent, komen erin.
- **De weergave noemt niets bij naam wat uit het huis komt.** Namen van
  apparaten komen uit het huis (`/api/huis`), de eerste kamer is die met een
  regeling op de laagste etage, en het dak toont het aantal panelen dat de
  bewoner opgaf, of een schatting uit de wattpiek; zonder panelen geen panelen.
- **Een buitenruimte heeft een soort** in de indeling: oprit, tuin, terras of
  balkon, met een auto of een tuinhuis erbij. Alleen op de etage Buiten. Zonder
  keuze doet de dienst een voorstel uit de naam, en de tekening volgt het.
- **Wat nog op dit huis leunt,** en in welke volgorde het een instelling wordt,
  staat in `docs/universeel.md`.

---

## 110. Prijzen zoals op het contract: normaal en dal, salderen, vaste posten

*Onderwerp: configuratie en onboarding · Status: geldig*

Op 9 oktober 2026 liet de bewoner zijn contract en jaarafrekening zien: een
normaal- en een daltarief, vaste kosten per dag en per jaar (levering,
netbeheer, de vermindering energiebelasting als aftrek, terugleverkosten), een
vergoeding voor wat boven het verbruik wordt teruggeleverd, en andere bedragen
vanaf 2027. De app kende één prijs per kWh en vaste kosten per maand. Gekozen
op 9 oktober 2026.

*Besluit:*

- **De prijzen zoals het contract ze noemt** (`tarief.ts`): de totaalprijs per
  kWh (met belasting en btw), normaal en dal of één tarief; gas per m³; en
  vaste posten met een naam, een bedrag, per dag, maand of jaar, voor stroom of
  gas. Een vermindering of korting telt als aftrek.
- **Welke kWh dal is, zegt bij voorkeur de meter:** tarief 1 van de slimme meter
  is het daltarief, tarief 2 normaal. De dienst raadt het aan de naam, de
  bewoner kan het per meter omzetten. Telt het net niet per tarief, dan gelden
  de tijden: op werkdagen van 23 tot 7 uur (in Noord-Brabant en Limburg vanaf
  21 uur), en het weekend en de feestdagen.
- **Teruglevering tot 2027:** salderen tegen het eigen tarief. Wat over een heel
  jaar meer terugging dan er verbruikt werd, krijgt de vergoeding "boven
  verbruik"; in een kortere periode is dat niet te weten en telt alles als
  gesaldeerd. **Vanaf 1 januari 2027:** een vergoeding min terugleverkosten per
  kWh, zonder salderen.
- **De kosten in Opbrengst tellen de vaste posten mee,** over de dagen die al
  voorbij zijn, net als de jaarafrekening. Per apparaat rekent Opbrengst met
  wat een kWh van het net in die periode gemiddeld kostte.
- **Wat een oudere instelling had, blijft gelden:** de vaste kosten per maand
  worden in het scherm een post.

*Nog niet:* een korting op de leveringskosten (zoals 7,5 % Thuisvoordeel), en
een dynamisch contract met een prijs per uur (stap E).

---

## 111. Licht bedienen en de weerbron zijn een functie

*Onderwerp: configuratie en onboarding · Status: geldig*

Tweede stap uit `docs/universeel.md` (besluit 109). Licht bedienen stond aan
of uit in `.env` op de NAS (`HEMS_LIGHTS`, besluit 97), en het weer kwam alleen
van Buienradar (besluit 105). Gekozen op 9 oktober 2026.

*Besluit:*

- **Licht en scènes bedienen** staat bij Instellingen › Functies aan of uit.
  `HEMS_LIGHTS` blijft de grens van de installatie: zonder die kan de app niets
  aanzetten, alleen zeggen dat het niet mag. Staat het in de app uit, dan
  weigeren de deuren van licht en scènes, en tonen de bladen geen schakelaars.
- **De weerbron is een keuze:** Buienradar als die er is, of elke weerentiteit
  van Home Assistant (zoals Met.no, standaard in elke installatie). Van een
  weerentiteit volgt de dienst de dagverwachting via `weather/subscribe_forecast`,
  een abonnement dat alleen leest, net als de toestanden. De zonkans is dan 100
  min de bewolking, of een schatting uit de toestand als de bron geen bewolking
  geeft.
- **Een ouder bestand** zonder deze keuzes krijgt het voorstel: Buienradar als
  die er is, en licht aan.
- **De tekening volgt het huis:** liggen de panelen op beide kanten (Zon en
  aansluiting), dan staan ze op beide dakvlakken; het open vlak toont ze als
  omtrek, zodat de zolder zichtbaar blijft. Welke etage onder het schuine dak
  ligt, kies je in de indeling (`dak`); zonder keuze raadt de dienst het aan de
  naam of aan drie lagen.

---

## 112. Etages vrij toevoegen, met de vaste namen als voorstel

*Onderwerp: configuratie en onboarding · Status: geldig*

Besluit 95 legde vier etages vast: tweede verdieping, eerste, begane grond en
buiten. Een kelder, een appartement op één laag of een huis met meer lagen
paste daar niet in (`docs/universeel.md`, punt 4). Gekozen door de bewoner op
9 oktober 2026: vrij toevoegen, met de vaste namen.

*Besluit:*

- **De indeling heeft een eigen volgorde van etages** (`volgorde`, van boven
  naar beneden). Een etage heeft een id en een naam. De vaste etages zijn het
  voorstel: 3e verdieping, 2e, 1e, begane grond en kelder; een eigen etage, zoals
  een vliering, mag ook. Buiten is er altijd en staat los van de volgorde.
- **Zonder eigen volgorde** blijft het zoals het was: de gewone drie etages,
  met een kelder erbij als een kamer daar staat. Een bestaande indeling hoeft
  niets.
- **Uit Home Assistant** wordt een etage onder de grond de kelder.
- **In de indeling** voeg je een etage toe (een vaste op zijn plek, een eigen
  bovenaan of onderaan), zet je hem hoger of lager, en haal je een lege etage
  weg.
- **Waar de oprit en de tuin bij horen,** blijft de begane grond; zonder, de
  laagste etage die geen kelder is.

*Nog niet:* de tekening zet een kelder als laagste laag op de grond, niet eronder.

---

## 113. Meer buitenruimtes in de tekening, en alleen weer van weerdiensten

*Onderwerp: weergave · Status: geldig*

Punt 1 uit `docs/universeel.md`: de tekening had plek voor één oprit en één
tuin. En in de keuze voor het weer stond Buienradar twee keer (de sensoren en
de eigen weerentiteit), en het weer van een Formule 1-circuit. Gekozen op 9
oktober 2026.

*Besluit:*

- **Elke soort buitenruimte heeft een eigen plek:** de oprit links met de auto,
  de tuin rechtsachter met het tuinhuis, een terras rechts naast het huis (tegels,
  een tafel met stoelen), een voortuin voor het huis (gras met een haag), en een
  balkon aan de zijgevel op de eerste verdieping. Een tweede tuin wordt de
  voortuin. Brandt er een lamp in de ruimte, dan gloeit die plek. Elke plek is aan
  te tikken. Een balkon staat alleen in de tekening van het hele huis, want
  ingezoomd op de begane grond is er geen eerste verdieping.
- **Voortuin is een soort** in de indeling, naast oprit, tuin, terras en balkon.
- **Weerbronnen zijn alleen weerdiensten** (Met.no, KNMI, OpenWeatherMap en
  andere): een weerentiteit van een andere koppeling staat niet in de keuze.
  Buienradar staat er één keer, met zijn vijf dagen uit de sensoren.

---

## 114. Inrichten: een wizard over de schermen die er al zijn

*Onderwerp: configuratie en onboarding · Status: geldig*

Punt 9 uit `docs/universeel.md`, naar voren gehaald door de bewoner op 9
oktober 2026. Een nieuwe gebruiker moest zelf uitzoeken welke schermen er
waren en in welke volgorde.

*Besluit:*

- **Inrichten** (`inrichten.html`) zet de stappen op een rij: welkom, je huis,
  klimaat, zon en aansluiting, meters en prijzen, functies, klaar. Elke stap
  ziet aan de dienst of hij gedaan is (een eigen indeling, antwoorden, prijzen,
  vastgelegde functies) en zegt in een paar regels wat er al is.
- **Geen tweede scherm per onderwerp:** een stap opent de pagina die er al is,
  met `?inrichten=<stap>`. Daar staat dan een balk terug naar het overzicht en
  door naar de volgende stap. De wizard schrijft zelf niets.
- **De ingang:** bij Instellingen bovenaan Je huis, en op Thuis een knop
  Inrichten zolang het huis nog het voorstel uit Home Assistant is.
- **Klimaat** toont nog alleen wat de configuratie heeft; het nakijken per
  apparaat komt met punt 5 (de klimaatapparaten herkennen).

---

## 115. De assistent leest een vraag in eigen woorden, met een woordzoeker

*Onderwerp: weergave · Status: geldig*

Gevraagd door de bewoner op 9 oktober 2026: een invulveld is makkelijker dan
alleen vaste knoppen, en het moet ook vragen over de app begrijpen, zoals hoe
je de indeling aanpast of waar je de prijzen invult.

*Besluit:*

- **Een woordzoeker, geen taalmodel** (`web/woordzoeker.ts`). Hij maakt de
  tekst gewoon (kleine letters, zonder accenten en leestekens), zoekt woorden
  en kamernamen, en kiest het onderwerp met de meeste treffers. Sterke woorden
  ("prijzen", "indeling", "deurbel") tellen dubbel; "waar" of "hoe" geeft een
  vraag over de app voorrang.
- **Over het huis** wordt het een van de vaste vragen (nu, waarom met de kamer,
  straks, zon, of een wens voor een kamer), met precies hetzelfde antwoord als
  de knoppen. De regel van besluit 88 blijft: elk getal heeft zijn bron. Een
  wens als "koel de zolder" schakelt niets, zoals eerder.
- **Over de app** komt er een kort antwoord met een knop naar de pagina:
  indeling, meters en prijzen, zon en aansluiting, functies, inrichten,
  inloggen, opbrengst, vandaag, apparaten, bedienen en het meekijken.
- **Niets herkend:** een paar voorbeelden om op te tikken.
- **In de dienst:** `api/vraag?v=vrij&tekst=…`, hooguit 200 tekens. De tekst
  wordt niet bewaard en niet gelogd.
- **Op de pagina:** het veld staat in de balk onder de Assistent, boven de vaste
  vragen; op de telefoon bovenaan. Vanaf Thuis opent "Tik om iets te vragen"
  de Assistent met de cursor in het veld (`#typ`).

---

## 116. Het jaar van Opbrengst begint op de startdatum van het contract

*Onderwerp: weergave · Status: geldig*

Gevraagd door de bewoner op 9 oktober 2026: een energiecontract loopt zelden
van 1 januari, en de jaarafrekening ook niet. Een jaar dat op 1 januari begint,
past daar niet op.

*Besluit:*

- **Startdatum contract** staat bij Meters en prijzen, bij de vaste kosten.
  Leeg is 1 januari, zoals eerder.
- **Het jaar in Opbrengst** loopt van die dag tot dezelfde dag een jaar later,
  en heet dan "15 maart 2026 – 14 maart 2027"; in de vergelijking "2026/27".
  De grafiek begint bij de maand van de startdatum. Een maand die het jaar in
  tweeën deelt, is één staaf.
- **De jaarafrekening rekent mee:** wat je over een heel jaar meer teruglevert
  dan je verbruikt, telt over het contractjaar.
- Een startdatum op 29 februari begint elk jaar op 1 maart.

*Aangevuld 9 oktober 2026: wat er niet gemeten is.* Naast de jaarafrekening
over 18 november 2024 tot en met 17 november 2025 (€ 1.999,91) gaf de app
€ 1.116,58. Het verschil zat niet in de prijzen: de historie in Home Assistant
begint pas in februari 2025, dus de koudste drie maanden ontbraken (ruim 1.000
kWh van het net en zo'n 450 m³ gas). Met het verbruik van de afrekening en de
prijzen uit de app komt het uit op ongeveer € 2.013; het restje is het verschil
tussen de prijzen van 2025 en van nu. Daarom:

- **Opbrengst zegt het als de meting later begint dan de periode:** "Gemeten
  vanaf 5 februari 2025: 286 van de 365 dagen".
- **De vaste kosten tellen dan alleen over de gemeten dagen,** zodat het totaal
  bij het verbruik past in plaats van een jaar vaste kosten op een half jaar
  verbruik.
- De app rekent met de prijzen van nu, ook voor een eerder jaar. Prijzen per
  contractjaar bewaren is niet gekozen: de jaarafrekening is daar de bron voor.

---

## 117. De hoofdzekering stel je in de app in; die gaat voor de configuratie

*Onderwerp: configuratie en onboarding · Status: geldig*

Gezien door de bewoner op 9 oktober 2026: Inrichten zei "hoofdzekering nog niet
ingevuld", bij Zon en aansluiting stond hij op "Ingesteld" maar was hij niet te
kiezen, omdat de configuratie van het huis hem al noemde en die voorging
(besluit 103). Voor een app die op elk huis moet werken, hoort de keuze in de
app.

*Besluit:*

- **De zekering uit de app gaat voor.** Noemt de configuratie de stroommeters
  per fase al, dan blijven die meters en komt alleen de zekering uit de app.
  Anders gebruikt de dienst de stroommeters die hij zelf vond, zoals eerder.
- **Op de pagina** staat de waarde uit de configuratie voorgekozen, met de
  zin dat hij daar vandaan komt. Tik je hem aan en sla je op, dan is hij
  ingesteld; "Ingesteld" staat er alleen bij een keuze in de app.
- **Inrichten** noemt de zekering uit de configuratie, met "nakijken", in
  plaats van "nog niet ingevuld".
- Zoals elk antwoord van deze pagina gaat hij in bij de volgende herstart.
- Apparaten op zon blijven zoals ze waren: de configuratie gaat voor.

---

## 118. Uitrollen via een eigen add-on-bibliotheek op GitHub

*Onderwerp: uitrol en beheer · Status: geldig*

Gevraagd door de bewoner op 9 oktober 2026: kan de hele app, dienst en
pagina's, via HACS, zodat bijwerken via GitHub vanzelf gaat? Vastgelegd als
plan voor na de winter, als de dataset klaar is. Er wordt nu niets gebouwd.

*Waarom niet HACS voor de app:* HACS installeert alleen wat ín Home Assistant
draait: integraties in Python en kaarten voor het dashboard. Smart Climate is
een eigen dienst met een eigen opslag; die kan HACS niet draaien.

*Besluit:*

- **De app komt als add-on uit een eigen, openbare add-on-bibliotheek op
  GitHub.** De bewoner voegt bij de add-on-winkel één keer het adres toe en
  installeert Smart Climate. Elke nieuwe versie verschijnt in Home Assistant
  als "update beschikbaar".
- **Kant-en-klare images, geen bouw door de Supervisor.** GitHub bouwt bij een
  nieuwe versie de image voor amd64 en aarch64 en zet hem in het eigen
  pakketregister. De add-on noemt die image, dus de Supervisor hoeft niets te
  bouwen. Daarmee vervalt het platslaan van besluit 37 voor de winkel.
- **Alleen wat groen is.** Een versie komt in de bibliotheek pas als de CI
  groen is, zoals de NAS nu alleen stable volgt.
- **De instellingen staan in de map van de add-on** (indeling, aansluiting,
  meters en prijzen, functies), en gaan mee in de back-ups van Home Assistant.
- **HACS alleen voor de integratie** van besluit 91: de vragen voor Assist en
  de stand per kamer als sensoren. Die zit niet in Home Assistant zelf, dus tot
  dan via HACS.
- **Zonder Supervisor** (Home Assistant in Docker of los) draait dezelfde image
  met een docker compose-bestand, zoals nu op de NAS.

*De broncode wordt openbaar* (de bewoner, 9 oktober 2026): Home Assistant is
open source, en Smart Climate wordt het ook. Voor het openbaar maken:

- **Een schone start.** De geschiedenis van deze repository bevat dit huis: de
  configuratie met namen en entiteiten, het logboek met besluiten over dit
  huis, en exports uit Home Assistant die nooit gecommit mochten worden. De
  openbare repository begint daarom met een schone geschiedenis, of deze wordt
  eerst nagelopen en opgeschoond.
- **Dit huis wordt een voorbeeld.** De configuratie van dit huis gaat eruit of
  wordt een voorbeeldhuis zonder echte namen; alles wat per huis verschilt, staat
  in de instellingen van de app (`docs/universeel.md`).
- **Een licentie kiezen.** Home Assistant gebruikt Apache 2.0.

*Nog te kiezen:* de licentie, en de naam van de bibliotheek.

*Wanneer:* bij het product (H), na de winter, als het moment van echt schakelen
er is (besluit 64) en de add-on weer de plek wordt om te regelen (53).

---

## 119. Kamers krijgen een soort; ingezoomd staat de inrichting erin

*Onderwerp: weergave · Status: geldig*

Gevraagd door de bewoner op 14 oktober 2026: de kamers wat opleuken, met een
standaard inrichting per soort kamer en de apparaten er nog in. Het startscherm
werd daarvan te druk; ingezoomd viel het goed. De zorg was het universele stuk:
een andere naam voor een kamer, een kelder, een overloop, een kinderkamer.

*Besluit:*

- **Elke kamer binnen heeft een soort:** woonkamer, woonkamer met open keuken,
  keuken, eetkamer, slaapkamer, kinderkamer, logeerkamer, badkamer, toilet,
  hal of overloop, werkkamer, wasruimte, berging of zolder, of leeg. De soort
  staat in de indeling (`soort`) en is te kiezen bij Indeling. Zonder keuze
  doet de dienst een voorstel uit de naam, de zones, de etage en wat er staat
  (`roomTypeFromNames`): een kamer met een keuken en een zithoek als zones is
  een woonkamer met open keuken, een kelder een berging, een kamer met een
  droger een wasruimte. Zegt niets iets, dan geen voorstel. Inrichten noemt
  de kamers waarvan de soort niet uit de naam volgt.
- **Het startscherm blijft zoals het was.** De meubels en een icoon bij de naam
  staan alleen ingezoomd (Kamer), en op de telefoon nergens.
- **De apparaten blijven te zien.** Een meubel blijft weg bij het raam (behalve
  een aanrecht, wastafel, bureau of trap ervoor), de airco, de cv en het
  witgoed, past onder het schuine dak, staat niet onder een te laag hangende
  lamp, en houdt afstand van de muur van de buurkamer. Heeft het grootste
  meubel de achterwand nodig, dan hangt de radiator aan de zijmuur. Witgoed
  maakt een kamer een wasruimte, tenzij hij leeg is gekozen.
- **Een trap alleen met een etage erboven.** Ingezoomd geeft de pagina dat mee,
  want dan staat er maar één etage in de tekening.
- **Getoetst:** een proef in de paginatests richt elke soort in, in drie
  breedtes, met en zonder radiator, airco, cv, lampen en witgoed, op een
  gewone etage en onder het dak. De tekening geeft elk meubel en apparaat als
  blok, en geen meubel mag door een apparaat, een ander meubel, een muur of het
  dak.

*Aangevuld 14 oktober 2026: een kelder blijft bij de begane grond.* Gekozen
door de bewoner: een kelder of trapkast hoort bij de begane grond, er komt geen
tekening onder de grond. Een gebied dat Home Assistant onder de grond zet,
staat in het voorstel op de begane grond; een trapkast of meterkast is een
smalle berging. Wie toch een eigen etage Kelder maakt, ziet die als onderste
etage.

---

## 120. Een liggende telefoon toont de tabletweergave

*Onderwerp: weergave · Status: geldig*

Gevraagd door de bewoner op 14 oktober 2026. Tot nu toe kreeg elk scherm
smaller dan 900 punten de telefoonweergave, ook een liggende telefoon.

*Besluit:*

- **De telefoonweergave alleen staand,** of op een heel smal scherm (smaller
  dan 560 punten). Een liggende telefoon krijgt de wand van de tablet, verkleind
  tot hij past. Draai je hem rechtop, dan wisselt de pagina meteen.
- **De wand blijft naast de inkeping** van een liggende telefoon: de schaal en
  het midden rekenen met de vrije ruimte (safe-area).
- De regel staat in `basis.js` en in het script in de `<head>` van elke pagina.

---

## 121. Schermen bedien je in de app; alleen Somfy io mag later in de regeling

*Onderwerp: veiligheid · Status: geldig*

Gevraagd door de bewoner op 14 oktober 2026. De screens zijn Somfy io: ze
melden hun stand terug. Het zonnescherm is Somfy RTS: het krijgt een opdracht,
maar zegt nooit waar het is; in de app stond het daarom op "onbekend". De
bewoner wil ze in de app kunnen bedienen; de oude regeling doet er niets mee.

*Besluit:*

- **Een vijfde smalle deur, voor de bewoner:** `cover.open_cover`,
  `close_cover`, `stop_cover` en `set_cover_position` met alleen een stand,
  op precies één `cover.`-entiteit (`allowCovers` in de client, `/api/scherm`
  achter de inlog als bewoner). Geen kanteling, geen groep, geen gebied, een
  grens op het tempo, en alleen schermen die het huis toont. Een test bewijst
  dat klimaat en elke andere dienst blijven werpen.
- **Aan of uit:** de installatie volgt licht bedienen, tenzij `HEMS_SCREENS`
  het anders zegt; bij Functies zet de bewoner het aan of uit.
- **Terugmelding:** de dienst ziet aan Home Assistant of een scherm zijn stand
  terugmeldt (`assumed_state`, of geen stand en geen open of dicht). Zonder
  terugmelding (RTS) zegt de app "zonder terugmelding", tekent hij geen stand
  en biedt hij alleen open, dicht en stop.
- **De regeling doet niets met de schermen** en leest hun stand niet als
  zeker. Komen schermen later in de regeling (stap B), dan alleen schermen met
  terugmelding, zoals Somfy io: RTS is daar te onbetrouwbaar voor.

---

## 122. Batterijen bij het apparaat, en de verwarming met haar aanvoertemperatuur

*Onderwerp: configuratie en onboarding · Status: geldig*

Gevraagd door de bewoner op 14 oktober 2026, als voorbereiding op de
radiatorknoppen van Sonoff (Zigbee) en een slimme cv-regeling.

*Besluit:*

- **Batterijen:** de dienst zoekt per apparaat in Home Assistant de sensor met
  de klasse batterij en een percentage, en neemt de laagste. Bij elk apparaat
  in een kamer staat "batterij 62%". Het huis geeft ook de lijst van alle
  batterijen, de leegste eerst, met de kamer.
- **Onder de 10%** meldt het startscherm het met een pil: de leegste, of hoeveel
  het er zijn, met een tik naar de kamer.
- **De verwarming** staat bij Zon en aansluiting: cv-ketel, warmtepomp,
  stadsverwarming of weet ik niet, en de aanvoertemperatuur op de ketel (25 tot
  90 °C, leeg als je hem niet weet). Het thermisch model gebruikt het later:
  een lagere aanvoer verwarmt een kamer langzamer.

---

## 123. Meten met: per kamer zelf de sensoren kiezen

*Onderwerp: configuratie en onboarding · Status: geldig*

Gevraagd door de bewoner op 14 oktober 2026: per kamer zelf één of meer
sensoren kiezen die de regeling gebruikt. Tot nu toe stond de sensor per zone
vast in de configuratie van dit huis; voor een app die op elk huis moet werken,
hoort die keuze in de app. Het is ook de voorbereiding op de radiatorknoppen.

*Besluit:*

- **Bij Indeling, per kamer: "Meten met".** Eerst de thermometers en
  klimaatapparaten in de kamer, en een sensor uit een andere kamer kan erbij;
  hooguit zes. De keuze staat in de indeling (`meten`).
- **Meer sensoren: het gemiddelde van wat meldt.** Een sensor die wegvalt, telt
  niet mee; meldt er geen enkele, dan is de temperatuur onbekend. Een
  klimaatapparaat meet met zijn eigen thermometer (`current_temperature`).
- **In een kamer met een regeling** vult de dienst bij het starten de
  configuratie aan (`temperatures`, de eerste ook als `temperature`), zoals de
  antwoorden over de aansluiting (103). Een nieuwe keuze gaat dus in bij de
  volgende start. **In een kamer zonder regeling** toont de app meteen het
  gemiddelde.
- **De dataset weet het.** Bij elke start waarbij de sensoren per zone anders
  zijn dan de vorige keer, schrijft de dienst ze met de tijd in
  `sensoren.ndjson` naast de dataset. Zo weet de analyse vanaf wanneer welke
  sensor telde.
- **De radiatorknop** (Sonoff via Zigbee) komt hier straks als bron bij. Hij
  hangt naast de radiator en meet vaak te warm; daarom kiest de app hem niet
  vanzelf.

*Hersteld op 15 oktober 2026 (versie 0.14.2):* bij Meten met een
apparaat van de regeling kiezen, zoals de Nest of de airco, telde niet: de
indeling bewaart het onder zijn eigen naam ("nest") en de regeling zocht een
sensor met die naam. Nu meet de regeling met de entiteit erachter, toont het
huis het gemiddelde, en neemt de regeling een andere sensor meteen over: met
de stand van nu volgt ze andere entiteiten zonder herstart, en het logboek
krijgt hun beginstand.

---

## 124. Op de tablet: volle vakken schuiven, het toetsenbord verschuift niets, en "zou" in de schaduw

*Onderwerp: weergave · Status: geldig*

Gezien door de bewoner op de Tab A9+ aan de muur (Fully Kiosk), 14 oktober
2026: rechts op Thuis stond meer dan er paste en dat kon niet schuiven; bij
Instellingen viel Functies buiten beeld; als het schermtoetsenbord kwam of
ging, zoomde de wand in of uit; en de badkamer heette "verwarmt" terwijl de
thermostaat uit stond.

*Besluit:*

- **De wand schuift nooit, een vol vak wel.** De kolom rechts op Thuis, de
  kolommen bij Instellingen, links en rechts bij Opbrengst en het raster bij
  Apparaten schuiven binnen hun vak, ook met een vinger in een kiosk-browser
  (`overflow-y: auto`, `touch-action: pan-y`, het schuiven blijft in het vak).
- **Het schermtoetsenbord is geen nieuwe stand.** Komt het in beeld (zelfde
  breedte, minder hoog, en je typt), dan houdt de wand zijn maat en schuift hij
  alleen omhoog tot het veld zichtbaar is. Gaat het weg, dan staat alles weer
  op zijn plek. In het script in de `<head>` en in `basis.js`.
- **In de schaduw zegt een kamer "zou".** De korte stand per kamer en de kop
  op Thuis zeiden "Verwarmt" en "De zolder wordt gekoeld" als Smart Climate dat
  zou doen. Tijdens de schaduw is dat nu "Zou verwarmen" en "De zolder zou
  koelen"; "verwarmt" alleen als het apparaat het echt doet, zodra het huis zelf
  schakelt.
- **Batterijen:** de dienst houdt nu ook de standen van batterijsensoren bij;
  zonder die standen bleef de lijst van besluit 122 leeg.

---

## 125. Het screen zoals de schets, en Opbrengst onthoudt wat al uitgerekend is

*Onderwerp: weergave · Status: geldig*

Gevraagd door de bewoner op 14 oktober 2026.

*Besluit:*

- **Het screen zoals in de schets Wand-Bedienen.** Bij een screen dat zijn stand
  terugmeldt en er een kan kiezen (Somfy io) sleep je de greep onder aan het
  doek omhoog of omlaag; loslaten stuurt de stand. Daaronder Open, Half, de
  stand van nu en Dicht. Een scherm zonder terugmelding (Somfy RTS) houdt Open,
  Stop en Dicht, zonder greep.
- **Opbrengst onthoudt per periode.** De sleutel is het begin van de periode,
  dus elke datum in hetzelfde jaar vindt hetzelfde. Een afgelopen periode
  verandert niet meer en blijft tot de meters of prijzen veranderen. De lopende
  periode komt meteen uit wat er is, en wordt op de achtergrond opnieuw
  uitgerekend als hij ouder is dan twee minuten. Na de eerste vraag rekent de
  dienst dag, week, maand en jaar van vandaag alvast uit. Hooguit honderd
  periodes, de oudste eruit.

---

## 126. Radiatorknoppen en ander klimaat buiten de configuratie: zien en vastleggen

*Onderwerp: meten, data en analyse · Status: geldig*

De bewoner koppelde op 14 oktober 2026 de eerste van zes Sonoff-radiatorknoppen
(TRVZB, Zigbee) aan Home Assistant. Het huis toonde alleen de klimaatapparaten
uit de configuratie; de knop stond nergens, en het logboek volgde hem niet.

*Besluit:*

- **Elk klimaatapparaat staat in het huis,** ook als de configuratie het niet
  noemt: met wat het meet, het doel, en wat het echt doet. Een knop staat
  altijd op verwarmen; "verwarmt" en "draait" alleen als hij werkelijk brandt
  (`hvac_action`), anders "staat klaar". Alleen kijken: klimaat bedient Smart
  Climate pas in stap B. Zo staat de knop ook in "Meten met" (123).
- **Een radiatorknop** herkent de dienst aan het type in Home Assistant (TRV,
  thermostatic, radiator), of aan een merk van knoppen bij een apparaat dat
  alleen kan verwarmen. Hij toont hoe hij gekoppeld is: via ZHA zegt de app wat
  Zigbee2MQTT erbij geeft (de klepstand, en later de temperatuur van de kamer
  naar de knop). Meldt hij hoe ver de klep open staat, dan staat dat erbij.
- **Het logboek volgt elk klimaatapparaat** (`climate.*`), met gemeten en
  ingestelde temperatuur en `hvac_action`, voor het thermisch model (D). Het is
  geen aanleiding om opnieuw te beslissen.

---

## 127. Het weer van Open-Meteo, de batterijlijst, en een apparaat via twee koppelingen

*Onderwerp: meten, data en analyse · Status: geldig*

Gevraagd door de bewoner op 14 oktober 2026.

*Besluit:*

- **Open-Meteo, zonder Home Assistant.** Elk uur bewaart de dienst de
  verwachting per uur voor twee dagen (buitentemperatuur, vocht, bewolking,
  zon, wind, regenkans) in `weer-uren.ndjson`, voor het thermisch model (D).
  Open-Meteo is ook een weerbron om uit te kiezen, en het voorstel als Home
  Assistant geen weer heeft. Alleen de ligging op één decimaal gaat de deur uit
  (besluit 90), nooit in een logregel. Bij Functies kan het bewaren uit.
- **De batterijlijst** opent met een tik op de pil op Thuis. Alleen kleine
  apparaten in huis, ook knoppen die de app verder niet gebruikt (Hue). Geen
  telefoons of tablets (`mobile_app`, `fully_kiosk`), en geen thuisbatterij,
  omvormer of auto: herkend aan `energy_storage`, `distance`,
  `battery_charging`, vermogen én energie samen, of het merk.
- **Eén apparaat via twee koppelingen** (zoals LG ThinQ en SmartThinQ) staat één
  keer in het huis: dezelfde naam, of dezelfde ruimte en hetzelfde type.

---

## 128. Wat je koos blijft staan, het zonnescherm, het weer per uur en een bredere wand

*Onderwerp: weergave · Status: geldig*

Gevraagd door de bewoner op 14 oktober 2026.

*Besluit:*

- **Wat je koos blijft staan** tot Home Assistant het doorgeeft: een lamp
  hooguit acht tellen, een screen twee minuten. Een lamp meldt zich pas na een
  tel of twee als aan; zonder dit sprong de schakelaar even terug.
- **Een scherm zonder terugmelding** (Somfy RTS) toont de laatste opdracht, uit
  de app of uit Home Assistant, met "volgens de laatste opdracht" erbij. Na stop
  of een herstart is die weg, en een afstandsbediening hoort niemand. Een
  zonnescherm (`awning`) vouw je uit en klap je in.
- **Het weer per uur** van Open-Meteo (127) staat onder Vandaag in het weerblad,
  de komende 24 uur, 's nachts met een maan. Geeft de eigen buitensensor niets,
  dan komt de buitentemperatuur van Open-Meteo, en anders het weer in woorden.
- **Een bredere wand dan 1280** (een liggende telefoon): een derde van wat erbij
  komt gaat naar de rechterkolom of het blad, de rest naar het huis, dat in het
  midden van zijn vak staat.
- **Schuifbalken** zijn smal, in de kleur van de app, en alleen te zien als je
  over het vak beweegt of erin werkt.
- **De airco aan de achterwand** hangt verder van de rechtermuur, zodat hij in
  beeld niet over de hoek met de volgende kamer valt.

---

## 129. Drogen en het filter van de airco, gekleurd licht, en wat er nog wegviel

*Onderwerp: weergave · Status: geldig*

Gevraagd door de bewoner op 14 oktober 2026.

*Besluit:*

- **Drogen** staat bij een airco die het kan (`dry` in Home Assistant), naast
  koelen en verwarmen. Net als die twee zegt de assistent wat het huis zou doen;
  drogen heeft geen doel.
- **Het filter** van een airco staat in zijn blad: in procenten, of in uren als
  de koppeling alleen dat geeft, ook van een tweede koppeling van hetzelfde
  apparaat (SmartThinQ naast LG ThinQ). Onder 10% staat er net als bij een
  batterij een melding op Thuis, met een tik naar de airco. Een filter is geen
  batterij.
- **Een gekleurde lamp** heeft in het huis een kap in zijn kleur en een sterkere
  gloed; 's avonds kleurt de kamer mee.
- **Een screen dat je sleept** blijft staan waar je het losliet, tot Home
  Assistant de nieuwe stand meldt; voorheen sprong het in de app terug naar open.
- **Meters** staan niet meer in het blad van een kamer: welke sensoren meten kies
  je bij Indeling (123), en het gemiddelde staat bovenaan.
- **Vandaag op Thuis** opent de dag, **Straks** opent de assistent met de uitleg,
  en de bol onderin vraagt de assistent wat het huis nu doet.
- **Boven en onder** houdt de wand vrij van de balken van het systeem; op een
  liggende telefoon viel de onderkant weg achter de balk met de veegstreep.
- **De tijdlijn van Vandaag** volgt de breedte van zijn vak en houdt zijn hoogte;
  op een bredere wand groeide hij anders mee in de hoogte en vielen Eerder en
  Later onderin van het scherm.

---

## 130. Instellingen in zes groepen, en comfort zet je in de app

*Onderwerp: weergave · Status: deels vervangen door 321*

Gevraagd door de bewoner op 14 oktober 2026, met de schetsen
`Wand-Instellingen`, `Wand-Instellingen-Energie` en `Wand-Instellingen-Comfort`
in `design/app2`. Alles achter het tandwiel was moeilijk te vinden, omdat er
veel later bij kwam.

*Besluit:*

- **Comfort zet de bewoner in de app,** in `comfort.json` naast de dataset: per
  kamer verwarmen onder en koelen boven, per dagdeel (dag, nacht, afwezig,
  vakantie), nooit warmer dan, en voorrang; en de uren van de dagdelen.
  Voorverwarmen volgt de dag. Net als 103 en 123 over de configuratie gelegd en
  door het eigen schema; wat de app zegt, gaat voor. Anders dan die twee gaat
  het meteen in: de regeling neemt het over zolang ze dezelfde entiteiten volgt
  (`ShadowRunner.setConfig`). Er gaat niets naar Home Assistant. De deur
  `/api/comfort` vraagt een bewoner.
- **Camera's:** heeft een camera eigen beelden van zijn merk, dan geen beeld
  via een tweede koppeling zoals de Synology; dat gaf hier geen beeld.
- **Instellingen in zes groepen:** Je huis, Comfort, Energie, Regeling,
  Functies, en App en toegang. Bovenaan wat er nog mist, met een knop er direct
  naartoe (een stroomprijs, een zekering, apparaten zonder kamer), en een
  zoekveld. Elke groep heeft één opbouw: links de delen met hun stand, in het
  midden het gekozen deel, rechts waarvoor het nodig is en waar je het vindt.
  Wat je verandert, wordt meteen bewaard; er is geen opslaan-knop meer.
- **Energie** voegt Zon en aansluiting en Meters en prijzen samen: het contract
  en de prijzen stonden op twee pagina's. De oude adressen sturen door.
  Apparaten op zon staan bij **Regeling**, met wie wat regelt. Inloggen, je
  gegevens en de versie staan bij **App en toegang**.
- **Weg of verplaatst:** "Wat het huis al weet" (nu Leert nog bij Wat je huis
  kan), Comfort per kamer als alleen-lezen lijst, het weer van Buienradar als
  eerste keuze (Open-Meteo voorop, de rest onder "Andere bron"), en knoppen
  voor licht en screens die de installatie niet toestaat.
- **Wat je huis kan** toont elke functie, voor elk huis, met een stand: Werkt,
  Kijkt mee (tot het zelf regelt, besluit 64), Leert nog, Vul in (een instelling
  mist), Staat uit, of wat er nodig is (een batterij, een laadpaal, een ander
  contract). Een tik geeft het blad: wat het is, wat het nu doet, hoe en
  wanneer het werkt. "Haal er meer uit" rekent met de eigen meters, zoals wat
  een thuisbatterij vanaf 2027 oplevert; een schatting, geen belofte. Er staat
  niets in over wat er in Smart Climate nog moet komen.

---

## 131. Versie 0.9.0, één naam per kamer, en wat na een grondige test niet klopte

*Onderwerp: weergave · Status: geldig*

Gevraagd door de bewoner op 14 oktober 2026, na een grondige test, met de
schetsen `Wand-Huis-kan`, `Wand-Indeling-Warmte`, `Wand-Instellingen-Comfort`,
`Wand-Meldingen`, `Wand-Gevoel`, `Wand-Inrichten`, `Wand-Film` en
`Wand-Rondleiding` in `design/app2`. Die schetsen horen bij dit besluit en de
volgende (verwarmen en koelen per kamer, voorrang per seizoen, meldingen,
inrichten in één keer); dit besluit is het eerste deel: wat nu niet klopt.

*Besluit:*

- **Een versienummer:** 0.9.0. Het eerste getal gaat omhoog bij een grote stap
  (1.0 is de dag dat het huis zelf regelt, besluit 64), het tweede bij iets
  nieuws, het derde bij een reparatie. De bron is `backend/src/version.ts`, met
  per versie wat er nieuw is in gewone taal; een test houdt de nummers van de
  dienst en de weergave gelijk. `/api/health` en het nieuwe `/api/versie`
  geven het nummer, en of Smart Climate als add-on draait of op een eigen
  server. App en toegang toont het met "Wat is er nieuw". Elke versie krijgt
  in git een markering `v<nummer>`.
- **Eén naam per kamer:** wat de app laat zien, heet zoals in de indeling. Een
  zone krijgt de naam van de kamer die hem regelt, een apparaat de naam die de
  bewoner het in Indeling gaf, en de zones staan in de volgorde van het huis
  (`withLayoutNames`). Alleen voor de app; de regeling rekent met de id's. In
  een zin krijgt een gewoon kamerwoord "de" ("de zolder"), een eigen naam niet
  ("Beneden"); een apparaat houdt "de" ("de Nest").
- **De etages:** naast elkaar van beneden naar boven, buiten achteraan; onder
  elkaar zoals het huis staat, de zolder boven.
- **De airco in de tekening** op ware grootte (zo'n 90 bij 30 centimeter), hoog
  onder het plafond en nooit voor het raam. Past hij niet naast het raam, dan
  hangt hij aan de zijmuur. Een test bewaakt het raam.
- **Comfort:** per dagdeel een schakelaar voor verwarmen en een voor koelen. Het
  kruisje om uit te zetten werkte wel, maar viel niet op.
- **Batterijen en filters** zijn altijd te bekijken, ook als niets bijna leeg
  is: `thuis.html#batterijen`, vanuit Wat je huis kan en het zoekveld. Bijna
  leeg staat daar in zacht oranje, niet als fout.
- **Grafieken:** een label bij het laatste punt staat links als het rechts
  buiten de grafiek valt (bij de assistent), en de verwachting in Vandaag ook.
- **Teksten voor elk huis:** geen NAS, geen omgevingsvariabelen, geen manier
  van uitrollen in de app. Een test leest de pagina's en bewaakt het.
- **Kleiner:** een apparaat zonder verbinding heet "geen verbinding" in plaats
  van "onbekend", een uitstelbaar apparaat dat nog niets meldde "meldt nog
  niets"; Inrichten telt welkom en klaar niet meer mee als stap.
- **Niet veranderd:** de zin op Thuis eindigt met een punt; op een scherm met
  weinig pixels leek die op een komma, tegen de g van "nodig" aan.

---

## 132. Verwarmen en koelen per kamer, op zon, en waar het werkt

*Onderwerp: kern en regeling · Status: geldig*

Gevraagd door de bewoner op 14 oktober 2026, met de schetsen
`Wand-Indeling-Warmte` en `Wand-Huis-kan` in `design/app2`. Een kamer met een
radiator, elektrische vloerverwarming of een infraroodpaneel was nergens in te
stellen, en Wat je huis kan zei "werkt" bij iets dat in één van zes kamers
werkte.

*Besluit:*

- **Per kamer, bij Indeling, onder Verwarmen en koelen:** wat er hangt
  (radiator, vloerverwarming op water of elektrisch, infraroodpaneel,
  elektrische kachel, airco; meer tegelijk als ze samen aangaan), hoe het
  aangaat (thermostaat, slimme radiatorknop, slimme stekker of module, met de
  hand), en welk apparaat het schakelt. Een vermogen alleen bij elektrisch dat
  slim aangaat; met de hand heeft een vermogen of aansluiting geen zin, daar
  staat een idee. Wat Home Assistant al kent (airco, radiatorknop, thermostaat),
  staat er als gevonden; een thermostaat vraagt wat eraan hangt. Bewaard in de
  indeling (`bronnen` per kamer); een apparaat dat het huis niet meer kent,
  valt weg, zodat bewaren blijft werken.
- **Op zon:** een elektrische bron met een vermogen, geschakeld door een
  apparaat van de regeling in die kamer, mag opwarmen op zon als de bewoner
  dat aanzet. Over de configuratie gelegd (`withHeatSources`): het apparaat
  krijgt `onSurplus` en zijn vermogen, de zone buffert 1 graad boven het doel.
  In de kern mag `pv-surplus` een primary met `onSurplus` doorladen zoals een
  assist, en zet comfort hem niet uit als de kamer tevreden is (anders kwam de
  zon er nooit aan); wil niemand hem, dan bouwt de arbiter hem af. Zonder de
  vlag verandert er niets, en een test houdt dat vast. Een primary met
  `onSurplus` moet een vermogen hebben, net als een assist. De regeling neemt
  het meteen over na het bewaren van de indeling. Er gaat niets naar Home
  Assistant; het blijft meekijken tot stap B.
- **Wat je huis kan zegt waar het werkt:** "in Beneden en Zolder", niet hoeveel
  er ontbreekt; meer dan drie kamers wordt "in 5 kamers". Het blad toont per
  kamer wat er werkt, en een idee als er iets bij kan. Geen tellers, geen rood.
- **Haal er meer uit:** de drie beste ideeën, de grootste winst eerst: wat het
  huis al kan maar uit staat (een bron op zon), dan wat je meters uitrekenen
  (een thuisbatterij), dan wat te koop is (een slimme stekker, sensoren in
  kamers zonder meting). Een bedrag alleen als de eigen meters het uitrekenen.
- **De tekening:** een thermostaat met vloerverwarming eraan tekent de vloer,
  niet een radiator.
- **Versie 0.10.0.**
- **Zoeken bij Instellingen** (0.10.1) zoekt op losse woorden, het begin of een
  deel van een woord, zonder accenten en meervoud, en vindt ook de kamers en
  apparaten van het huis en alles uit Wat je huis kan. "Batterij" vond eerst
  niets.

---

## 133. Comfort zegt wanneer en waarmee: aan en uit, zon en net

*Onderwerp: weergave · Status: geldig*

Gevraagd door de bewoner op 15 oktober 2026, met de schetsen
`Wand-Comfort-Regels` en `Comfort-Tel` in `design/app2`. De schakelaars waren
niet mooi, en nergens stond wanneer verwarmen of koelen stopt, of dat het op
zon of van het net gebeurt.

*Besluit:*

- **Per dagdeel twee regels,** verwarmen en koelen, met een kleinere
  schakelaar rechts. Wanneer het aan- en uitgaat staat er pas na een tik op
  de regel: verwarmen aan onder doel min `onDelta`, uit bij doel plus
  `offDelta` (de hysterese van de zone, besluit 39); op zon tot doel plus de
  buffer; koelen op zon al vanaf doel min de buffer, van het net pas boven
  nooit warmer dan. 's Nachts en op vakantie niet op zon, net als in
  `pv-surplus`. De woorden noemen geen cv: het apparaat verschilt per huis.
- **Op de balk** een geel gestreept stuk met een zonnetje: tot waar het op zon
  mag.
- **Zon en net, per kamer:** "Op zon mag het" niet, een halve, een of twee
  graden verder dan het doel (de buffer van de zone, `opZonC` in
  `comfort.json`); alleen als er een apparaat is dat op zon mag. "Koelen van
  het net": nooit, of boven een temperatuur; dat is het oude nooit warmer dan,
  in woorden die zeggen wat het doet. Verwarmen doet het hoofdapparaat altijd.
- **Per kamer alleen overdag en 's nachts;** afwezig en vakantie hebben hun
  eigen deel met een keuze per kamer. Zo past een kamer op de wand zonder te
  scrollen.
- **De volgorde verschuift:** voorrang per seizoen, Klaar om en Hoe voelt het
  worden besluit 134.
- **Versie 0.11.0.**
- **Wat is er nieuw** (0.11.1): per versie verdeeld in nieuw, beter en opgelost;
  alleen de nieuwste staat open, de rest is ingeklapt, en de app laat hooguit
  tien versies terug zien.
- **Een nieuwe versie laadt vanzelf** (0.11.2): een app op de telefoon bleef
  open staan met de pagina van toen, en zocht daarom nog met het oude zoeken.
  Elke pagina kijkt bij openen en elke tien minuten welke versie draait; is
  die anders, dan laadt hij opnieuw, nooit terwijl je typt.

---

## 134. Voorrang per richting, en Hoe voelt het met een antwoord

*Onderwerp: kern en regeling · Status: geldig*

Gevraagd door de bewoner op 14 oktober 2026, met de schetsen
`Wand-Instellingen-Comfort` (#voorrang) en `Wand-Gevoel` in `design/app2`.
Voorrang was één getal per kamer, voor koelen en verwarmen samen. En "Hoe
voelt de woonkamer nu" deed niets zichtbaars: zonder inlog stuurde de knop
naar het inloggen, met inlog verscheen er alleen "Genoteerd".

*Besluit:*

- **Voorrang per richting:** een zone kan `priorityByAction` hebben, een
  voorrang bij verwarmen en een bij koelen; weg is `priority`. De arbiter
  ordent een voorstel op de voorrang van zijn richting (`zonePriorityFor`).
  Zonder het veld verandert er niets. In de app is Voorrang een eigen deel van
  Comfort met twee lijsten, elk met omhoog en omlaag, en een voorstel: koelen
  hoog in huis eerst, verwarmen laag in huis eerst. Alleen kamers die het
  kunnen. Bewaard in `comfort.json` als `voorrang`, de plek in de lijst wordt
  de voorrang. De keuze per kamer (eerst, daarna, laatst) is weg uit de app.
- **Hoe voelt het mag zonder inlog** (`/api/gevoel` vraagt geen bewoner meer):
  het verandert niets aan het huis, en het wandscherm is waar je het tikt. Het
  blijft een eigen bestand met vaste woorden en een grens op het tempo (84).
  Een voorstel overnemen in Comfort vraagt wel een inlog.
- **Bij elke tik** bewaart de dienst de temperatuur van de zone en het dagdeel
  van dat moment (`c`, `dagdeel`), niet wat de pagina stuurt. `/api/gevoel`
  geeft tot acht weken terug.
- **Na een tik een antwoord:** wat het huis noteerde en wat het nu doet. Drie
  keer hetzelfde in twee weken, in hetzelfde dagdeel (overdag of 's nachts),
  geeft een voorstel voor Comfort: een halve graad warmer of koeler, met
  "Ja" en "Nee, alleen nu".
- **Wat het huis leerde,** vanaf acht tikken met een temperatuur waarvan drie
  goed: elke tik als stip op de temperatuur van toen, en tussen welke
  temperaturen het goed voelde.
- **Kiezen welke kamer** op Thuis, en dezelfde knoppen op de kamerpagina.
- **Klaar om** (een kamer koel om 22:00) wacht op het thermisch model (stap D):
  hoe vroeg het moet beginnen, is wat dat model leert. De schets ligt klaar.
- **Versie 0.12.0.**

---

## 135. Tot 1 november vrijgeven op de eigen pc

*Onderwerp: uitrol en beheer · Status: vervangen door 152*

Op 15 oktober 2026 waren de minuten van GitHub Actions voor deze maand op;
vanaf 1 november zijn ze er weer. Zonder CI schoof `stable` niet meer mee en
kreeg de NAS niets nieuws (besluit 54).

*Besluit:*

- **Tot 1 november draait de CI alleen met de hand** (`workflow_dispatch`).
  Een push naar main kost dan geen minuten.
- **Vrijgeven met `tools/vrijgeven.sh`** op de eigen pc: dezelfde stappen als
  de CI, in dezelfde volgorde (typecheck, lint, tests, build, de weergave, de
  pagina in een browser, deploy.sh), plus de index van de besluiten. Het image
  zoals de NAS het bouwt, met alleen de mappen van de NAS: met Docker als die
  draait, anders zonder (typecheck en build in een kopie met alleen die
  mappen, met de pakketten van hier gekoppeld, niets gedownload). ShellCheck
  alleen als `deploy/` of `addon/` veranderde; staat hij er dan niet, dan geen
  vrijgave. Pas als alles goed is, schuift `stable` vooruit, alleen vooruit.
- **Vanaf 1 november** weer bij elke push via GitHub: de trigger `push` terug
  in `ci.yml`. Het script blijft voor als het nog eens nodig is.

---

## 136. Meldingen in de app

*Onderwerp: weergave · Status: geldig*

Gevraagd door de bewoner op 14 oktober 2026, met de schets `Wand-Meldingen` in
`design/app2`. Er was geen plek waar de app zei dat er iets nieuws was, of
dat iets niet meer werkte. Besluit 79 zegt wat later een pushmelding krijgt;
dit is de lijst in de app zelf.

*Besluit:*

- **Een bel in het menu,** boven het tandwiel, op elke pagina; op de telefoon
  op Thuis naast het tandwiel. Een getal als er iets aandacht vraagt. Een tik
  opent een blad over de pagina: Vraagt aandacht, Eerder, en onderaan
  Onderhoud.
- **Wat een melding krijgt:** een apparaat dat in geen kamer staat (na tien
  minuten, met "Zet in een kamer" en "Negeer"); een apparaat in een kamer dat
  een uur onbereikbaar is, en "weer goed" als het terug is; een batterij of
  airco-filter onder de 10%; een slimme meter die een half uur niets levert.
  Ter informatie, niet in het getal: een nieuwe versie, en 10, 20 en 30
  winterdagen meegekeken.
- **Tegen te veel:** een wachttijd per soort; wat binnen een etmaal terugkomt,
  opent hetzelfde bericht weer; wat vanzelf goed komt, gaat naar Eerder en
  verdwijnt na een week; is bijna alles tegelijk weg, dan is Home Assistant
  zelf weg en komt er geen melding per apparaat.
- **Onderhoud:** alle batterijen, de leegste eerst, en de filters van de
  airco's, altijd te bekijken.
- **Wat is er nieuw:** na een update één keer een pop-up met de punten van de
  nieuwe versie (besluit 133). De eerste keer ooit niet: dan is alles nieuw.
- **Opslag:** `meldingen.json` naast de dataset, elke minuut bijgewerkt. Lezen
  kan iedereen; "Negeer" vraagt een bewoner. Er gaat niets naar Home
  Assistant. Een melding op de telefoon blijft voor later, met een eigen
  besluit over schrijven (79).
- **Versie 0.13.0.**
- **Aangevuld op 15 oktober 2026 (versie 0.14.1),** na de eerste dag gebruik:
  elke melding heeft een kruisje om hem weg te halen. Wat nog speelt, komt
  dan niet terug tot het voorbij is; wat al voorbij is, gaat uit de lijst. Dat
  vervangt "Negeer". Een melding is ook later aan te tikken: een versie opent
  weer wat er nieuw was, de rest gaat naar het apparaat. Onderhoud kleurt geel
  als er iets bijna op is, in plaats van altijd een groen vinkje. De knop van
  de pop-up heet "Oké". In de instellingen staat alleen nog een bolletje waar
  iets ontbreekt; groen voor "staat goed" viel weg, omdat het overal stond en
  niets zei.

---

## 137. Verwacht naast echt: of de zonverwachting klopte

*Onderwerp: weergave · Status: geldig*

Gevraagd door de bewoner op 15 oktober 2026, met de schets
`Wand-Vandaag-Verwacht` in `design/app2`. Nergens was terug te vinden of de
verwachte opbrengst van de panelen klopte. De dienst bewaarde het al sinds
besluit 105: per dag wat de dag ervoor werd verwacht.

*Besluit:*

- **Vandaag, bij Gisteren:** boven de grafiek wat er opgewekt is naast wat de
  dag ervoor werd verwacht, hoeveel het afweek ("+41%") en welk deel zelf
  gebruikt werd; gestippeld de verwachte lijn. Rechts "Zo klopte de
  verwachting": per dag van de afgelopen twee weken een paar balken,
  gestippeld verwacht en vol opgewekt, met hoeveel het gemiddeld ernaast zat
  en hoe het huis de verwachting daardoor bijstelt. Op de telefoon hetzelfde
  blok onder de zon.
- **Vandaag zelf:** wat er tot nu toe is, naast wat de dag ervoor voor
  vandaag werd verwacht. **Morgen:** de verwachting en de kans op zon.
- **Thuis:** in de kaart Vandaag het opgewekte naast de verwachting van de
  dag ervoor.
- **Opbrengst:** bij Je panelen verwacht naast opgewekt, opgeteld over de
  dagen van de periode waarvan een verwachting bewaard is, met hoeveel dagen
  dat zijn. Per dag, week, maand en jaar.
- **Eerlijk tellen:** alleen afgesloten dagen, en alleen dagen zonder gaten in
  het logboek; vandaag telt pas mee als hij om is.
- **Opslag:** niets nieuws. `weer-verwachting.json` bewaarde de verwachting
  al, ruim een jaar. Er gaat niets naar Home Assistant.
- **Versie 0.14.0.**

*Aangevuld in 0.263.4 (30 november 2026): de twee weken passen op de telefoon.*
Alle dagen stonden naast elkaar. Met veertien dagen liep dat op een telefoon
van 390 pixels 135 pixels buiten het vak, en werd de hele pagina te breed. Nu
staan er op de telefoon hooguit zeven dagen naast elkaar, dus twee weken in
twee rijen. Op de wand verandert niets. Afgevallen: op de telefoon alleen de
laatste week. De test vergelijkt met de echte breedte van het scherm:
`innerWidth` groeit op een telefoon mee met wat er niet past.

---

## 138. De regeling per kamer in de app

*Onderwerp: kern en regeling · Status: geldig*

Gevraagd in het plan van 14 oktober 2026 en akkoord op 15 oktober, met de
schets `Wand-Indeling-Regeling` in `design/app2`. Welk apparaat welke kamer
regelt, stond alleen in het vaste bestand. Een nieuwe gebruiker kon het in de
app nergens instellen, en de regeling nam een nieuw apparaat pas na een
herstart over. Dit is het fundament onder Inrichten en onder een openbare
versie.

*Besluit:*

- **Waar:** in Indeling, bij de kamer, bij Verwarmen en koelen. Per
  klimaatapparaat een regel "De regeling" met drie keuzes: **Houdt op
  temperatuur** (verwarmt of koelt tot het doel bij Comfort, ook van het net),
  **Helpt op zon** (springt bij als er eigen zon over is; van het net alleen
  als Comfort dat zegt) en **Alleen kijken** (het huis volgt het, maar regelt
  het niet). Bovenaan staat waarmee de kamer meet, met een tik naar Meten met.
- **Iets toevoegen** uit Home Assistant zet het apparaat in de kamer, met de
  drie keuzes en hun uitleg. De app stelt voor: een airco helpt op zon, de
  eerste verwarming houdt de kamer op temperatuur, een tweede regelaar in
  dezelfde kamer kijkt alleen (twee regelaars kunnen elkaar tegenwerken).
- **Wat de app zelf invult:** wat het apparaat kan en tussen welke graden,
  uit Home Assistant; de stroommeter van hetzelfde apparaat als die er is;
  anders voor een airco 1000 W. Hoe snel het aan en uit mag, krijgt een
  veilige waarde per soort (een airco 15 minuten aan, 5 rust) en staat niet
  in de app. Zonder eigen sensor meet een kamer met het apparaat zelf.
- **Een kamer die voor het eerst meedoet** krijgt een eigen zone met veilige
  doelen; Comfort zet daarna de temperaturen. Doelen die geen apparaat meer
  kan halen, schuiven binnen het bereik, zodat bewaren altijd lukt.
- **De overstap:** bij de eerste start zet de dienst wat het bestand per zone
  zegt eenmalig om in rollen bij de kamer (de Nest houdt op temperatuur, de
  airco's helpen op zon, de thermostaat van de badkamer houdt op
  temperatuur). Daarna is de app de plek; het bestand houdt wat de app nog
  niet kent.
- **Meteen:** de regeling neemt een nieuw apparaat of een andere sensor over
  zonder herstart. Ze volgt dan andere entiteiten, en het logboek krijgt hun
  beginstand voor de replay.
- **Overzicht:** bij Instellingen › Regeling › Klimaat per kamer wat er
  regelt, en welke kamers nog niet meedoen, met een tik naar de kamer.
- **Grens:** alles kijkt mee tot stap B (besluit 64). Er gaat niets naar Home
  Assistant.
- **Versie 0.15.0.**

---

## 139. Inrichten in één keer, het filmpje en de rondleiding

*Onderwerp: configuratie en onboarding · Status: geldig*

Gevraagd in het plan van 14 oktober 2026, met de schetsen `Wand-Inrichten`,
`Wand-Film` en `Wand-Rondleiding` in `design/app2`; akkoord met "Ook later te
openen", "Met de echte cijfers", "Met geluid" en "Iedereen de eerste keer".
Inrichten (besluit 114) stuurde je naar zes pagina's met een balk ertussen; dat
voelde als instellingen, niet als je huis neerzetten.

*Besluit:*

- **Eén pagina, over het hele scherm, zonder menu.** Bovenaan vijf stappen
  (Je huis, Apparaten, Verwarmen en koelen, Comfort, Zon en energie), links
  het huis dat meegroeit, rechts één vraag. Een stap met een vinkje is af,
  gezien aan wat de dienst zegt, niet aan wat er geklikt is.
- **Wat Home Assistant al weet, staat klaar.** Je huis: de ruimtes per
  etage, om te hernoemen, te verplaatsen of aan te vullen; "Klopt" maakt het
  voorstel de eigen indeling. Apparaten: wat nog los staat, met de kamer die
  Home Assistant voorstelt. Verwarmen en koelen: per kamer de apparaten met de
  drie keuzes van besluit 138, en iets toevoegen uit Home Assistant. Comfort:
  één keer voor het hele huis (verwarmen onder, koelen boven, de nacht, de
  dag). Zon en energie: de panelen, de hoofdzekering, de meters, de
  stroomprijs en de verwarming.
- **Meteen bewaard,** langs dezelfde deuren als bij Instellingen. Er komt in
  de dienst niets nieuws bij.
- **Overslaan kan altijd.** Bij Klaar staat wat nog openstaat, met een tik
  erheen; Inrichten blijft te openen bij Instellingen.
- De balk tussen de pagina's van besluit 114 is weg.
- **Versie 0.16.0.**
- **Het filmpje (versie 0.17.0):** bij Klaar, en daarna te openen. Geen
  videobestand: het eigen huis, getekend door de app, in vier beelden van
  samen een minuut (de nacht, de middag met zon, de avond, elke dag een
  beetje slimmer). De cijfers zijn echt: hoeveel kamers en apparaten, wat het
  dak gisteren leverde, hoe vaak het huis vandaag zei waarom, en hoeveel
  winterdagen er al zijn. Het geluid maakt de browser zelf, een zacht akkoord
  per beeld; uit te zetten, en de keuze blijft. Pauzeren en overslaan kan
  altijd; wie minder beweging wil, krijgt de beelden zonder beweging.
- **Gewone woorden (15 oktober):** "verwarmen" in plaats van het kale werkwoord, en een
  test die het bewaakt. Gewone kamernamen krijgen weer "de" ("de badkamer"):
  een onzichtbaar stuurteken in de regel daarvoor hield dat sinds besluit 131
  tegen.
- **De rondleiding (versie 0.18.0):** zeven stops op de echte pagina's (Thuis
  vier keer, Vandaag, Opbrengst, en de bel en het tandwiel), dan Klaar, met
  het filmpje nog eens als je wilt. Het scherm wordt donker en licht op waar
  het om gaat; de kaart staat ernaast, op de telefoon over de breedte. Na het
  filmpje of Overslaan bij Inrichten, en de eerste keer op Thuis, komt hij
  vanzelf; daarna achter het vraagteken op Thuis. Overslaan en Escape kunnen
  altijd. Waar hij is, onthoudt het tabblad, zodat hij over de pagina's
  loopt; of hij gezien is, onthoudt de browser. Hij vervangt de rondleiding
  van drie stappen op Thuis.

---

## 140. Vandaag is de tijd, Apparaten is het nu

*Onderwerp: weergave · Status: geldig*

Gevraagd door de bewoner op 15 oktober 2026, met de schets
`Wand-Apparaten-Nu` in `design/app2`. Vandaag en Apparaten leken op elkaar:
allebei de zon van de dag met daaronder per apparaat wanneer het draaide.

*Besluit:*

- **Vandaag is de tijd:** het verhaal van de dag. De zon, de temperatuur van
  elke kamer met een regeling (eerst stonden er hooguit twee), wanneer iets
  draaide en waarom, en bij Gisteren of de verwachting klopte.
- **Apparaten is het nu:** per apparaat een kaart. Wat het nu doet, wat het
  nu vraagt in kW, wat het vandaag gebruikte en welk deel op eigen zon. Een
  apparaat zonder stroommeter zegt hoe lang het vandaag aan stond, geen
  geschatte kWh. De rol bij de regeling en het filter staan erbij. Wat nu
  iets doet, staat bovenaan. Een tik opent het apparaat in zijn kamer.
- **De grafiek van de dag op Apparaten is weg;** die staat bij Vandaag. De
  verdeling van de stroom van nu blijft onderaan.
- **Het verbruik per apparaat** komt van de kWh-meter van hetzelfde apparaat
  in Home Assistant, dezelfde als bij Opbrengst; het vermogen van nu van de
  stroommeter erbij.
- **Batterijen bij de kamer (versie 0.18.1):** een schakelaar of sensor met
  een batterij is in Home Assistant een apparaat apart. De kamer toont hem nu,
  een schakelaar bij Licht en een sensor onder Sensoren, oranje als hij bijna
  leeg is; een melding brengt je er met een tik heen en licht hem op.
- **Versie 0.19.0.**
- **Thuis, aangevuld op 15 oktober (versie 0.19.1):** een begroeting naar de
  tijd van de dag boven de kop. Onderhoud staat bovenin als een sleutel, alleen
  als er een batterij of filter bijna op is; een tik klapt hem open met wat er
  te doen is en Bekijk. De vraagbalk van de assistent staat alleen nog onder
  het huis, zodat de kaarten rechts tot onderaan lopen. Het getal bij de bel
  telt alleen wat je nog niet zag: open je de meldingen, dan verdwijnt het; de
  melding zelf blijft staan tot hij opgelost of weggehaald is.

---

## 141. De assistent als gesprek, met een stem

*Onderwerp: weergave · Status: geldig*

Gevraagd door de bewoner op 15 oktober 2026, met de schets
`Wand-Assistent-Gesprek` in `design/app2`: de pagina waar de visie ligt, met
het gevoel van een assistent die er is, maar lokaal en alleen uit de eigen
gegevens. Dit is het begin; "Hé huis" komt later.

*Besluit:*

- **Het huis praat zelf,** in de ik-vorm (de assistent mag "ik" zeggen). Het
  begroet je naar de tijd van de dag en vraagt waarmee het kan helpen; na een
  antwoord vraagt het of het nog iets kan doen, met drie vervolgvragen die bij
  dat antwoord horen en "Nee, dank je".
- **Vragen die nu ergens over gaan,** uit wat het huis meet: een kamer die op
  zon wacht ("Waarom wacht de wasruimte?", met "0,5 van de 0,8 kW zon"), een
  kamer die koelt of verwarmt, de zon, de dag en de temperatuur. Geen vaste
  lijst meer met "Waarom de beneden?".
- **Twee nieuwe vragen:** "Wat deed je vandaag?" (hoe vaak het huis iets
  besloot, wat het zou laten draaien, wat echt aan stond, wat het dak
  leverde) en "Hoe warm is het overal?". De zon en straks noemen nu ook wat
  er volgens het weer nog komt. "Waarom wacht…" zegt nu ook wat er op zon nog
  zou gebeuren en waarom dat niet kan. Elk getal heeft nog steeds een bron
  (besluit 88); de test daarvan dekt de nieuwe vragen.
- **De stem is Piper,** lokaal in Home Assistant. De dienst vraagt Home
  Assistant om het geluid van een zin (`/api/tts_get_url`) en geeft het door
  (`/api/stem`). Dat is geen schakelen: er verandert niets in het huis en er
  gaat niets naar buiten. Een stem uit de cloud kiest de app nooit. Zonder
  Piper: een Nederlandse stem van het apparaat zelf, en anders alleen tekst.
  Hardop kan pas na een tik; dat bepaalt de browser. Voorlezen staat aan en
  is uit te zetten.
- **Het effect:** de bol krijgt stralen die meeslaan op de echte stem; de
  woorden komen mee terwijl het huis praat, getallen in zonnekleur; de kamer
  waar het over gaat licht op in het huis, bij de zon de panelen. Tikken
  stopt het praten. Wie minder beweging wil, krijgt geen stralen.
- **Eén antwoord tegelijk,** groot; eerdere vragen staan klein bovenaan om
  terug te halen.
- **Luisteren** ("Hé huis") komt pas met Whisper en een wekwoord in Home
  Assistant. De luisterfunctie van de browser stuurt je stem naar buiten;
  die gebruikt de app niet. De microfoon staat er pas als hij iets doet
  (besluit 142).
- **Versie 0.20.0.**
- **Beweging (versie 0.20.1):** een bewegingsmelder hoort bij de meter van
  hetzelfde apparaat. De kamer toont onder Sensoren wat hij meet, zijn
  batterij, en "Beweging, nu" met een zachte golf, of wanneer hij het laatst
  iets zag; in het huis dijen twee ringen uit over de vloer van die kamer.
  De kamer kijkt elke vijf seconden, Thuis elke vijftien, alleen als de
  pagina in beeld is. Alleen kijken: er wordt niets geschakeld.
- **Nederlands (versie 0.20.2):** zonder taal koos Piper zijn eerste stem, en
  die was Engels. De dienst vraagt Home Assistant nu welke talen en stemmen
  Piper heeft (`tts/engine/list` en `tts/engine/voices`, twee leesvragen op de
  vaste lijst) en geeft Nederlands en een Nederlandse stem mee. Heeft Piper
  geen Nederlands, dan spreekt het apparaat zelf, en anders alleen tekst.

## 142. Een kwaliteitsronde: een kamer doet mee met een andere, en de assistent klinkt als een mens

*Onderwerp: weergave · Status: geldig*

Op 15 oktober 2026 vroeg de bewoner om een grondige controle van de hele app:
dode en dubbele code, teksten die als een machine klinken, elk scherm op de
wand en de telefoon, en hoe goed de voorspellingen zijn. Het rapport staat als
pagina bij de bewoner. Vijf punten had hij zelf al gevonden; die zitten erin.

*Besluit:*

- **Meedoen met een andere kamer.** "Geregeld als" bij een kamer verhuisde de
  regeling van een andere kamer, in plaats van ze te delen. Zo nam de
  slaapkamer op zolder de zone van de wasruimte over; de wasruimte kreeg een
  nieuwe zone (`zolder-2`) met het standaardcomfort (20 tot 24° in plaats van
  18 tot 22,5°), de lijn op Vandaag stopte, en de dienst weigerde daarna elke
  wijziging in de indeling, want de slaapkamer wees naar een zone die er niet
  meer was. Nu kiest een kamer "Doet mee met …" (`meedoenMet` in de
  indeling): de regeling van die kamer houdt hem mee op temperatuur, een
  thermometer in de kamer telt mee in het gemiddelde, en de kamer toont de
  stand en de temperatuur van die regeling. Een zone die er niet meer is, valt
  los in plaats van alles te blokkeren. Het herstel draait de oude schade
  terug: de kamer met de apparaten krijgt zijn oude zone en comfort terug, en
  de andere doet mee. De dienst doet dat bij het starten één keer met wat er
  al bewaard staat.
- **De assistent klinkt als een mens.** Eerst het antwoord, dan hooguit twee
  zinnen met wat er speelt, warm en met de cijfers die het huis heeft. "Ik
  kijk nog alleen mee" zegt hij alleen als je vraagt wat hij doet; "In
  werkelijkheid staat…" is "Nu staat…". Zon noemt de verwachting van
  vanochtend en hoeveel je zelf gebruikte; 's avonds wat morgen van je dak
  komt.
- **Uitspraak:** wat Piper krijgt, gaat eerst door uitspraakregels
  (`uitspraak.ts`): kilowattuur en kilowatt voluit, een tijd zoals je hem
  zegt ("kwart voor twee"), graden, procent, euro en cent, en "airco" zoals
  het klinkt. Op het scherm blijft "13:45" staan. Het antwoord krijgt de
  gesproken versie mee, voor de stem van het apparaat.
- **Geluid na een tik op Thuis:** een vraag uit het adres probeert meteen te
  spreken. Weigert de browser, dan staat er "Tik om te horen". Web Audio
  (voor de stralen) gaat alleen mee als de browser hem al toestaat; anders
  zou die het geluid inslikken.
- **Twee nieuwe vragen:** het weer en de zon van morgen, en wat de apparaten
  met een eigen meter deze maand kostten (alleen wat van het net kwam).
  "Gaat het morgen regenen?" ging eerst over de nachtstand. "Hoe" alleen
  maakt een vraag niet meer tot een vraag over de app: "hoe wordt het weer"
  gaat over het huis.
- **Opbrengst telt op:** liep de zonnemeter in een uur achter op de meter van
  het net, dan viel dat verschil weg en was zelf gebruikt te hoog (125 kWh
  opgewekt, maar 127 in het stroomschema). Het tekort schuift nu door naar
  het volgende uur.
- **Vandaag:** aan, wachten, aan van hetzelfde apparaat binnen een half uur is
  één regel ("verwarmde met de zon mee, 2 keer gestart"); een tik toont de
  losse momenten. Na zonsondergang staat er dat de zon onder is, met de
  verwachting voor morgen. Bij Morgen staat wanneer de meeste zon komt.
- **Geen beloftes op het scherm:** de zinnen over het thermisch model, de
  microfoon die niets deed, en "de app bepaalt de richting van de panelen
  zelf" zijn weg of eerlijk gemaakt.
- **Kleine fouten:** een afgeknipte zin bij Apparaten, het doel dat er twee
  keer stond, de naam van een kamer zonder thermometer die scheef stond, de
  maan die op de telefoon over de tekst viel, "beeld 60 tellen", "Ingelogd:
  niet ingelogd", en een onduidelijke zin bij de meters.
- **Opruimen (5S):** weg zijn twee lege doorverwijspagina's, een ongebruikt
  bestand in de configuratie en vier ongebruikte stijlregels. Eén keer in
  plaats van twee: een state lezen (live en bij het terugspelen), "wanneer
  was dat", en de apparaten van een kamer opzoeken. Een tekstcontrole die
  door een onzichtbaar teken nooit iets vond, werkt weer. Het huis tekenen
  staat nog op vijf plekken; dat wordt één bij het nieuwe huis.
- **Versie 0.21.0.**

## 143. Comfort uit de app gaat voor de oude helpers, en het huis zoals het is

*Onderwerp: configuratie en onboarding · Status: geldig*

Bij de kwaliteitsronde (besluit 142) bleek dat de regeling beneden rekende met
20 tot 22° en in de wasruimte met 20°, terwijl Comfort in de app 18 tot 22,5°
liet zien. Tijdens het meekijken leest de regeling de doelen live uit de
helpers van het oude systeem (`migration.setpoints`, besluit 31), en die
wonnen van de app. Daar was nooit over besloten. De bewoner koos op
16 oktober 2026: de app wint.

*Besluit:*

- **Comfort uit de app gaat voor.** Een kamer met comfort uit de app rekent
  met dat comfort; de helpers van het oude systeem tellen alleen nog voor een
  kamer die in de app niet is ingesteld. De vergelijking met de oude regeling
  is voor die kamers daardoor iets minder een-op-een; dat weegt minder dan dat
  wat je instelt ook geldt.
- **Het huis zoals het is** (schets `Wand-Huis-Nieuw`): een voordeur in de
  hal, half open, met de deurbel ernaast die oplicht bij beweging; het pad
  loopt naar de deur. De meterkast hangt in de hal naast de deur, en de kabel
  van het net komt aan de straat het perceel in. De camera van de oprit staat
  op een paal naast het huis, met een warme bundel als de schijnwerper aan is
  en een koele met een ring als hij beweging ziet. De buitenunits staan op
  ware grootte tegen de zijgevel, één per airco, de tweede op een steun, los
  van het zonnescherm. De tuin is gras, met een terras onder het zonnescherm
  en de border als lage lampjes in hun kleur. Witgoed staat op ware grootte,
  en de naam van een kamer past binnen zijn muren.
- **Eén opbouw van de tekening** (`huismodel.tekening`) voor Thuis, de
  assistent, Inrichten en Wat je huis kan; de film volgt bij de nieuwe film.
- **De kosten noemen het apparaat** zoals de app het noemt, niet zijn meter.
- **De stem van het apparaat** die meteen faalt, stopt het antwoord niet meer:
  dan komen de woorden in leestempo.
- **De download van je gegevens** heeft nu ook het weer per uur zoals het
  verwacht werd, en de zon per kwartier, zonder ligging: om de zonverwachting
  per uur na te rekenen (rapport, besluit 142).
- **Versie 0.22.0.**

## 144. Na Inrichten is de app af, een film van twintig tellen, en een rondleiding langs alles

*Onderwerp: configuratie en onboarding · Status: geldig*

Het kwaliteitsrapport (besluit 142) vond dat Inrichten stappen oversloeg, dat
de film traag was en vooral liet zien wat er in het huis staat, en dat de
rondleiding alleen op Thuis, Vandaag en Opbrengst kwam. Schetsen:
`Wand-Inrichten-Compleet` en `Wand-Film-Trailer` in `design/app2`.

*Besluit:*

- **Inrichten in hoofdstukken.** Bovenaan staan de hoofdstukken, met per
  hoofdstuk stipjes voor de kleine stappen, zodat de balk rustig blijft: je
  huis (kamers, buiten), apparaten (per kamer, meten met), klimaat (wat elk
  apparaat doet, comfort), energie (panelen, zekering, prijzen en meters) en
  gemak (licht en camera's, de wand). Daarna Klaar met de film. Nieuw zijn
  buiten (wat elke buitenruimte is, met de auto en het tuinhuis, besluit 109),
  meten met (besluit 123), meedoen met een andere kamer bij een kamer zonder
  eigen apparaat (besluit 142), de zekering als eigen stap, het daltarief en
  de meters overnemen uit het Energie-dashboard, licht, screens en camera's
  (besluit 130), en de wand die één keer inlogt. Elke stap staat al ingevuld
  met wat Home Assistant weet, gaat langs dezelfde deuren als Instellingen,
  en kan later.
- **De film is een trailer:** zeven beelden van drie tellen op een beat van
  120 per minuut uit de browser zelf, samen zo'n twintig seconden. Elk beeld
  één ding dat de app echt doet, met een groot getal uit je eigen huis:
  gisteren van je dak, je kamers en apparaten, je dak op zijn best, de zon van
  morgen, hoe warm een kamer nu is, de assistent, en hoeveel van je stroom van
  je eigen dak kwam. Een beeld zonder zijn cijfer valt weg; er staat nooit een
  getal dat niet uit het huis komt, en geen belofte die de app nog niet
  waarmaakt. Het huis komt uit dezelfde opbouw als Thuis
  (`huismodel.tekening`, besluit 143).
- **De rondleiding** loopt in twaalf stops langs alle tabbladen en een kamer:
  Thuis, een kamer van dichtbij, hoe voelt het, Vandaag met gisteren en
  morgen, Apparaten, Opbrengst, de assistent, de bel, het tandwiel en Wat je
  huis kan.
- **Een sensor zonder naam** in Home Assistant heet bij "meet met" naar zijn
  entiteit ("Beneden temperatuur"), niet `sensor.beneden_temperatuur`.
- **Versie 0.23.0.**

## 145. Een zone heeft een soort, en kamers en zones schuiven

*Onderwerp: configuratie en onboarding · Status: geldig*

De bewoner vond op 16 oktober 2026 bij Indeling dat een nieuwe zone geen soort
kreeg (een zithoek of keuken was niet te kiezen), dat kamers en zones niet te
verplaatsen waren, en dat een bewegingsmelder het icoon van een thermometer had.
En dat de screens aan de voorgevel (ochtendzon) en het zonnescherm aan de
achtergevel allebei "Zon op deze gevel" zeiden: de app wist niet aan welke
gevel een scherm hangt, en toonde het zodra de zon op een gevel stond.

*Besluit:*

- **Een zone heeft een soort** (`soort` in de zone, dezelfde lijst als een
  kamer, besluit 119), zoals zithoek, keuken of eethoek. Zonder keuze een
  voorstel uit de naam. De soort bepaalt de inrichting van dat deel in de
  tekening; heeft de kamer zelf geen gekozen soort, dan gaat de tekening per
  zone. Een keuken en een zithoek samen maken de kamer een woonkamer met open
  keuken, ook als hun namen dat niet zeggen.
- **Schuiven:** een zone gaat met pijlen een plek naar links of rechts in de
  kamer, en een kamer een plek naar links of rechts op zijn etage. De volgorde
  in de indeling is de volgorde in de tekening. Per zone kan ook de naam
  veranderen.
- **Een bewegingsmelder** heeft een eigen icoon en heet bij Indeling
  "bewegingsmelder", ook als hij de temperatuur meet. Die temperatuur staat
  ernaast als tekst, en de melder blijft te kiezen bij "meet met"
  (besluit 123).
- **Een scherm hangt aan een gevel** (`gevel` bij het apparaat in de
  indeling, op het id uit `geometry.facades`). Gekozen bij Indeling; anders
  een voorstel uit de naam ("achter", "terras", "voor"), en een zonnescherm
  hangt meestal aan de achterkant. Bij het scherm staat "Zon op de voorgevel"
  alleen als de zon op díe gevel staat. Weet het huis de gevel niet, dan zegt
  de app niets over zon op het scherm, in plaats van te gokken.
- **Gevel** zegt de stem met een lange e ("voorgeevel"), niet als het
  voorvoegsel ge-.
- **Versie 0.23.1.**

## 146. Inrichten zoals de schets, en de film als een dag in je huis

*Onderwerp: configuratie en onboarding · Status: geldig*

Op 16 oktober 2026 vond de bewoner dat Inrichten niet op de schets
`Wand-Inrichten-Compleet` leek, en dat de film van besluit 144 te snel ging,
geen intro en afsluiting had, en muziek die nergens op sloeg. Hij koos: de
balk en de kaart zoals de schets, met het huis links; een film van zo'n 45
seconden; een dag in je huis als verhaal; en muziek die de app zelf speelt.

*Besluit:*

- **Inrichten:** zes hoofdstukkaarten over de hele breedte, met een balkje per
  stap en wat erin zit, ook Klaar. Wat elk apparaat doet, kies je met drie
  knoppen naast elkaar (Houdt, Zon, Kijkt; zon in zijn kleur). De zekering is
  eerst 1 of 3 fasen en dan de ampère in een vak. De prijzen staan in vakken
  ("Stroom normaal … € 0,27"), met de meters in één zin eronder. De wand toont
  wat je er kunt: licht en screens, en welke camera's.
- **De film is een dag in je huis**, op 112 tellen per minuut, alles op de
  maat. Intro (vier maten): donker, de zon komt op, het huis verschijnt, met
  Smart Climate en "Dit is je huis". Dan zes beelden van twee maten (ruim vier
  seconden), van de ochtend tot de avond, die langzaam inzoomen. Het slot (vijf
  maten): de lampen gaan aan, het wordt nacht, het getal van je eigen dak, het
  logo en Begin. Het laatste beeld blijft staan tot je tikt.
- **De muziek** speelt de browser zelf, in D groot op I, V, vi, IV: een pad
  die opengaat in de intro; een opbouw met bas, kick en arpeggio; een maat
  aanloop met stijgende ruis en een roffel; een drop op het beeld van je dak
  met pompende akkoorden, een bas op de tegentel en een melodie; en een slot
  op G, A, D dat uitklinkt. Alles door een compressor. Een test neemt de
  muziek op zonder luidspreker en eist dat de opbouw voller is dan de intro en
  de drop het voluit, zonder te kraken. Als laatste schakel een zachte
  begrenzer: tot 0,8 ongemoeid, nooit boven 0,95 (versie 0.24.1; de ruis kon
  net boven het maximum uitkomen).
- **Versie 0.24.0.**

## 147. Comfort per bewoner, en inloggen voor de hele app

*Onderwerp: configuratie en onboarding · Status: geldig*

Op 16 oktober 2026 vroeg de bewoner om comfort per gebruiker die thuis is,
een instelbare hoofdgebruiker, begroeten met een eigen naam, en inloggen voor
de hele app in plaats van alleen voor bedienen. Na een plan met vier keuzes en
de schetsen `Wand-Bewoners`, `Wand-Eerste-inlog`, `Wand-Thuis-Bewoners` en
`Wand-Inloggen` koos hij: een vaste volgorde; vanzelf wisselen, met een
melding; comfort voor het hele huis; een eigen account voor de wand; en
bewoners pas na een eerste inlog, niet alles uit Home Assistant.

*Besluit:*

- **Bewoners** (`bewoners.json` naast de dataset): wie hier woont, op
  volgorde; de eerste is de hoofdgebruiker. Een bewoner komt er alleen bij door
  één keer in te loggen. Heeft het account een persoon in Home Assistant, dan
  wordt hij meteen bewoner, met die persoon als aanwezigheid als de
  configuratie hem volgt. Zonder persoon vraagt de app: woon je hier, of is dit
  een scherm? Een scherm, zoals de wand, is geen bewoner. Gasten zonder account
  tellen alleen als "iemand thuis". De naam is de voornaam uit Home Assistant
  en in de app te veranderen; er gaat niets naar Home Assistant.
- **Welk comfort geldt, in de kern** (`chooseProfile`): de configuratie krijgt
  `profiles` op volgorde, elk met zijn aanwezigheid en eigen doelen per zone.
  De eerste op de lijst die thuis is, bepaalt; is er niemand thuis, dan de
  hoofdgebruiker. Wie net thuiskwam of wegging, telt de eerste tien minuten nog
  zoals ervoor (de meting draagt nu sinds wanneer, niet "nu"). Zuiver, dus de
  schaduw en het terugspelen rekenen hetzelfde; de uitleg van elk besluit zegt
  welk profiel gold en waarom, en welke profielen thuis waren, maar niet wie
  er per uur thuis was.
- **Comfort per bewoner:** het comfort van het huis is van de hoofdgebruiker.
  Een nieuwe bewoner volgt hem, tot hij zelf iets verandert; dan krijgt hij een
  eigen comfort, met alleen de doelen en het plafond per kamer. Voorrang, op
  zon en de dagdelen blijven van het huis. Wordt een ander hoofdgebruiker, dan
  neemt de oude zijn comfort mee en brengt de nieuwe het zijne in. Aan jezelf
  mag je alles; de hoofdgebruiker en een beheerder ook aan een ander.
- **Vanzelf, met een melding:** wisselt het comfort, dan staat het één keer bij
  de bel, en op Thuis staat "Comfort van Noor" met de reden. "Toch die van
  Ricardo" houdt dat comfort vast tot er iemand thuiskomt of weggaat
  (`profileHold`); daarna ruimt de dienst het op, zodat het later niet vanzelf
  terugkomt.
- **Begroeten:** op je telefoon met je eigen naam, op een scherm met wie er
  thuis is ("Goedenavond, Noor en Matts"); de assistent net zo. Bij "Wat doe
  je nu?" zegt hij wiens comfort geldt, als het niet dat van de hoofdgebruiker
  is.
- **Inloggen voor de hele app:** elke pagina en elke vraag aan de dienst vraagt
  een inlog (besluit 99 gold alleen voor bedienen). Zonder inlog gaat een
  pagina naar `inloggen.html`: een huis als silhouet, zonder namen of getallen,
  en één knop naar Home Assistant. Open blijven het inloggen zelf, of de dienst
  draait (`/api/health`, voor de NAS) en opmaak en script. De assistent van
  Home Assistant vraagt `/api/vraag` met een eigen sleutel
  (`sleutel-assistent.txt` in de logmap), die een beheerder ziet bij
  Instellingen › Bewoners en toegang. Achter Ingress verandert er niets.
- **Waar het staat:** Instellingen › Bewoners en toegang › Bewoners, Comfort
  met wiens comfort het is, en bij Inrichten de stap "Wie woont hier?" met een
  QR-code om anderen te laten inloggen.
- **Later:** kamers met een eigenaar (een slaapkamer volgt zijn bewoner).
- **Versie 0.25.0.**
- **Een gast** (16 oktober 2026, op verzoek): iemand die in de app inlogde, zet
  de hoofdgebruiker of een beheerder op "gast". Een gast staat niet in de
  volgorde en telt nooit mee voor het comfort; hij kijkt mee, en bedient licht,
  scènes en screens alleen als zijn aanwezigheid zegt dat hij thuis is. Van een
  gast wordt niets bewaard: geen comfort, geen gevoel, geen instellingen, en
  zijn gegevens downloaden kan hij niet. Ook als hij in Home Assistant beheerder
  is. De dienst toetst het zelf, niet alleen de pagina. Gasten staan bij
  Bewoners onder Schermen en gasten, en de wand begroet ze als ze thuis zijn.
- **Reparatie (0.26.0):** na het inloggen bij Home Assistant stond je weer bij
  het inloggen. Het cookie is `SameSite=Strict`, en een doorverwijzing die
  begint op de site van Home Assistant neemt het niet mee. Nu geeft de
  terugkeer een kleine pagina die zelf verder gaat, vanaf deze site; een
  browsertest met een nagemaakt Home Assistant op een andere site (localhost
  tegen 127.0.0.1) bewaakt het. Wie vóór 0.25.0 al ingelogd was, krijgt bij de
  eerste pagina alsnog "wie ben je?". Een account met een persoon in Home
  Assistant kan op het welkom ook "Dit is een scherm" kiezen, en blijft dat. Bij
  Bewoners staan alleen accounts die in de app inlogden, niet de
  aanwezigheidsbronnen uit Home Assistant. Gast en reparatie samen: versie
  0.26.0.
- **Thuis volgens (0.27.0):** je eigen persoon in Home Assistant staat vast
  als "<naam> in Home Assistant, gekoppeld aan je account", zonder keuzelijst.
  Zonder persoon kies je onder "Welke sensor ziet of je thuis bent?" een
  sensor of persoon. Personen van een ander account, en bronnen die al bij een
  andere bewoner horen, staan er niet in; de dienst weigert ze ook.

*Aangevuld 23 oktober 2026: niet elke keer opnieuw inloggen.* Met de app los
op de telefoon (besluit 160) moest de bewoner na elk sluiten opnieuw inloggen
bij Home Assistant. De sessie zelf bleef geldig; maar Android opent een app
vanaf het startscherm alsof je van buiten komt, en dan gaat het cookie met
`SameSite=Strict` niet mee. De dienst stuurde je dan naar het inloggen. Nu
vraagt de inlogpagina eerst zelf of je al ingelogd bent: een vraag vanaf de
eigen pagina neemt het cookie wel mee, en dan gaat hij meteen door naar waar je
heen wilde (hooguit één keer per tien tellen, zodat hij nooit blijft springen).
Het cookie blijft strikt. Een browsertest bootst het na: ingelogd, en de app
geopend vanaf een andere site. Versie 0.59.9.

---

## 148. De assistent zegt het in eigen woorden, en bedient licht en schermen met een zin

*Onderwerp: weergave · Status: geldig*

Gevraagd door de bewoner op 16 oktober 2026: de vaste zinnen van de assistent
klinken houterig, en met een taalmodel komt het huis menselijker over. Hij
wilde er ook lampen en screens mee bedienen. Na de schetsen
`Wand-Assistent-Bedienen` en `Wand-Instellingen-Praten` koos hij: Gemini,
gratis, via Home Assistant; alles gaat meteen, ook schermen; het huis zegt wat
het deed, en "stop" stopt een scherm; bij een vage zin ("het is hier zo fel")
mag het huis ook meteen iets doen; het mag zelf een vervolg voorstellen; en de
kaartjes met wat er veranderde blijven.

*Besluit:*

- **Het taalmodel staat in Home Assistant, niet in de app.** De dienst vraagt
  een AI-taak van Home Assistant (`ai_task.generate_data`) om een tekst. Welk
  model dat is, en de sleutel ervan, kiest de bewoner in Home Assistant; de app
  heeft geen eigen sleutel en noemt geen merk. Zo kan een ander huis net zo
  goed een lokaal model kiezen. Het is een **zesde smalle deur** in de client
  (`allowAiTask`): alleen die ene dienst, met alleen een taaknaam, een
  opdracht, een AI-taak-entiteit en eventueel de velden van het antwoord. Er
  verandert niets in het huis; alles daarbuiten blijft werpen (besluit 15).
- **Standaard uit.** Bij Instellingen › Functies › Praten met je huis kiest de
  bewoner een AI-taak. Daar staat ook wat er naar het model gaat (de vraag als
  tekst, het vaste antwoord met zijn getallen, de namen van kamers, lampen en
  schermen) en wat niet (de stem, camerabeelden, wie er thuis is).
- **Het vaste antwoord blijft de basis.** Het model zegt het alleen anders.
  Elk getal in de nieuwe zin moet letterlijk een feit uit het vaste antwoord
  zijn (besluit 88), getallen in woorden die er niet stonden zijn niet
  toegestaan, en het blijft kort (hooguit drie zinnen). Klopt dat niet, duurt
  het langer dan vijf seconden, of is het gratis gebruik op, dan komt het
  vaste antwoord. De controle draait bij elk antwoord, niet alleen in een test.
- **Bedienen met een zin, via dezelfde deuren als de knoppen** (97, 100,
  121). De woordzoeker herkent een opdracht zelf ("licht beneden uit", "doe
  het screen dicht", "plafonnière op 40%", "stop"); alleen wat hij niet
  begrijpt, gaat naar het model, en dat kiest uit de lijst van wat de app mag
  bedienen of uit de vaste vragen. Het model roept zelf niets aan. De dienst
  toetst de keuze en geeft de pagina de opdracht; de pagina stuurt die naar
  `/api/licht`, `/api/scene` of `/api/scherm`, met dezelfde inlog, dezelfde
  regels voor een gast en dezelfde grens op het tempo. "Aan" voor een hele
  etage of het huis kan ook nu niet.
- **Alles gaat meteen.** Het huis zegt wat het deed, met een kaartje per
  apparaat ("40%, plafonnière, was 80%"). Terwijl een scherm beweegt, staan er
  twee knoppen: **Stil** stopt het praten, **Stop het screen** het scherm, en
  "stop" zeggen of typen doet dat ook.
- **Nooit met de assistent:** klimaat (tot stap B zegt hij wat hij zou doen),
  en een garagedeur, poort of deur. Die laatste zijn ook geen scherm meer in
  het huis: tot nu toe kwam elke `cover.` als scherm in de app, ook
  `cover.garagedeur`, en kon die met de schermknoppen open.
- **Via de sleutel van de assistent van Home Assistant** (147) bedient de
  dienst niets: Home Assistant heeft zijn eigen manier om lampen te schakelen.
  De eigen woorden krijgt die vraag wel.
- **Spraak** (de microfoon met Whisper in Home Assistant) is een volgende
  stap. Tot dan typ je de zin.
- **Versie 0.27.0.**
- **Reparatie (0.27.1):** "Proberen" lukte nooit. De app werkte, maar
  gemini-3.8-flash deed er 9 tot 15 seconden over, waar de assistent er drie
  wachtte, en het gratis gebruik van dat model is 20 vragen per dag. De
  assistent wacht nu vijf seconden; een snel model (flash-lite) antwoordt in
  een à twee. "Proberen" wacht tot dertig seconden, en zegt hoe lang het model
  erover deed en waarom het niet lukte. Zegt het model dat het gebruik op is,
  of dat het het te druk heeft, dan vraagt de assistent het een tijd niet:
  tot het moment dat het model noemt (hooguit een dag), twee minuten bij
  "te druk". Tot dan komt het vaste antwoord meteen, zonder te wachten.

---

## 149. Wanneer een batterij of filter een melding geeft, een scherm beheren, en een eigen comfort dat weer lukt

*Onderwerp: weergave · Status: geldig*

Gemeld door de bewoner op 16 oktober 2026, na een dag met twee bewoners: er
was geen instelling voor wanneer filters en batterijen een melding geven; een
scherm dat eenmaal was ingesteld, kon je niet meer beheren; en Noor, de
tweede bewoner, kreeg een foutmelding als ze een eigen comfort koos. Er is geen
schets voor; het volgt de opbouw van Functies en Bewoners zoals ze er al
waren.

*Besluit:*

- **Wanneer een melding** (aanvulling op besluit 136): bij Instellingen ›
  Functies › Meldingen kies je per soort, batterij en airco-filter, onder
  welk percentage er een melding komt: 5, 10, 20 of 30%, of nooit. Zonder
  keuze 10%, zoals het was. Het staat in `functies.json` (`meldingen`), net
  als de andere functies, en bewaren vraagt een beheerder. De dienst geeft de
  drempels mee in het huis (`drempels`), zodat de bel, Thuis, de kamer en
  Onderhoud dezelfde grens gebruiken; Onderhoud zegt welke grens geldt en
  linkt ernaartoe. Onderhoud toont nog steeds altijd alle batterijen en
  filters.
- **Een scherm beheren** (aanvulling op besluit 147): bij Bewoners › Schermen
  en gasten is een scherm aan te tikken. Je geeft het een andere naam (de
  naam uit Home Assistant blijft erbij staan), of haalt het weg. Weghalen maakt
  er geen bewoner van: bij de volgende pagina vraagt dat account opnieuw "woon
  je hier, of is dit een scherm?". Dat mag de hoofdgebruiker, een beheerder,
  en het scherm zelf. De dienst toetst het, niet alleen de pagina.
- **Een eigen comfort dat weer lukt** (reparatie op besluit 147): wie "Eigen"
  koos, kreeg een kopie van het comfort van het huis, met elke kamer die daar
  ooit in stond. Ging een kamer sindsdien uit de regeling (besluit 138), dan
  weigerde de controle het hele profiel: "die zone bestaat niet". Nu krijgt
  de regeling alleen de kamers die ze nu heeft; de rest blijft bewaard, voor
  als de kamer terugkomt. Dat de fout bij Noor precies deze was, is
  nagespeeld en niet op de NAS gezien; het is de enige weg die we vonden
  waarop "Eigen" kon mislukken.
- **Versie 0.28.0.**

---

## 150. Praten met je stem: de microfoon, en "Hé huis" op de wand

*Onderwerp: weergave · Status: geldig*

Gevraagd door de bewoner op 16 oktober 2026: een microfoonknop en een
wekwoord, "Hé huis". Het wekwoord is op 17 oktober op zijn eigen pc getraind
met openWakeWord en de Nederlandse Piper-stemmen (de generator van
openWakeWord en alle mls-stemmen brabbelden; nathalie, rdh, alex, pim en
ronnie zijn goed). Na de schetsen `Wand-Luisteren`, `Assistent-Tel-Microfoon`
en `Wand-Instellingen-Luisteren` koos hij: alleen de wand luistert altijd, de
telefoon met een tik; een laag over Thuis in plaats van naar de Assistent;
een zacht tikje als het huis luistert; na het antwoord nog vijf seconden
luisteren zonder wekwoord; de laag sluit acht seconden nadat het huis klaar is
met praten; de tablet krijgt https via Tailscale.

*Besluit:*

- **Home Assistant luistert en schrijft uit, en doet verder niets.** De dienst
  start in Home Assistant een spraakopdracht (`assist_pipeline/run`) die altijd
  na het uitschrijven stopt (`end_stage: stt`): het wekwoord (openWakeWord) en
  spraak naar tekst (Whisper) draaien in huis, de gespreksagent en het
  schakelen van Home Assistant komen er nooit aan te pas. Dat is een **zevende
  smalle deur** in de client (`allowListen`): alleen die opdracht, alleen tot
  tekst, en het geluid erbij. De tekst gaat daarna dezelfde weg als een
  getypte zin (besluit 148), met dezelfde deuren en regels.
- **Het geluid loopt via de dienst.** De pagina neemt de microfoon op (16 kHz,
  mono) en stuurt het over een websocket naar de dienst (`/api/luister`); de
  dienst geeft het door aan Home Assistant. Zo heeft de tablet nooit de
  sleutel van Home Assistant. De websocket is een kleine eigen server in Node,
  zonder nieuwe afhankelijkheid, met de inlog van de app en alleen vanaf de
  eigen pagina (Origin).
- **Het wekwoord kiest de bewoner in Home Assistant.** Welk wekwoord en welke
  spraak-naar-tekst er gelden, hoort bij een spraakassistent van Home
  Assistant; die meegeven kan niet. Bij Functies › Praten met je huis kiest de
  bewoner die assistent. Ook de gevoeligheid stelt hij in bij de
  openWakeWord-add-on; de knoppen daarvoor uit de schets vervallen.
- **Welk scherm luistert, staat op dat scherm zelf:** "Dit scherm luistert"
  bij Functies, bewaard in die browser. Een telefoon luistert nooit vanzelf;
  daar tik je op de microfoon. Zonder https zegt het scherm dat de microfoon
  niet kan, en waarom.
- **Je stem gaat niet naar buiten en wordt niet bewaard.** Alleen de tekst gaat
  verder; die naar een taalmodel als de bewoner dat koos (besluit 148).
- **Spraak gaat via Home Assistant, ook op de telefoon.** De spraakherkenning
  van de browser zelf blijft uit (besluit 141): die stuurt je stem naar buiten.
- **Versie 0.29.0.**

---

## 151. Een gast zonder persoon, een back-up, opnieuw beginnen, en een export voor onderzoek

*Onderwerp: veiligheid · Status: geldig*

Gevraagd door de bewoner op 17 oktober 2026. Er was geen back-up en geen
manier om terug te zetten. Opnieuw beginnen met een leeg huis kon niet. Een
account zonder persoon in Home Assistant kon zichzelf bewoner maken. De export
moet blijven, maar dient ergens anders voor: Ricardo laat een proefhuis van
iemand anders erin kijken om de app te verbeteren. Daar hoort genoeg in te
staan, ook de apparaten en wat Smart Climate ermee doet. De keuzes zijn van de
bewoner; er is geen schets.

*Besluit:*

- **Een account zonder persoon in Home Assistant wordt een gast** (aanvulling
  op besluit 147). Na de eerste inlog staat hij bij Bewoners › Schermen en
  gasten, zonder plek in de volgorde. Alleen de hoofdgebruiker maakt er een
  bewoner van, of weer een gast, ook niet een beheerder in Home Assistant. Zelf
  kiezen kan alleen "Dit is een scherm", zodat de wand zichzelf blijft
  inrichten. Het allereerste account kiest wel zelf: er is dan nog geen
  hoofdgebruiker. De dienst toetst het, niet alleen de pagina.
- **Een gast verandert geen instellingen.** De dienst weigerde dat al (besluit
  147). Nu laat de app het ook zien: Instellingen toont een gast alleen
  Bewoners en toegang (inloggen en de versie) en Wat je huis kan. Een andere
  instellingenpagina gaat terug naar Instellingen.
- **De back-up is klein.** Bij Bewoners en toegang › Je gegevens downloadt de
  hoofdgebruiker één JSON-bestand. Daarin staan wat in de app is ingesteld
  (indeling, aansluiting, bewoners, comfort, energie, functies, meldingen), wat
  het huis leerde (de zon per kwartier en de kleuren van scènes) en de
  configuratie. Het logboek zit er niet in: als add-on gaat het al mee in de
  back-up van Home Assistant, en op de NAS in Hyper Backup.
- **Terugzetten** vervangt wat in de back-up staat en laat de rest staan. Een
  configuratie zet het alleen neer als er nog geen is. Eerst bewaart de dienst
  wat er nu staat, in `back-ups/` naast het logboek; daar blijven de laatste
  tien. Daarna stopt de dienst met code 75 en start opnieuw. De add-on doet dat
  met een lus in `run.sh`, de NAS met `restart: unless-stopped`. Zo leest de
  dienst alles opnieuw in, in de vaste volgorde.
- **Opnieuw beginnen** kan alleen de hoofdgebruiker, ingelogd en na een tweede
  bevestiging. Eerst komt er een back-up, op het apparaat en in `back-ups/`.
  Dan gaat weg wat de dienst maakte: instellingen, wat het huis leerde, en het
  logboek. De back-ups, de sessies, de sleutel voor de assistent en de
  scèneplaatjes blijven staan. De configuratie gaat alleen weg als de app hem
  ook maakte, dus als de onboarding aanstaat, zoals in de add-on. Op de NAS is
  het een bestand van de beheerder, en dat blijft staan. Zolang er niemand
  woont, mag een beheerder in Home Assistant dit ook, anders kan niemand een
  back-up op een nieuw huis zetten.
- **De export is voor onderzoek, en alleen voor de hoofdgebruiker** (wijziging
  op besluit 48 en 83: daar mocht de beheerder het). In `analyse/` komen erbij:
  `instellingen.json` met de configuratie en alles uit de app, en
  `entiteiten.json` met elke entiteit uit Home Assistant. Per entiteit staan
  daar apparaat, merk, model, ruimte, etage, soort, eenheid en stand, en onder
  `gebruikt` waar Smart Climate hem gebruikt, als pad, zoals
  `configuratie.zones[0].sensors[1]`. Een `LEESMIJ.md` zegt wat erin zit.
- **Zonder namen en zonder ligging.** In elk bestand van de export, ook in het
  logboek, worden bewoners "Bewoner 1", "Bewoner 2" (in een entiteit of id
  `bewoner_1`). Dat geldt ook voor personen in Home Assistant die geen bewoner
  zijn. Een naam wordt alleen vervangen als heel woord, en pas vanaf drie
  letters. `latitude` en `longitude` worden overal `null`. Daarvoor pakt de
  export elke dag uit, en die staat daarna uitgepakt in het archief. Hij is
  dus trager dan voorheen, maar het archief zelf blijft gecomprimeerd.
- **Wat groeit.** Het logboek is ongeveer 5 MB per dag. Ingepakt na een week
  (besluit 58) blijft daar zo'n 60 MB per jaar van over, en na twee jaar
  vat besluit 83 het samen per uur. Bij Je gegevens staat hoe groot het nu is.
  De map `bench` op de NAS (ongeveer 560 MB) was een eenmalige proef uit
  besluit 34 en groeit niet. Niets leest hem: hij mag weg.
- **Versie 0.30.0.**

---

## 152. Openbaar, en het werk gaat via beta

*Onderwerp: uitrol en beheer · Status: geldig*

Op 17 oktober 2026 zette de bewoner de repository openbaar, voor de
add-on-bibliotheek uit besluit 118. Daarmee kwamen ook de export van Home
Assistant met de precieze ligging van het huis en de configuratie van deze
woning op straat. De app gaat later als add-on naar de Pi, die `main` volgt;
daar mag alleen komen wat de bewoner heeft goedgekeurd. De schaduw op de NAS
blijft de proeftuin.

*Besluit:*

- **Opgeschoond, de hele geschiedenis.** `HA export/` en
  `config/sites/huis-cornelissen.json` zijn uit elke commit gehaald, en de
  privé-mailadressen in de commits zijn het noreply-adres van GitHub geworden.
  Beide mappen staan in `.gitignore`. De tests rekenen met een naamloos
  voorbeeldhuis, `backend/test/fixtures/voorbeeld-huis.json`. De configuratie
  van een echte woning staat op de NAS en in de add-on, nooit in git ([21]).
- **Het werk gaat naar `beta`.** Een push daarheen draait de CI, en als alles
  groen is schuift `stable` mee. De NAS volgt `stable`, zoals in besluit 54;
  daar verandert niets.
- **Naar `main` alleen met toestemming:** een pull request van `beta` naar
  `main`, dat de bewoner samenvoegt. De CI draait ook daarop. `main` is
  beveiligd: geen push zonder pull request, en nooit geforceerd.
- **De CI draait weer bij elke push** (in plaats van besluit 135): een
  openbare repository kost geen minuten. `tools/vrijgeven.sh` blijft voor als
  de CI het niet kan, en werkt nu vanaf `beta`.
- **Wat niet weg is:** de pull requests 1 tot en met 8 houden de oude commits
  op GitHub bereikbaar via een directe link. Alleen GitHub Support kan die
  opruimen. Een oude kloon of oude werkmap mag nooit meer gepusht worden.

---

## 153. De add-on komt kant-en-klaar van GitHub

*Onderwerp: uitrol en beheer · Status: geldig*

Op 17 oktober 2026 koos de bewoner de eerste stap naar de app op de Pi: de
add-on installeerbaar maken uit de openbare repository, zodat hij de app via
Ingress op zijn tablet kan proberen voordat de app verder verandert. Daarbij
bleek dat de add-on al maanden niet meer te bouwen was: de tekenmotor uit
besluit 104 (`frontend/kit`) zat wel in het image van de NAS, niet in dat van
de add-on.

*Besluit:*

- **GitHub bouwt de images,** voor aarch64 (de Pi) en amd64, elk op een eigen
  machine van die soort (`.github/workflows/addon.yml`). De Pi bouwt niets;
  `image:` in `addon/config.yaml` wijst naar
  `ghcr.io/ricardo-switch/{arch}-hems-climate`. armv7 valt af.
- **Op een pull request naar `main`** wordt alleen gebouwd, als proef. **Na het
  samenvoegen** wordt gebouwd en verstuurd, en alleen een versie die er nog
  niet is: een versienummer wijst altijd naar dezelfde code.
- **De versie van de add-on is de versie van de app.** Een test houdt `version`
  in `config.yaml` gelijk aan `VERSIE`. Home Assistant ziet een update zodra
  dat nummer op `main` omhooggaat; automatisch bijwerken is een schakelaar op
  de add-on-pagina.
- **Twee Dockerfiles, dezelfde bronnen.** Een test eist dat `addon/Dockerfile`
  dezelfde mappen kopieert als `backend/Dockerfile`, dat `stage.ps1` ze
  allemaal klaarzet, en dat manifest, `build.yaml` en de workflow dezelfde
  soorten noemen.
- **Een lokale add-on blijft kunnen:** `stage.ps1` haalt de regel `image:` uit
  de kopie, zodat de Supervisor zelf bouwt.
- **De add-on heet Smart Climate,** niet meer "schaduwmodus".
- **Verschil met de NAS:** de basis van Home Assistant (Alpine 3.24) draait
  Node 24, de NAS en de tests Node 22. Gemeten op 17 oktober: het image start,
  verbindt met Home Assistant en beslist.

---

## 154. De add-on opent de app, en een leeg huis begint met een welkom

*Onderwerp: weergave · Status: geldig*

Op 17 oktober 2026 installeerde de bewoner de add-on op de Pi. Twee dingen
vielen op: hij opende in de cijferpagina, de oude schaduwweergave, en via de
app kwam je in een lege app. De keuzes zijn van de bewoner, met de schetsen
`Wand-Welkom` en `Welkom-Tel` in `design/app2/`.

*Besluit:*

- **In de add-on is de app de voordeur.** Het begin van de add-on opent Thuis;
  de cijferpagina (`index.html`) blijft alleen voor wie hem direct opent. Op de
  NAS blijft het begin de cijfers.
- **Een leeg huis begint met een welkom** (`begin.html`), over het hele scherm
  en zonder menu. Zolang er geen configuratie is, gaat elke pagina van de app
  daarheen. Links "Welkom thuis." met wat Smart Climate doet en één knop,
  "Richt je huis in"; rechts groeit het huis etage voor etage uit wat Home
  Assistant kent, met een teller die telt zoals Inrichten (etages, ruimtes,
  apparaten). De lucht en de zon volgen de klok; zonder beweging als het
  apparaat daarom vraagt.
- **Ontdekken gaat vanzelf.** Waar de ontdekking zelf iets koos, of een
  antwoord leeg mag blijven, neemt het welkom dat over; alleen een verplichte
  keuze zonder voorstel wordt een vraag, één tegelijk, met de namen uit Home
  Assistant (besluit 45). Inrichten laat het later veranderen. Na het opslaan
  start de dienst opnieuw (besluit 151) en gaat het verder in Inrichten.
- **"Ik heb een back-up"** zet een back-up terug, bijvoorbeeld die van de NAS;
  daarna opent Thuis.
- **Achter Ingress altijd relatieve adressen,** want de app staat daar onder
  een pad van Home Assistant. Wie voor het eerst via Home Assistant komt,
  krijgt ook daar eerst "wie ben je?" (besluit 147).
- **Versie 0.31.0.**

---

## 155. Volledig scherm in Home Assistant, per apparaat

*Onderwerp: weergave · Status: geldig*

Op 17 oktober 2026 vroeg de bewoner hoe de zijbalk van Home Assistant weg kan,
zoals de kioskmodus van HACS dat doet, met een weg terug naar Home Assistant.
Die kioskmodus werkt alleen op dashboards, niet op het paneel van een app.

*Besluit:*

- **Home Assistant doet het zelf.** Het paneel van een app luistert naar een
  bericht uit de app: `home-assistant/subscribe-properties` met `kioskMode`.
  Dan verbergt Home Assistant de zijbalk en de kopbalk, en zet ze weer terug
  als je het paneel verlaat. Een andere pagina van de app laat de stand staan.
  Nagelezen in `src/panels/app/ha-panel-app.ts` van de frontend.
- **Ook de balken van de browser weg:** bij de eerste tik vraagt de app het
  hele scherm, op het document van Home Assistant om de app heen. Dat blijft
  staan als de app een andere pagina laadt.
- **Per apparaat,** bij Bewoners en toegang › Dit scherm, alleen als de app in
  Home Assistant draait. De keuze staat in de browser van dat apparaat: aan op
  de wand, uit op de telefoon.
- **Terug naar Home Assistant** met een knop boven de bel, en bij Dit scherm.
  Het hele scherm gaat uit, de kioskstand ook, en Home Assistant opent zijn
  dashboard (`home-assistant/navigate`).
- **Getest met een nagemaakte Home Assistant** om de app heen, die de
  berichten opschrijft. Op de Pi zelf nog na te lopen.
- **Versie 0.32.0.** Daarbij: de begrenzer van de filmmuziek houdt de piek
  onder 0,92.

*Aanvulling (17 oktober 2026, versie 0.34.1).* In Home Assistant vielen
twee dingen op:

- **Op de telefoon liep het hele scherm over de camera bovenin,** en de
  terugknop van Android zette het weer uit (de app van Home Assistant). Op een
  telefoon vraagt de app daarom alleen nog de kioskstand van Home Assistant,
  zonder de zijbalk en de kopbalk. De statusbalk met de camera blijft, en de
  terugknop gaat gewoon een pagina terug. De wand houdt het hele scherm; zet
  Android het daar uit, dan vraagt de app het weer bij de volgende tik.
- **Op de tablet gaf een andere pagina even zwart.** Tot die er staat is het
  vak van het paneel leeg, en via Home Assistant duurt dat langer dan op de
  NAS. Het vak krijgt nu de lucht van dat moment als achtergrond.

Daarbij, ook alleen in Home Assistant: **"Hé huis" hoorde niets, en de
microfoon brak na een tel af.** De microfoon zocht de dienst op `/api/luister`,
met een / vooraan. Achter Ingress is dat Home Assistant zelf, dat de
verbinding meteen sloot. Nu staat hij naast de pagina, zoals alle andere
vragen aan de dienst, en een test houdt de weergave vrij van zulke paden.

*Aanvulling (18 oktober 2026, versie 0.34.2).* De camera bovenin op de
telefoon kwam niet door de app: in de app van Home Assistant stond zelf
volledig scherm aan, met een schaal van 75%. Zonder het hele scherm van de
browser bleef er een grote grijze balk bovenin over. De telefoon vraagt dus
weer het hele scherm, net als de wand en net als in versie 0.34.0.

*Aanvulling (18 oktober 2026, versie 0.34.3).* **Naar Home Assistant** opende
het standaarddashboard, en dat was niet het dashboard dat de bewoner gebruikt.
Rechtop op de telefoon stond de knop er niet, want daar is geen balk. Nu:

- **Je blijft in de app.** Het volledige scherm en de kioskstand gaan uit, de
  zijbalk en de kopbalk van Home Assistant komen terug, en je kiest daar zelf
  je dashboard.
- **Dezelfde knop zet het weer aan.** Tot dan laat een andere pagina van de
  app het zo. Dat onthoudt de app bij het vak van het paneel; open je de app
  later opnieuw (een nieuw vak), dan is het volledige scherm er weer.
- **Op de telefoon** staat de knop rechtsboven op Thuis en Apparaten, naast
  het tandwiel. Op de wand blijft hij boven de bel.

*Aanvulling (18 oktober 2026, versie 0.34.4).* De PR van 0.34.3 was al
samengevoegd voor de twee punten hieronder erbij kwamen; ze staan in 0.34.4.
Op de telefoon begon de app daardoor met een grijze statusbalk, en verdween
die bij een andere pagina weer.

- **Een telefoon krijgt nooit het hele scherm van de browser,** ook liggend
  niet; alleen de kioskstand. Met het hele scherm schoof de statusbalk na de
  terugknop over de pagina, en was hij er op de ene pagina wel en op de andere
  niet. Nu ziet de app er in Home Assistant uit als de geïnstalleerde app van
  de NAS: de statusbalk erboven, de pagina eronder. Een telefoon is een scherm
  met een kortste kant onder 600. Het volledige scherm in de instellingen van
  de app van Home Assistant zelf hoort daarvoor uit te staan.
- **De statusbalk in de kleur van de app,** niet grijs. De app van Home
  Assistant kleurt de statusbalk en de balk onderin naar het thema
  (`--app-header-background-color` en `--primary-background-color`), en leest
  die opnieuw bij het bericht `theme-update`; nagelezen in `WebViewAction.kt`
  van de Android-app en `themes-mixin.ts` van de frontend. Zolang Smart
  Climate volledig scherm heeft, zet de app die twee op `#0b1424`, de kleur
  van de app op de NAS. Bij Naar Home Assistant, en als je het paneel
  verlaat, komt het thema terug; dat terugzetten leeft bij Home Assistant,
  want de pagina van de app is dan al weg.
- **Op de telefoon schuift de pagina mee, waar je de vinger ook neerzet.** In
  Inrichten was de lijst een eigen schuifvak dat het schuiven vasthield
  (`overscroll-behavior: contain`). Op de wand heeft dat vak een vaste hoogte;
  op de telefoon is het even hoog als de lijst, dus viel er niets te schuiven,
  maar het hield de vinger wel vast. Alleen vegen naast de kaart werkte. Op de
  telefoon is het nu geen schuifvak meer. De uren in het weerblad hielden een
  veeg omhoog ook tegen (`touch-action: pan-x`). Een paginatest veegt op de
  telefoon op elke pagina op drie hoogtes, met een echte vinger via Chrome.
- **Wat verwarmt of koelt heeft geen ×** bij wat er gevonden is: dat hoort bij
  de regeling. De uitleg zegt het nu.

---

## 156. De eerste dag uit Home Assistant, en een back-up met zijn configuratie

*Onderwerp: weergave · Status: geldig*

Op 17 oktober 2026, de eerste middag van de add-on op de Pi, zag de bewoner op
Thuis "0,2 kWh opgewekt", een zon die om vijf uur begon en geen verwachting.
Onder de kop "De badkamer zou verwarmen" stond nog eens "Badkamer: zou
verwarmen."

*Besluit:*

- **Vandaag vult aan uit Home Assistant.** Het eigen logboek begint pas als
  Smart Climate draait. Een kwartier zonder eigen meting komt uit de
  statistiek van Home Assistant: het gemiddelde vermogen van de panelen en het
  net per vijf minuten, met dezelfde leesvraag als Opbrengst (besluit 102).
  Dat telt mee in wat er opgewekt is, van het net kwam en terugging. Gemeten
  op 17 oktober: 6,77 kWh tegen 6,98 kWh op de energiemeter van de panelen.
- **Onder de kop over één kamer de getallen:** "Het is er 19,5°, het doel is
  20°.", en "Dat kan op eigen zon." als dat zo is.
- **Een back-up vervangt in de add-on de configuratie** (aanvulling op besluit
  151). Daar maakte de app hem zelf, uit de ontdekking; die van de back-up kwam
  er niet in als er al een stond, en daarmee bleven bijvoorbeeld de panelen
  weg. Op de NAS is de configuratie van de beheerder, en die blijft.
- **Wat het aan het licht bracht:** de ligging van de panelen (richting,
  helling, vermogen) staat alleen in een configuratie die met de hand is
  geschreven. Een nieuw huis zonder die regels heeft geen Zon, geen
  verwachting en geen gestippelde lijn. Opgelost in besluit 157.
- **Versie 0.32.1.**

---

## 157. Hoe de panelen liggen, gemeten uit tien dagen opbrengst; de bewoner bevestigt

*Onderwerp: meten, data en analyse · Status: geldig*

Besluit 156 bracht het aan het licht: de ligging van de panelen (richting,
helling, vermogen) stond alleen in een configuratie die met de hand was
geschreven. Een nieuw huis via de add-on kreeg hem nooit, en had dus geen Zon,
geen weer met opbrengst en geen verwachting op Thuis en Vandaag. Besluit 93 zei
al dat de app het zelf meet en de bewoner bevestigt; dat bestond nog niet.
Gekozen op 17 oktober 2026 door de bewoner, uit vragen, zelf afleiden of
allebei, met de schets `Wand-Inrichten-Panelen` (en `Panelen-Tel`).

*Besluit:*

- **Meten uit de statistiek van Home Assistant.** De opbrengst van de
  afgelopen tien dagen, per vijf minuten (zo lang bewaart Home Assistant die
  standaard), om de drie uur opnieuw. Per tijdstip van de dag telt de hoogste
  dag: één heldere dag in tien is genoeg. Elke richting en helling gaat langs,
  per graad, met één vlak of twee tegenover elkaar, naar de kant van het dak
  uit Inrichten. Het vlak waarvan de vorm van de dag het best past, wint; het
  midden van de hoogte geeft het vermogen. Het aantal panelen houdt dat tussen
  250 en 550 Wp per paneel. Past niets goed, past minder dan 60% van de
  bovenkant, of beslaat het minder dan vijf uur van de dag, dan is er geen
  heldere dag geweest en geen meting.
- **De omvormer uit zijn typenummer** in Home Assistant: "SE3000H" is
  3.000 W. Ook Growatt, Huawei, SMA, Fronius en GoodWe. Wat er afgekapt is,
  telt niet mee voor de richting.
- **De bewoner bevestigt,** in Inrichten (Energie › Hoe ze liggen) en bij
  Instellingen › Energie › Zonnepanelen: de ligging in woorden ("Oost en
  west", "Rond 50°, een steil dak", "Samen zo'n 5 kWp"), met de lijn van de
  helderste dag, gemeten naast wat bij die ligging hoort. Dan "Klopt" of
  "Aanpassen": de voorkant op een kompas, de helling, de wattpiek per paneel
  en de omvormer.
- **De voorkant:** bij panelen op twee kanten met evenveel panelen ziet de
  meting niet welke kant voor is. Dan één vraag: "wanneer schijnt de zon op de
  voorkant?" (bij oost en west alleen ochtend of avond). Daaruit volgen de
  gevels, voor de screens.
- **Zonder heldere dag een schatting:** de kant van het dak, de voorkant, een
  gewoon dak van 40° en 400 Wp per paneel. Zon, het weer en de verwachting
  werken meteen. Komt er een meting, dan staat er een melding bij de bel tot
  de bewoner kijkt.
- **Wat geldt:** wat de bewoner bevestigde, dan de configuratie, dan de
  meting, dan de schatting. Wat de bewoner bevestigt, gaat dus voor het
  bestand, zoals de zekering (117); op de NAS verandert er niets tot dan. Een
  bevestigd dak vervalt als de kant of het aantal panelen verandert, en een
  latere meting verandert het niet ("opnieuw meten" kan).
- **Zonder herstart:** de regeling leest de ligging niet (93), dus de dienst
  legt hem over wat de app en de assistent lezen.
- **Bewaard bij de antwoorden** (`aansluiting.json`): `voorkantZon` en `dak`,
  zonder plaats. De ligging van het huis blijft alleen in het geheugen (90).
- **Versie 0.33.0.**

*Getoetst op dit huis, 17 oktober 2026 (twaalf dagen per vijf minuten):*

| Dagen | Richting | Helling | Vermogen |
| --- | --- | --- | --- |
| Alle twaalf | 93° en 273° | 52° | 5,3 kWp |
| 9 tot 13 oktober, één heldere dag | 93° en 273° | 53° | 5,1 kWp |
| 14 en 15 oktober | 90° en 270° | 50° | 4,8 kWp |
| 9, 11 en 13 oktober, bewolkt | geen meting | | |
| Werkelijk (besluit 93) | 97° en 277° | 47° | 4,68 kWp |

De richting zit binnen vijf graden, de helling binnen zes, het vermogen 3 tot
13% te hoog: binnen "zo'n". Zonder het aantal panelen kwam er op één dag
"noorden, 60°, 44 kWp" uit; daarom de grens per paneel. Met de op één na
hoogste dag per tijdstip (zoals de geleerde lijn, 93) vond hij met één heldere
dag in tien niets, want dan is de op één na hoogste bewolkt.

*Wat het nog liet zien:* elke heldere dag zakt de opbrengst tussen 16:40 en
16:50 van zo'n 1.200 naar 200 W, terwijl de zon nog op het westdak staat:
schaduw, van een buurhuis of een boom. De meting laat die momenten weg; de
geleerde lijn neemt de schaduw na vijftien dagen mee (93).

*Wat afviel:* alleen vragen (de bewoner weet richting en helling zelden, 93);
de ligging op een kaart (dan gaat de ligging naar een kaartdienst buiten het
huis, 90); de instellingen van Forecast.Solar overnemen (die zijn alleen te
lezen door een flow in Home Assistant te starten, en dat is schrijven);
uurwaarden (te grof voor de vorm van de dag).

*Nog niet:* wat een latere meting anders ziet dan een bevestigd dak, wordt
volgens besluit 93 een vraag. Dat komt als er een tweede seizoen is om mee te
vergelijken.

---

## 158. Inrichten: overal Terug en Volgende, en wat de bewoner tegenkwam

*Onderwerp: weergave · Status: geldig*

Op 17 oktober 2026 richtte de bewoner zijn huis zelf in via de add-on, en
schreef op wat hem tegenzat: het welkom had alleen "Later" en "Klopt", de
stappen stonden al groen voordat hij er was geweest, de getallen op het
startscherm deden niets, verplaatsen leek niet te kunnen, keuken en
woonkamer waren twee kamers zonder zones, buiten kon per ruimte maar één ding
zijn, "Waar staan 1 dit apparaat?", soms wel en soms geen Terug, het aantal
panelen werd niet gevraagd, en de prijzen gingen uit van een dal- en
normaaltarief. Een check van de code vond meer: Volgende bewaarde niets van
wat er voorgesteld stond, comfort voor het hele huis overschreef elke kamer,
een huis zonder panelen kon de stap niet afmaken, en "Buiten" telde als etage.

*Besluit:*

- **Onderaan overal hetzelfde:** links Terug, rechts Volgende. Volgende
  bewaart wat er in beeld staat, ook als je niets aanraakte: het voorstel uit
  Home Assistant voor de kamers, een kamer voor een los apparaat (ook het
  voorstel uit zijn naam), wat er buiten is, de prijzen uit het
  Energie-dashboard en licht en camera's. "Later" is weg: wie iets overslaat,
  drukt op Volgende en houdt het voorstel.
- **De balkjes in drie standen:** groen is nagelopen (de bewoner drukte hier
  op Volgende, onthouden op het apparaat zoals de rondleiding), omlijnd staat
  al klaar uit Home Assistant, grijs is nog open. Klaar noemt wat nog niet is
  nagelopen.
- **Het startscherm telt eerlijk en tikt open:** etages zonder Buiten, kamers
  met het aantal buiten erbij. Een getal opent de lijst; een apparaat dat er
  niet bij hoort, haal je daar met × weg (behalve wat verwarmt of koelt).
- **Welkom bij de eerste inlog: "Klopt iets niet?"** zegt per regel waar je het
  verandert: de hoofdgebruiker bij Bewoners, de persoon die aan je account hangt
  in Home Assistant zelf, een andere sensor bij Bewoners.
- **Klopt je huis?** Een kamer aantikken geeft velden met hun naam erboven
  (Naam, Etage, Soort kamer), zones met hun soort, samenvoegen met een kamer
  op dezelfde etage en weghalen (met een tweede tik). Samenvoegen maakt van de
  tweede kamer een zone van de eerste, met zijn apparaten; twee kamers met elk
  een eigen regeling voeg je samen bij Indeling. Buiten staat hier niet meer.
- **Wat er rond het huis is,** elk deel apart aan of uit: oprit, auto, voortuin,
  achtertuin, terras, balkon en tuinhuis. Dat staat in de indeling als `rond`
  en gaat voor de ruimtes; een deel zonder ruimte wordt getekend zonder lampen.
  Een ruimte buiten zegt nog bij welk deel zijn lampen en camera horen, en kan
  nu ook het tuinhuis zijn: zijn lampen verlichten het tuinhuis.
- **Een kamer uit de naam van het apparaat:** "Bewegingssensor entree" krijgt
  de Entree voorgesteld, als heel woord en de langste kamernaam eerst.
- **De panelen:** eerst "Ja" of "Geen panelen" (nieuw: `ligging: geen`), dan de
  kant van het dak, dan het aantal, per kant bij beide kanten. De ligging zelf
  (richting, helling, vermogen) is besluit 157.
- **De verwarming staat bij Klimaat,** met Hybride erbij.
- **De prijzen:** eerst het contract (één tarief, dag en nacht, dynamisch), dan
  alleen de velden die erbij horen, met gas en wat je vanaf 2027 voor
  teruglevering krijgt en betaalt. Een leeg vak zegt "invullen" en lijkt niet
  meer op een getal.
- **Comfort voor het hele huis** zet alleen de kamers die de waarde van de
  meeste hebben; een kamer die de bewoner zelf anders zette, blijft, tenzij hij
  "Ook gelijk zetten" kiest.
- **De wand** zet je op de tablet zelf: de stap zegt hoe, met een code om te
  scannen, en welke schermen er al zijn. De knop die dít apparaat inlogde, is
  weg.
- **Lijsten die langer zijn dan de kaart** vervagen aan de onderkant, zodat je
  ziet dat er meer is.
- **Teksten:** "Waar staat dit apparaat?", "Zonneschermen" in plaats van
  "Screens", ongeveer tien minuten (zoals het welkom zegt), en de zekering
  zegt wat het huis ermee doet zonder te beloven dat het al schakelt.

---

## 159. Thuis op de telefoon: de Assistent altijd in beeld

*Onderwerp: weergave · Status: geldig*

Op 18 oktober 2026 zei de bewoner: "op het beginscherm portretmodus zit de
assistant nu laag verborgen onder de kamers". Op een telefoon van 390 × 844
zag je bij openen de kop, het huis en twee kamers; de vraag aan de Assistent
stond pas na de Straks-kaart, ver onder de tabs. Bovenin liepen de knoppen
over twee regels zodra de stand niet Automatisch was (zoals Afwezig). En wat
de wand rechts heeft, Vandaag, het apparaat dat draait en Hoe voelt het, stond
op de telefoon niet.

Drie schetsen (`design/app2/Thuis-Tel.html`): A een vraagbalk die altijd boven
de tabs staat, B de Assistent onder de kop met snelle vragen, C een ronde knop
rechtsonder. De bewoner koos A, met de kamers in één kaart, alles van de wand
erbij en een microfoon die meteen luistert.

*Besluit:*

- **De vraagbalk staat altijd boven de tabs,** ook als je schuift: de bol en
  "Vraag iets over je huis" openen de Assistent met het typveld
  (`assistent.html#typ`), de microfoon rechts opent hem en luistert meteen
  (`assistent.html#praat`). De microfoon staat er alleen waar hij kan (over
  https, besluit 150). Houdt de browser het geluid zonder tik tegen, dan zegt
  de Assistent "Tik op de microfoon om te praten." De tab Assistent blijft.
- **Bovenin één regel:** de klok, het weer, ?, de bel, (Naar Home Assistant)
  en het tandwiel. De stand, als die afwijkt, staat rechts naast de
  begroeting.
- **De kamers in één kaart,** een regel per kamer met de kleur van wat hij
  doet, de temperatuur en een pijl naar de kamer.
- **Daaronder, in deze volgorde:** Straks, het apparaat dat draait of
  klaarstaat, Hoe voelt het nu? en Vandaag (de zon van vandaag, met een tik
  naar de tab). Het huis is iets lager (330 in plaats van 360), zodat de
  kamers eerder in beeld komen.
- **De wand blijft zoals hij is.** Een paginatest loopt de telefoon na: de
  balk in beeld en boven de tabs, ook onderaan; de knoppen op één regel; de
  kamers in één kaart; de volgorde; en de microfoon die meteen luistert.

---

## 160. Smart Climate los op de telefoon: een eigen poort in de add-on, via Tailscale

*Onderwerp: weergave · Status: geldig*

Op 18 oktober 2026 zei de bewoner dat hij de app mist die hij vanaf de NAS in
Chrome had geïnstalleerd: in Home Assistant voelt Smart Climate als een
onderdeel dat je eerst in de zijbalk opzoekt. Uitgezocht en voorgelegd: (1)
het paneel als startpagina van Home Assistant, (2) een snelkoppeling in de app
van Home Assistant, en (3) een eigen poort, zodat de app weer los te
installeren is. De bewoner koos de snelkoppeling nu en de eigen poort erbij;
Home Assistant blijft openen zoals het opent, en de eigen poort antwoordt
alleen via Tailscale.

Wat het uitzoeken liet zien (nagelezen in de bron van Home Assistant):

- **Het paneel staat niet in de keuzelijst** bij Profiel › Dashboard. Die toont
  alleen dashboards en de vaste panelen van Home Assistant
  (`ha-pick-dashboard-row.ts`). Het paneel van een add-on heet naar de
  volledige naam van de add-on (`<code>_hems_climate`, `addon_panel.py`), en
  Home Assistant opent elke paneelnaam die als standaard is opgeslagen: voor
  een account (`frontend/set_user_data`) of, als oude terugval, per apparaat
  (`defaultPanel` in de browser). Dat kan de app zelf zetten, maar de bewoner
  wil het niet.
- **Een snelkoppeling kan zonder code:** in de app van Home Assistant op
  Android maak je een vastgezette snelkoppeling met het pad van het paneel
  (`/<code>_hems_climate`), een eigen naam en een eigen icoon. Die opent Home
  Assistant meteen op Smart Climate, met eerst het laadscherm van Home
  Assistant.
- **Het paneel staat alleen bij beheerders.** `panel_admin` staat standaard
  aan; bewoners zonder beheerdersrechten zien Smart Climate niet in de zijbalk.
  Dat blijft hier zo, en wacht een eigen besluit (dat werd besluit 161).

*Besluit:*

- **Een eigen poort naast Ingress,** `8100/tcp` in `addon/config.yaml`.
  Standaard dicht: wie hem wil, vult in het tabblad Netwerk van de add-on een
  poort in. Ingress verandert niet.
- **Alleen via Tailscale.** De dienst antwoordt op die poort alleen op wat
  Tailscale over https doorgeeft, op een naam op `.ts.net`
  (`viaTailscale`); het adres van de Pi met het poortnummer krijgt "Open Smart
  Climate via het adres in Tailscale". Een slot is dat niet, want iemand op
  het thuisnetwerk kan die koppen zelf meesturen; het slot is het inloggen.
- **Inloggen via Home Assistant,** zoals op de NAS (besluiten 99 en 147), met
  een sessie per adres. De koppen van Ingress tellen op de eigen poort niet:
  elk verzoek daar krijgt de toegang van de eigen poort, en een test bewijst
  dat. De browser gaat naar het adres dat de bewoner bij `ha_adres` invult (waar
  zijn telefoon Home Assistant opent); de dienst zelf vraagt Home Assistant op
  `http://homeassistant:8123`, in het netwerk van de add-ons. Zonder `ha_adres`
  blijft de poort dicht, met een regel in het logboek.
- **Https met een dienst in Tailscale** (Tailscale Services), in de
  Tailscale-add-on op de Pi: `svc:smartclimate` wijst naar
  `http://127.0.0.1:8100`, over https op poort 443. Zo heet de app
  `smartclimate.<tailnet>.ts.net`, met een echt certificaat. Dit vult besluit
  108 aan: daar mocht serve alleen naar de dienst op de NAS; nu ook naar de
  eigen poort van de add-on op de Pi. De rest van 108 blijft: alleen in het
  tailnet, nooit Funnel, nooit een portforward.
- **Dezelfde app.** Manifest en service worker staan er al; over https biedt
  Chrome het installeren aan, met het eigen icoon en zonder Home Assistant
  eromheen. De stand van volledig scherm en de kioskstand (besluit 155) gelden
  alleen in Home Assistant en staan op de eigen poort uit.
- **Versie 0.36.0.**

*Kosten:* de Pi krijgt in Tailscale een tag, omdat een dienst in Tailscale dat
vraagt. Een apparaat met een tag hoort daarna bij het tailnet en niet meer bij
een persoon; met de standaardregels van Tailscale maakt dat voor de toegang
niets uit, met eigen regels wel. De naam `smartclimate` komt, net als in 108,
in de openbare certificaatlogboeken. Op de Pi zelf nog na te lopen: of de
Tailscale-add-on de poort op `127.0.0.1` bereikt, en of de telefoon de app
installeert.

---

## 161. Het paneel voor iedereen, en achter Ingress de rol uit Home Assistant

*Onderwerp: weergave · Status: geldig*

Op 18 oktober 2026 bleek dat het paneel van de add-on alleen bij beheerders in
de zijbalk van Home Assistant staat: `panel_admin` ontbrak in
`addon/config.yaml`, en staat dan aan. Bewoners zonder beheerdersrechten en het
account van de wand (besluit 147, 151) kwamen er niet in. Daarnaast gaf
`ingressVisitor` iedereen achter Ingress de rol beheerder, zodat de controle per
deur (besluit 99) en de regels voor een gast (besluit 147, 151) daar niet
golden.

Wat het uitzoeken liet zien (nagelezen in de bron van de Supervisor en Home
Assistant):

- **`panel_admin` verstopt niet alleen.** Met `panel_admin` aan weigert de
  Supervisor Ingress voor wie geen beheerder is (`api/ingress.py`); zonder
  kwamen Noor en de wand er dus helemaal niet in.
- **Ingress zegt wie, niet wat.** De Supervisor geeft `X-Remote-User-Id`,
  `-Name` en `-Display-Name` mee, en haalt die koppen eerst weg als de browser
  ze zelf meestuurt. Of iemand beheerder is, geeft hij niet mee.
- **De dienst kan het zelf vragen.** `config/auth/list` op de websocket geeft
  per account de groepen (`system-admin`) en of het de eigenaar is. Die vraag
  vraagt een beheerder, en de Supervisor is er een: de add-on mag hem stellen.

De bewoner koos uit de voorgelegde opties steeds de aanbevolen.

*Besluit:*

- **`panel_admin: false`.** Iedereen met een account in Home Assistant ziet
  Smart Climate in de zijbalk: bewoners, gasten met een account en de wand. Wat
  iemand mag, bepaalt de app.
- **Beheerder is wie dat in Home Assistant is,** ook achter Ingress, net als
  bij inloggen op de NAS en op de eigen poort (besluit 99, 160). De dienst
  vraagt de accounts op (`config/auth/list`, nu op de lijst van leesopdrachten
  van `HaClient`) en onthoudt ze een minuut. Beheerder: in de groep
  beheerders of eigenaar, en niet uitgeschakeld. De rol per deur
  (`DOOR_ROLES`) geldt daarmee ook achter Ingress.
- **Bij twijfel bewoner.** Antwoordt Home Assistant niet, dan is niemand
  beheerder; na vijftien seconden vraagt de dienst het opnieuw. Licht,
  scènes, screens en comfort werken dan gewoon; het huis, de energie en de
  functies instellen even niet.
- **Een gast is overal een gast.** Kijken, en licht, scènes en screens alleen
  als hij thuis is (besluit 147, 151), nu ook achter Ingress; zijn gegevens
  downloaden kan hij er ook niet meer.
- **In de app** staat bij Inloggen achter Ingress "Ingelogd via Home Assistant
  als …, bewoner" (of beheerder), in plaats van "geen inlog nodig".
- **Versie 0.37.0.**

*Kosten:* de wand en elke bewoner die in Home Assistant geen beheerder is,
kunnen achter Ingress het huis, de energie, de functies en de onboarding niet
meer instellen; dat kon tot nu toe wel. Wie dat wil, maakt het account in Home
Assistant beheerder. Een nieuwe beheerder telt na hooguit een minuut. De app
laat de knoppen voor instellen nog gewoon zien; een bewoner krijgt bij bewaren
"dit mag alleen de beheerder", zoals op de NAS.

---

## 162. Thuis naar eigen smaak: kaarten en favorieten, per account en voor de wand

*Onderwerp: weergave · Status: deels vervangen door 181*

Op 18 oktober 2026 vroeg de bewoner: "we zouden het misschien
personaliseerbaar kunnen maken", voor telefoon en tablet. Uit twaalf ideeën
koos hij er vier om te schetsen: kaarten kiezen en schuiven, favorieten met
één tik, een nachtstand en rust op de wand, en eenvoudig of uitgebreid
(`design/app2/Thuis-Tel-Eigen.html`, `Wand-Thuis-Eigen.html`,
`Wand-Nacht.html`). Hij koos: bewaard bij je account, aanpassen op Thuis zelf,
de wand alleen door de hoofdgebruiker, hooguit vier favorieten, Straks dat op
de wand vanzelf bovenin bijschuift, en eerst kaarten en favorieten bouwen.

*Besluit:*

- **Bewaard bij je account** (`voorkeuren.json` naast de dataset, mee in de
  back-up): op de telefoon welke kaarten Thuis heeft en in welke volgorde, en
  je favorieten. Zonder inlog (de NAS op het thuisnetwerk) is er één keuze voor
  iedereen. Er gaat niets naar Home Assistant.
- **Aanpassen op Thuis zelf:** onderaan *Thuis aanpassen*. Elke kaart krijgt
  een greep (*Schuif*, ook met de pijltjes) en een oog om hem te verbergen;
  een kaart doet dan zelf niets. *+ Kaart* zet een verborgen kaart terug, of
  het weer van morgen erbij. Een gekozen kaart die nu niets te zeggen heeft
  (Straks, het apparaat) staat in de bewerkstand als vak met wat er komt.
  Schuif je aan de rand, dan schuift de pagina mee.
- **Favorieten:** een kaart met hooguit vier tegels, scènes en lampen uit de
  indeling. Een tik schakelt via dezelfde deuren als in een kamer
  (`/api/licht`, `/api/scene`, besluiten 97 en 100); de lamp toont meteen wat
  je koos, tot Home Assistant het bevestigt. Staat licht bedienen uit, dan
  zijn de tegels grijs. Nieuw op Thuis staat Favorieten onder de kamers, eerst
  met een knop Kiezen.
- **De wand is van iedereen:** één indeling voor het hele huis, die de
  hoofdgebruiker of een beheerder aanpast met het potlood bovenin. Vier vakken,
  want de wand schuift nooit; Vandaag vraagt er twee. Wat niet past, kan pas
  als er plek is. Straks staat niet in de lijst: dat schuift er bovenin bij als
  het huis op zon wacht, en de onderste kaart wijkt dan even. Zonder keuze
  staan er Vandaag, Hoe voelt het en het apparaat: wijkt er een, dan het
  apparaat, zodat je altijd kunt zeggen hoe het voelt. De wand heeft zijn
  eigen favorieten.
- **Nog niet:** de nachtstand en rust op de wand, en eenvoudig of uitgebreid
  met grotere letters en minder beweging. Die staan in de schetsen en volgen
  in een volgende stap; net als de auto, de batterij, deze maand en de
  deurbel als kaart.

---

## 163. Een groep instellingen: de delen onder elkaar, een deel als eigen scherm

*Onderwerp: weergave · Status: geldig*

Op 18 oktober 2026 zei de bewoner: "de schuifbalken bovenin bij instellingen
op de telefoon zijn niet handig". Een aanvulling op besluit 130. In elke groep
achter het tandwiel (Comfort, Energie, Regeling, Functies, Bewoners en toegang) stonden de delen op de
telefoon in een rij die je opzij moest vegen, met de rechterkant half uit
beeld. Hij vroeg ook te kijken of het op de tablet makkelijker kon. Op de
wand waren de regels links klein om op te tikken, nam een kolom met uitleg
rechts veel plek, en liepen Zonnepanelen, Meters en Contract en prijzen
onderaan door. Schetsen: `design/app2/Instellingen-Tel-Groep.html` en
`Wand-Instellingen-Groep.html`.

*Besluit:*

- **De delen als lijst**, zoals de instellingen van een telefoon: per deel een
  regel met een icoon, de naam en hoe het ervoor staat. Wat mist staat
  bovenaan (binnen zijn kopje) en in oranje. Bovenin staat in één oogopslag
  hoeveel er mist en hoeveel klaar is.
- **Op de telefoon eerst alleen de lijst.** Een deel opent als eigen scherm
  (`energie.html#aansluiting`), met *‹ Energie* terug naar de lijst. Kwam je
  uit de lijst, dan is dat gewoon een stap terug; kwam je rechtstreeks op een
  deel, dan vervangt de lijst het adres.
- **Onderaan Vorige en Volgende**, op de telefoon en op de wand, in de
  volgorde van de lijst. Ze vervangen het adres: terug gaat naar de lijst en
  niet langs elk deel.
- **Op de wand geen kolom met uitleg meer.** *Waarvoor dit nodig is* en *Waar
  vind je het?* zitten achter de knop *Waarvoor is dit?* onderaan, naast Vorige
  en Volgende; bovenin botste een knop met wat een deel daar zelf toont (de
  temperatuur bij Comfort). Het gekozen deel krijgt de hele breedte; Energie
  zet Zonnepanelen, Meters en Contract en prijzen in twee kolommen. Zo past elk
  deel zonder scrollen; alleen de lijst met versies mag in zijn vak schuiven.
  Een paginatest houdt dat zo.
- **Comfort:** hoe het nu gaat in een kamer staat bovenin het kamervak, naast
  de naam, en niet meer in de kolom ernaast. Daar komt ook wat het huis
  leerde, als dat er komt.
- **Je huis** (de indeling) heeft zijn eigen opbouw en blijft zoals hij is.

---

## 164. De wand als niemand kijkt, en de weergave per account

*Onderwerp: weergave · Status: aangevuld door 165*

De tweede stap van besluit 162, op 18 oktober 2026. De bewoner had de
nachtstand, rust overdag en eenvoudig of uitgebreid al gezien in de schetsen
(`design/app2/Wand-Nacht.html` met `#rust` en `#kiezen`, en
`Thuis-Tel-Eigen.html#weergave` en `#eenvoudig`), en vroeg om een soort
always-on display voor de wand. Hij koos: eigen tijden voor de nacht en ook als
iemand het huis op Nacht zet; één bewegingsmelder kiezen; het scherm donker
kleuren en in Fully Kiosk ook de echte helderheid omlaag; eenvoudig en grotere
letters op de telefoon, op de wand alleen minder beweging; instellen bij het
potlood op de wand; en Weergave achter het tandwiel en onderaan Thuis.

*Besluit:*

- **De nachtstand:** van bedtijd tot de ochtend (standaard 23:00 tot 07:00),
  of als iemand het huis zelf op Nacht zet. De Nacht van de dagdelen telt niet:
  die begint al om 22:00. Na een minuut zonder iemand aan het scherm staan er de
  klok, gedimd, en een donker huis zonder getallen, zonder zon of stromen; met
  *Alles rustig* (of welke kamer koelt of verwarmt) en de temperatuur van twee
  kamers, de slaapkamer eerst, en het weer van morgen. Na wekken komt hij
  terug na weer een minuut zonder iemand.
- **Rust overdag:** na 2, 5 (standaard) of 15 minuten, of uit. Groot de klok,
  de kop van Thuis en het weer van nu en morgen, met het huis zonder getallen.
- **Wekken:** een tik (die doet verder niets), de muis, de bewegingsmelder die
  de hoofdgebruiker koos, aanbellen en "Hé huis". De melder bewaakt de dienst:
  gaat hij aan, dan stuurt de live-stroom `wekken`. Een open bewerkstand,
  "Hé huis", de deurbel, de film en een veld waarin je typt houden de wand
  wakker.
- **Alleen op de wand.** De telefoon rust nooit. Op een pagina om naar te kijken
  (Vandaag, Apparaten, Opbrengst, de Assistent, een kamer) gaat de wand na
  dezelfde tijd terug naar Thuis en rust daar meteen; waar je iets instelt, laat
  hij je met rust.
- **De helderheid:** de app kan het scherm alleen donkerder kleuren. Draait de
  wand in Fully Kiosk, dan gaat 's nachts ook de echte helderheid omlaag en bij
  wekken terug naar wat hij was.
- **Instellen:** bij het potlood op de wand, *Als niemand kijkt*, alleen voor
  de hoofdgebruiker of een beheerder, voor de hele wand. Bewaard in
  `voorkeuren.json` (`wand.niemand`), net als de kaarten.
- **Weergave per account,** op elk scherm waar je inlogt (`weergave` bij je
  account): *eenvoudig* (geen getallen op het huis, Vandaag in één zin, geen
  *Thuis aanpassen*), *grotere letters* (de tekst een maat groter) en *minder
  beweging* (geen lopende stromen, geen ademende bol, geen overgangen). Eenvoudig
  en grotere letters gelden in de telefoonstand: de wand schuift nooit, dus daar
  alleen minder beweging. Te kiezen onderaan Thuis (*Weergave*, ook in eenvoudig)
  en achter het tandwiel. De pagina onthoudt het ook zelf, zodat hij meteen
  goed staat; de dienst heeft het laatste woord.

*Wat afviel:* de Nacht van de dagdelen als bedtijd (dan al om 22:00); elke
melder in huis laten wekken (een gang 's nachts is geen kijker); grotere
letters op de wand (past niet zonder schuiven); de hele pagina vergroten (dan
past het huis niet meer).

---

## 165. Het scherm aan de wand: always-on overdag en 's avonds, 's nachts uit

*Onderwerp: weergave · Status: geldig*

Een aanvulling op besluit 164, dezelfde dag. De bewoner zag wat er in te
stellen was en zei: "alleen voor het scherm aan de wand. telefoon of laptop
hebben hier niks aan", en wilde een dagstand, een avondstand na zonsondergang
en een nachtstand die uit is. Hij koos: het display als always-on, met
instelbaar hoe lang het aan blijft zonder beweging (1, 5, 15 of 30 minuten);
beweging zet het weer aan, een tik of "Hé huis" opent de app; ook uit als er
niemand thuis is. De schets `design/app2/Wand-Nacht.html` kreeg `#uit` en een
nieuw paneel.

*Besluit:*

- **Alleen het scherm aan de wand:** het account dat bij Bewoners een scherm is
  (besluit 149). Een telefoon, een laptop of een bewoner op een breed scherm
  doet nooit mee. Zonder inlog (de NAS op het thuisnetwerk) is er geen scherm,
  dus ook geen always-on.
- **Always-on** na 2, 5 (standaard) of 15 minuten zonder iemand aan het scherm,
  of uit: zolang de zon op is de dagstand (de rust uit besluit 164), na
  zonsondergang de avondstand (wat in besluit 164 de nachtstand was: de klok
  gedimd, een donker huis, alles rustig en het weer van morgen). In Fully Kiosk
  gaat de helderheid 's avonds omlaag.
- **De nachtstand is uit:** van bedtijd tot de ochtend (standaard 23:00 tot
  07:00), of als iemand het huis op Nacht zet, gaat het scherm uit na de tijd
  zonder beweging (standaard 5 minuten). Zwart, en in Fully Kiosk echt uit.
- **Uit als niemand thuis is** (standaard aan): volgens de aanwezigheid van de
  bewoners, of als het huis op Afwezig of Vakantie staat. Komt er iemand
  thuis, of wordt het ochtend, dan komt het display terug.
- **Beweging** van de gekozen melder zet het display aan, niet de app; na de
  tijd zonder beweging gaat het weer uit. Zonder melder telt alleen een tik.
  **Een tik, "Hé huis" en aanbellen** openen de app.

*Wat afviel:* een schakelaar "dit scherm is de wand" in de browser (het scherm
bij Bewoners zegt het al); het scherm ook overdag uit na een tijd zonder
beweging (dan is het geen always-on meer); een tweede wachttijd voor de nacht.

---

## 166. Negentien punten van de bewoner: assistent, huis, inrichten en de wand

*Onderwerp: weergave · Status: geldig*

Op 18 oktober 2026 liep de bewoner de app op de tablet, de pc en de telefoon
na en kwam met negentien punten: tekst die buiten de vraagbalk viel, een
assistent die bleef zeggen dat hij het niet begreep, "app" uitgesproken als
"ap", het weer van morgen bij een vraag over vandaag, bewegingsgolven buiten
het huis, een huis en knoppen die op 16:9 buiten beeld vielen, panelen en een
airco op zolder die niet klopten, een inrichten dat op punten onduidelijk was,
en Thuis op de wand dat niet aan te passen was. Tussendoor: de droger hoort ook
op het always-on display (besluit 165), en "Er draait niets" terwijl de droger
draait. Hij koos uit voorstellen: schermen per scherm instellen vanaf elk
apparaat, kamers verplaatsen met slepen én pijltjes, buiten één lijst met
delen, de stap Apparaten helemaal in de stap zelf, en op de wand pijltjes en
"+ Kaart".

*Besluit:*

- **De assistent** zegt "niet begrepen" of "niet verstaan" één keer per
  gesprek; hoort hij daarna weer alleen ruis, dan stopt hij stil. Hardop noemt
  hij bij "niet begrepen" zelf twee voorbeelden (op het scherm zijn het
  knoppen). "App" klinkt als "ep". Het weer zonder "morgen" erbij gaat over
  vandaag: een eigen vraag `weer`, met het weer van de rest van de dag en wat er
  vandaag van het dak komt, niet de verwachting van morgen.
- **Het huis:** bewegingsgolven midden op de vloer van de kamer en niet groter
  dan de kamer (ze stonden halverwege de achtermuur, onder het dak boven de
  nok). De airco onder het dak hangt tegen de linkermuur als die hoog genoeg is,
  anders op de achtermuur net links van de nok; de droger staat er niet onder,
  en past de naam van de kamer er niet naast, dan staat die laag aan de
  voorkant. Precies zoveel panelen als er liggen, in rijen; bij beide kanten de
  voorkant rechts en de achterkant links, op Thuis en bij Inrichten hetzelfde
  (`huismodel.panelenOpDak`). Een tuinhuis dat een eigen ruimte is, is apart
  aan te tikken. Een losse garage achter de oprit en een carport boven de auto
  horen erbij.
- **Beeld:** de vraagbalk op de wand blijft één regel. In Inrichten vult het
  huis zijn vak op elk schermformaat en blijft Volgende altijd in beeld; de
  prijzen hebben plek voor vijf cijfers achter de komma.
- **De droger:** draait er een programma en heeft geen kamer iets nodig, dan
  zegt de kop op Thuis "De droger draait" in plaats van "Er draait niets". Op
  het always-on display staat de droger met zijn ring en eindtijd, overdag als
  tegel naast het weer en 's avonds als regel.
- **Inrichten:** apparaten en wat verwarmt of koelt zijn gescheiden; het getal
  apparaten telt het klimaat niet meer mee, en de lijst heeft overal een ×. De
  stap Apparaten toont alles per kamer; een apparaat aantikken geeft
  verplaatsen en weghalen, zonder uitstap. Een kamer verplaats je met ← en → in
  het vak, of door hem in het huis te slepen naar een andere kamer, ook op een
  andere etage. Buiten is één lijst met delen (met garage en carport); onder een
  deel dat aan staat kies je welke ruimte uit Home Assistant erbij hoort. De
  soorten binnen kregen bijkeuken, kelder en garage. Een bewoner aantikken geeft
  de naam, thuis volgens, de plek in de volgorde en het comfort.
- **Een scherm per scherm instellen:** het hele scherm en luisteren naar
  "Hé huis" bewaart de dienst per scherm (`opties` bij Bewoners), in te
  stellen bij Inrichten › De wand en bij Bewoners, vanaf elk apparaat. De
  tablet neemt het over bij de volgende pagina; niets gekozen is zoals de tablet
  het zelf had.
- **Thuis op de wand:** per kaart ▲ en ▼, want tikken werkt op elke tablet en
  slepen niet altijd, en bovenin "+ Kaart". Past een kaart niet, dan wijkt de
  onderste, en het blad zegt welke; zo komt ook Favorieten op de wand.

*Wat afviel:* een losse knop "Bekijk alle apparaten" die het inrichten verliet;
de garage alleen als soort binnen (een losse garage staat buiten); het
always-on display zijn eigen droger laten tekenen (het neemt de kaart van
Thuis over, zodat er één plek is die weet wanneer hij klaar is); slepen als
enige manier op de wand.

---

## 167. Achttien punten van de bewoner: de wand, de droger, instellingen en inrichten

*Onderwerp: weergave · Status: geldig*

Op 18 oktober 2026 kwam de bewoner met zeventien punten en screenshots, en
daarna een achttiende: de droger zei "Draait, klaar rond 15:55" met 0 minuten
op de ring, terwijl hij allang klaar was. De rest: de droger stond midden in de
kamer; de kaarten op de wand konden niet schuiven, zodat er nooit meer dan vier
vakken pasten; "Als niemand kijkt" stond bij het potlood, Dit scherm bij
Bewoners en toegang, en de tijden waren onduidelijk; Inloggen zei alleen wie je
was; buiten had dezelfde soorten als binnen; Meten met en de regeling stonden
bij Kamer en niet bij Verwarmen en koelen; "van je dak" en "verwacht, de dag
ervoor"; Inrichten sprong naar boven bij elke keuze en kon geen radiator
toevoegen; de Nest werd behandeld als iets waar iets aan hangt; Apparaten op
zon waren niet uit te zetten; Licht en screens was leeg; "Automatisch" deed
niets; en Onderhoud zei "Alle batterijen en filters" terwijl Thuis een lege
batterij liet zien. Hij koos uit voorstellen: Weergave in drie delen, wie je
bent bovenaan Bewoners, het percentage zelf gebruikt erbij in Je panelen, buiten
een lijst zoals binnen, de Nest als thermostaat van de ketel, alles over licht
en screens bij Functies, bij Automatisch alleen uitleg, en de droger "klaar"
tot de deur opengaat.

*Besluit:*

- **De droger:** de dienst leest ook de resterende tijd (of de eindtijd) en de
  voortgang van het programma (`remainingTime`, `programProgress`). Bij Home
  Connect Alt volgen die vanzelf uit de duursensor, met dezelfde naam ervoor;
  voor een nieuw apparaat vindt de app ze bij hetzelfde apparaat in Home
  Assistant. Is de resterende tijd 0 of de voortgang 100%, terwijl de status
  nog "Loopt" zegt, dan is het drogen klaar en draait de trommel tegen kreuken:
  de uitleg krijgt `doneSinceMs`, Thuis zegt "De droger is klaar", de kaart
  "Klaar sinds 15:40, draait nog tegen kreuken" met een groene ring, tot de
  status verandert (de deur open, of de kreukbescherming klaar). Zonder die
  sensoren telt de start plus de duur, met tien minuten speling. In een pauze
  of een uitgestelde start is hij nooit klaar. De regeling verandert niet: het
  programma loopt, dus de droger start niet opnieuw.
- **De droger in de tekening** staat tegen de achtermuur, rechts van het raam,
  en niet midden in de kamer; helemaal rechts valt de achterwand achter de muur
  ernaast.
- **De wand:** de kaartenkolom schuift zelf, zoveel kaarten als je wilt; de
  dienst houdt de wand niet meer binnen vier vakken. Staat er meer onder de
  rand, dan loopt de onderste kaart zacht weg. Bij het aanpassen alleen de greep
  als icoon en het oog; de woorden "Schuif" en "1 vak" en de pijltjes ▲ ▼ van
  besluit 166 zijn weg. Sleep je naar de rand, dan schuift de kolom mee.
- **Weergave bij Functies,** onder een eigen kopje, in drie delen: Dit scherm
  (volledig scherm, alleen in Home Assistant), Always-on display (een
  schakelaar; uit is de rest grijs; verschijnt na 2, 5 of 15 minuten zonder
  aanraken) en Scherm uit ('s nachts van–tot, als niemand thuis is, na 1, 5, 15
  of 30 minuten zonder beweging, en wekken door beweging). Elk deel zegt in één
  zin wat de tijden doen. Het paneel bij het potlood en Dit scherm bij Bewoners
  en toegang zijn weg.
- **Inloggen** is geen eigen deel meer: bovenaan Bewoners staat "Je bent
  Ricardo, beheerder", met Uitloggen alleen als de app zelf om de inlog vraagt.
- **Buiten** heeft een eigen lijst zoals Soort kamer, met een voorstel uit de
  naam: achtertuin, voortuin, zijtuin, oprit, carport, terras, balkon,
  dakterras, tuinhuis of schuur, en een losse garage. De zones buiten hebben ook
  een eigen lijst: gazon, border, terras, tuinhuis of schuur, moestuin, vijver,
  pad, speelplek, oprit en carport. Een zone Tuinhuis tekent het huisje in de
  tuin; "In de tekening" heeft alleen nog "Auto op de oprit".
- **Verwarmen en koelen** heeft Meten met en de regeling van de kamer; het
  tabblad Kamer niet meer.
- **De thermostaat van de cv-ketel:** bij Energie › Verwarming (en bij
  Inrichten) kies je welke thermostaat de ketel aanzet; niets gekozen is het
  voorstel uit Home Assistant, een thermostaat die verwarmt, niet koelt en geen
  radiatorknop is (de Nest). In zijn kamer heet hij "Thermostaat van de
  cv-ketel", zonder "Wat hangt eraan?". Een radiator of vloerverwarming op water
  gaat aan "met de thermostaat van de cv", een slimme radiatorknop of met de
  hand; dan hoeft er geen apparaat gekozen te worden, en de thermostaat blijft
  in zijn eigen kamer. Inrichten heeft hetzelfde formulier om iets toe te
  voegen, en blijft staan waar je was in de lijst.
- **Apparaten op zon** hebben elk een schakelaar, ook de droger uit de
  configuratie (`opZonUit` in de antwoorden haalt hem eruit bij de volgende
  start).
- **Licht en screens** staat alleen nog bij Functies: bedienen of alleen kijken,
  per kamer de lampen, scènes en screens met een schakelaar om er een uit de
  app te halen (dat is verbergen in de indeling), en bij een screen of hij zijn
  stand terugmeldt. Het deel bij Regeling is weg.
- **De stand van het huis:** een tik op "Automatisch" opent een blad met de
  standen, wat ze doen, wat er nu geldt en wanneer de klok verandert. Kiezen
  kan nog niet: de stand stuurt via Home Assistant de verwarming, en dat is
  klimaat (besluit 15).
- **Onderhoud** bij de meldingen kijkt naar dezelfde batterijen en filters als
  de sleutel op Thuis, met een geel stipje en wat er bijna op is.
- **Teksten:** "van je dak" is overal "van je panelen"; "verwacht, de dag
  ervoor" is "verwacht vandaag". Je panelen bij Opbrengst noemt ook het
  percentage dat je zelf gebruikte.

*Wat afviel:* de stand van het huis nu al kiezen (dat is een schrijfdeur naar
het klimaat, pas in stap B); een vierde deel Leesbaarheid bij Weergave (die
staat onderaan Thuis); de kaarten op de wand in vakken houden met een maximum;
de droger meteen van Thuis halen als het drogen klaar is.

## 168. Favorieten per kamer, en de dagstand en avondstand van de wand

*Onderwerp: weergave · Status: geldig*

Op 18 oktober 2026, op de tablet aan de wand: het blad om favorieten te kiezen
begon met een lange lijst scènes (sommige dubbel), en de lampen kwamen pas
daaronder. Bij het always-on display miste hij de keuze tussen de dagstand en
de avondstand, en wanneer elk ingaat. En bij Inrichten viel de tekst van de
thermostaat weg in de smalle kolom. Hij koos uit voorstellen: per kamer met de
lampen eerst, en vaste tijden met een schakelaar per stand.

*Besluit:*

- **Favorieten kiezen** gaat per kamer, in de volgorde van het huis: eerst de
  lampen, daaronder ingeklapt "Scènes (n)" met de scènes van die kamer, elke
  naam één keer. Een kamer waar je een scène koos, staat open. Hooguit vier,
  zoals besluit 162.
- **Dagstand en avondstand:** de dagstand geldt vanaf het einde van Scherm uit
  (zonder nacht: vanaf zonsopkomst) tot zonsondergang, de avondstand van
  zonsondergang tot het begin van Scherm uit. Eerst volgde de dagstand de zon,
  zodat het in de winter na 07:00 nog avond was. Elk heeft een schakelaar bij
  Functies › Always-on display, met de tijden en de zonsondergang van vandaag;
  zet je er een uit, dan neemt de andere zijn tijd over, en de laatste blijft
  aan (`dag` en `avond` in de voorkeuren van de wand).
- **Inrichten:** de thermostaat van de ketel staat onder de knoppen van
  Verwarming, over de hele breedte.

*Wat afviel:* alleen lampen als favoriet (een scène met één tik blijft handig);
de tijden alleen als uitleg zonder schakelaars.

## 169. Wie er thuis is en wiens comfort geldt: rondjes en een blad

*Onderwerp: weergave · Status: geldig*

Op 18 oktober 2026 stond op Thuis een grote kaart "Comfort van Noor" met een
gele rand: "Ricardo is weg sinds 21:16. Noor staat daarna." en één knop
"Toch die van Ricardo". De bewoner vond dat het een goede herziening nodig had:
de kaart was te groot en klonk als een waarschuwing, de tekst was vaag, de wand
begroette Ricardo terwijl hij weg was, en terugwisselen kon alleen naar de
hoofdgebruiker. Hij koos uit schetsen (Wand-Thuis-Wie, Thuis-Tel-Wie): rondjes,
altijd en rustig, zonder tekst; op de wand bovenin voor de pillen (achter de
begroeting stonden de namen dubbel), op de telefoon rechts van de begroeting;
en een blad om te kiezen.

*Besluit:*

- **Een rondje per bewoner**, met zijn eerste letter: wie thuis is, licht op in
  zijn kleur; wie weg is, blijft grijs; wie gevolgd wordt, heeft een witte ring
  met een klein thermometertje. Thuis is zoals de regeling het ziet, met de rust
  van tien minuten (besluit 147); de begroeting op de wand noemt dezelfde
  mensen. De telefoon begroet wie hem vasthoudt.
- **Een tik opent het blad** "Wiens comfort geldt?": bovenaan "Vanzelf: wie
  thuis is", met wie het nu is en wie er weg is; daaronder elke bewoner, thuis
  of weg, met zijn temperatuur overdag en 's nachts in de eerste kamer die
  verwarmt. Kies je iemand, dan geldt dat tot er iemand thuiskomt of weggaat,
  zoals "toch die van" uit besluit 147. Iedere bewoner en de wand mogen kiezen;
  een gast ziet het blad, maar kiest niet (de dienst weigert het ook).
- **De kaart is weg.**

*Wat afviel:* de rondjes achter de begroeting (de namen dubbel); in de zijbalk
of boven de kaarten; een korte regel "Comfort van Noor" erbij; direct op een
rondje tikken om te wisselen; alleen de hoofdgebruiker laten kiezen.

## 170. Favorieten met pagina's, rookmelders, de gevel op de kaart en wat de wand liet liggen

*Onderwerp: weergave · Status: geldig*

Op 21 oktober 2026, met de app op de Pi en de wand in Home Assistant, een
ronde van de bewoner. Vier vakken favorieten waren te weinig, screens konden
er niet in, en drie plafonnières waren niet uit elkaar te houden. De
avondstand was te donker en bleef soms 's ochtends hangen. De app rekende de
voorgevel op 97°, een kompas binnen tegen de gevel zei 77°. Hij heeft drie
Nest Protects. De assistent ging door op "noise" en kende geen "oké,
bedankt". En drie fouten: de rondjes op Thuis liepen achter op Bewoners, het
beeld bij aanbellen bleef zwart terwijl dezelfde camera in Kamer meteen beeld
gaf, en de wand stond na een tijd op "401: Unauthorized". Hij koos uit de
schetsen Wand-Favorieten en Wand-Rook.

*Besluit:*

- **Favorieten:** twaalf, vier per pagina, met de vinger opzij en stipjes
  eronder. Lampen, scènes en ook screens en het zonnescherm. Elke lamp en elk
  scherm heeft het icoon van zijn kamer klein op zijn eigen icoon, en de naam
  van de kamer in de regel eronder. Een tik schakelt (een scherm gaat open of
  dicht, zonder terugmelding van de laatste opdracht uit, en weet niemand hoe
  hij staat, dan dicht); vasthouden opent het blad in de kamer. Het kiesblad
  heeft bovenaan wat je koos, op volgorde, om te verslepen; daaronder per kamer
  met zijn icoon, en een filter Alles, Lampen, Scènes, Screens.
- **Rookmelders** zijn een eigen soort apparaat: elk apparaat in Home
  Assistant met een sensor voor rook of koolmonoxide (klasse `smoke`,
  `carbon_monoxide`, en `heat` erbij). Ze staan in hun kamer uit Home
  Assistant en schuiven bij Indeling, met een blad met de batterij, de laatste
  test en de datum om te vervangen. Ziet er een rook, koolmonoxide of hitte,
  dan toont elke open pagina een rood alarm, zoals aanbellen (besluit 107):
  waar, sinds wanneer, wat de andere melders zien, en "bel 112". Sluiten houdt
  het weg tot een melder iets nieuws ziet; ziet niemand meer iets, dan gaat het
  vanzelf weg. Bij Meldingen staat waar en wanneer, en daarna onder Eerder;
  ook een batterij die op is en een melder die binnen drie maanden vervangen
  moet. Smart Climate leest alleen: afzetten doe je op de melder.
- **De helderheid van de wand** is vast per stand: overdag (ook in de app) 50,
  75 of 100%, in de avondstand 10, 20, 30 of 50%; standaard 100 en 20.
  Eerst zette de avondstand Fully Kiosk op 12 van 255 en onthield de pagina de
  oude helderheid; laadde de wand 's nachts een andere pagina, dan bleef het
  scherm de ochtend erna gedimd. Met Fully Kiosk dimt de app niet meer extra.
- **De gevel op de kaart:** bij Aanpassen meet een knop de gevels op aan de
  omtrek van het huis in OpenStreetMap (in Nederland uit de BAG). Alleen na een
  tik van de beheerder; de ligging van het huis gaat dan eenmalig naar
  OpenStreetMap, en de omtrek blijft een dag bewaard. Van de vier richtingen
  van het huis wint die het dichtst bij wat er nu staat. Hier: de muren staan
  op 2°, 92°, 182° en 272°, de meting uit de opbrengst gaf 89 tot 93°, ook
  zonder de lage ochtendzon. Het kompas binnen zat er 15° naast, door het staal
  in de muur.
- **De assistent:** "oké, bedankt", "dat was het", "nee, dank je" of
  "welterusten" sluit het gesprek met een kort antwoord, zonder verder te
  luisteren. Wat alleen geluid is ("(noise)", "[Muziek]", of wat Whisper bij
  stilte verzint, zoals "Ondertiteld door de Amara.org-gemeenschap"), telt als
  niets gezegd.
- **De rondjes op Thuis** volgen Home Assistant meteen, en Thuis haalt de
  bewoners elke vijftien tellen. Het comfort wisselt nog steeds pas na tien
  minuten rust (besluit 147); dat laat de ring zien. Dit verandert besluit 169,
  waar de rondjes de rust van de regeling volgden.
- **Het beeld bij aanbellen** komt zoals in Kamer: eerst een plaatje, dan live
  eroverheen. Geeft het gekozen beeld geen plaatje (hier het scherpe beeld van
  de deurbel: fout 500 en een lege stroom), dan het volgende beeld van dezelfde
  camera; komt live niet binnen vijf tellen, dan elke seconde een nieuw plaatje.
- **De 401 op de wand:** in Home Assistant loopt de app via ingress, met een
  sessie die verloopt als de tablet slaapt. Dan gaf Home Assistant zelf 401,
  ging de app naar de inlogpagina, en weigerde Home Assistant ook die. Nu houdt
  de app de sessie elke minuut zelf vast (zoals Home Assistant), vernieuwt hij
  hem bij zo'n 401 en vraagt hij het opnieuw, ook voor de live-stroom. Een 401
  van de dienst zelf gaat nog naar het inloggen.
- **De schuiven bij Comfort** (versie 0.46.1): alleen het bolletje slepen
  verandert de temperatuur, vanaf waar je het pakte. Eerst kwam er tijdens het
  slepen een nieuw bolletje onder de vinger; op de tablet kwamen bewegen en
  loslaten dan niet meer aan, bleef het slepen aan staan, en sprong het
  bolletje naar elke volgende tik op de balk of de pagina.
- **De zolder:** een radiator onder het schuine dak zoekt op de achtermuur een
  plek waar hij rechtop past, en is anders kleiner; eerst stak hij bij een
  kamer tegen de buitenmuur door het dak.

*Wat afviel:* acht of zestien favorieten; een tik die altijd eerst het blad
opent; een pushbericht via Home Assistant bij rook (een nieuwe schrijfdeur);
alleen een regel bij Meldingen; de kompasmeting invullen; de ligging uit de
opbrengst bijstellen met de ochtendzon weggelaten (het verschil was 1°).

## 171. Bijwerken vanuit de app: een melding, wat er nieuw is en een knop

*Onderwerp: weergave · Status: geldig*

Op 21 oktober 2026 vroeg de bewoner of de app zelf kan zeggen dat er een
update is: een melding, en bij een tik een venster met de vernieuwingen en een
knop om bij te werken. Tot nu toe stond een update alleen in Home Assistant,
bij Instellingen › Updates, en kwam "Wat is er nieuw" pas na het bijwerken
(besluit 136).

*Besluit:*

- **Waar de app het ziet:** in de add-on heeft Home Assistant voor Smart
  Climate een `update.`-entiteit (titel "Smart Climate"), met de versie die er
  is en de nieuwste. Staat die aan, dan komt er bij Meldingen "Versie 0.47.0
  staat klaar"; na het bijwerken staat hij onder Eerder. Alleen in de add-on:
  de NAS rolt zichzelf uit (besluit 152) en ziet de update van de Pi niet.
- **Wat er nieuw is** komt uit `addon/CHANGELOG.md`, dat `npm run changelog`
  maakt uit `NIEUW` in version.ts; een test houdt ze gelijk. De Supervisor
  leest het bestand van GitHub en Home Assistant geeft het als releasenotes
  van de nieuwste versie (`update/release_notes`, alleen lezen). Zo kent de app
  wat er in een versie staat die hij zelf nog niet heeft. Het venster toont
  elke versie na die van nu; Home Assistant laat dezelfde tekst zien.
- **Bijwerken** is een nieuwe smalle schrijfdeur: `update.install` op precies
  de eigen update-entiteit, zonder velden; de client laat verder niets door.
  Alleen de beheerder ziet de knop, en de dienst toetst het ook. Daarna start
  de add-on opnieuw; de pagina kijkt elke vijf tellen en laadt vanzelf als de
  nieuwe versie draait. Met automatisch bijwerken aan in Home Assistant (zoals
  op de Pi) komt een update meestal vanzelf, en verdwijnt de melding weer.

*Wat afviel:* bijwerken vanuit de pagina met de inlog van Home Assistant (dan
werkt het niet in de losse app op de telefoon); wat er nieuw is van GitHub
halen (een vreemde site voor elke kijker); de melding ook op de NAS.

*Aangevuld 21 oktober 2026: ook op de wand als niemand kijkt.* De bewoner zag
de melding op de telefoon, maar niet op de wand. De melding is voor iedereen
dezelfde, en de knop Bijwerken krijgt elk account dat in Home Assistant
beheerder is, ook dat van de tablet. Maar de wand staat meestal in het
always-on display (besluit 165), en daar is de bel niet te zien. Nu staat een
nieuwe versie ook op het display, overdag als tegel naast het weer en
's avonds als regel; een tik erop wekt de wand en opent meteen wat er nieuw is,
met Bijwerken. Versie 0.48.1.

*Aangevuld in 0.261.1 (29 november 2026): ook op beta.* In een proefhuis zag
de app nooit een update, en zoeken vond niets. Bijwerken kon alleen via Home
Assistant.

- **De naam:** de add-on heet daar "SunArc beta" (besluit 336), en de app zocht
  alleen "SunArc" en "Smart Climate". De app gebruikt nu de naam die de
  Supervisor geeft. Staan beide add-ons naast elkaar en is die naam nog niet
  bekend, dan kiest de app geen van beide, zodat hij nooit de andere bijwerkt.
- **Het nummer:** `-beta` telt niet mee in het vergelijken. Anders zag de app
  een kleine stap, zoals van 0.261.0 naar 0.261.1-beta, nog steeds niet.
- **Wat er nieuw is:** op beta staat alles sinds de vorige uitgave op main onder
  één versie. De app haalt eraf wat in zijn eigen `nieuw.json` staat.

*Aangevuld in 0.262.3 (30 november 2026): alleen een versie die nog niet
draait.* In een proefhuis zei de bel na het bijwerken nog minutenlang dat de
nieuwe versie klaarstond. Home Assistant liet de update zo lang klaarstaan. Het
venster vergeleek die al met de versie die draait, de bel en de dienst achter
Bijwerken niet. Ze gebruiken nu alle drie `versieKlaar` in `bijwerken.ts`.

---

## 172. De app is af: opruimen, wat er nog komt, en talen later

*Onderwerp: visie en principes · Status: geldig*

Op 21 oktober 2026 zei de bewoner dat de app functioneel af is, en vroeg om een
rapport: wat in de besluiten nog open staat, wat nog op dit huis leunt, hoe de
app sneller en stabieler kan, wat een nieuwe gebruiker in Home Assistant moet
klaarzetten, en of apparaten op zon in de voorrang kunnen. Daaruit volgde een
stappenplan; dit zijn de keuzes die hij erbij maakte.

*Besluit:*

- **Talen komen later, in deze volgorde: Engels, dan Duits.** Besluit 86 blijft
  staan, maar wordt nu nog niet gebouwd. Wat nu verandert, maakt het straks
  goedkoper: teksten en woordenlijsten op één plek.
- **Wat uit de besluiten nog komt:** een lichte versie en een eigen accentkleur
  (87), en die kleur **per bewoner**: de app toont de kleur van wie er thuis is
  en wiens comfort geldt; de vier kaarten voor Thuis, de auto, de batterij,
  deze maand en de deurbel (162); een melding op de telefoon via de app van
  Home Assistant (79); en een eigen koppeling, zodat Assist van Home Assistant
  Smart Climate kan vragen zonder dat je YAML plakt (91).
- **Apparaten op zon in de voorrang:** een derde lijst *Op zon* bij Comfort ›
  Voorrang, met de kamers die op zon opwarmen of koelen en de apparaten op zon
  in één volgorde. Comfort gaat altijd voor (85). Gebouwd in besluit 176.
- **Opruimen, zonder dat de bewoner iets merkt:**
  - de gewone kamerwoorden en hun lidwoord staan op één plek
    (`kamerwoorden.ts`, en dezelfde lijst in `basis.js`, met een test die ze
    gelijk houdt). Eerst stonden ze vijf keer in de code, net anders, en zei de
    app "de kantoor" en "in de tuinhuis";
  - de versiestempels achter de scripts komen uit de pagina's zelf, niet uit
    een lijst met de hand; die vergat de microfoon op Assistent en het
    huismodel bij Energie. Nu merk je dat nog niet, want de app vraagt elk
    bestand opnieuw na; zodra de browser ze mag bewaren wel;
  - de schetsen van ontwerp 1 (29 MB) zijn uit de repository; `ONTWERP.md`
    blijft. Home Assistant haalt de repository op bij het toevoegen van de
    add-on;
  - de naam van een huisgenoot en een kind in de tests en het commentaar is
    vervangen door een verzonnen naam. De echte namen van entiteiten in het
    gereedschap voor dit huis en in het oude systeem blijven: die moeten
    kloppen met Home Assistant.
- **Versie 0.47.1.**

*Wat afviel:* de schermafbeeldingen van ontwerp 2 (110 MB) uit de repository
halen; die blijven, als maatstaf naast de schetsen (104). Talen meteen
bouwen.

---

## 173. Sneller: bewaren, inpakken, en het huis één keer uitrekenen

*Onderwerp: weergave · Status: geldig*

Stap 2 uit het stappenplan van besluit 172, op 21 oktober 2026. Gemeten op
de pc met een nagebootst huis van 3.000 entiteiten: het huis uitrekenen kost
7 ms per keer (op de Pi ruwweg drie keer zoveel), het antwoord is 118 kB, en
Thuis vraagt het elke 15 tellen, Kamer elke 5, per open scherm. Een pagina
laadt 8 tot 12 scripts en opmaak (Thuis 393 kB), en vroeg elk daarvan bij elk
bezoek opnieuw na.

*Besluit:*

- **Wat een versiestempel heeft, mag de browser bewaren.** Een script of
  opmaak met `?v=` in het adres (frontend/build.js, besluit 172) krijgt
  `immutable` en een jaar; verandert het bestand, dan verandert het adres. Een
  pagina zelf blijft altijd navragen. Zo kost een tab openen één vraag voor de
  pagina in plaats van tien tot twaalf, en achter Ingress gaat elke vraag door
  Home Assistant.
- **Inpakken buiten Ingress.** Scripts, opmaak, pagina's en antwoorden vanaf
  1 kB gaan ingepakt (brotli, anders gzip) als de browser dat kan. Thuis wordt
  ongeveer een kwart, het huis ongeveer een tiende. Achter Ingress niet: daar
  pakt de Supervisor het weer uit en pakt Home Assistant zelf in. De ingepakte
  bestanden bewaart de dienst tot ze veranderen.
- **Het huis één keer uitrekenen per verandering.** Elke verandering in Home
  Assistant die het huis raakt telt een versie op; zolang die versie, de
  registers, de configuratie, het laatste besluit, de indeling, de functies en
  de aansluiting gelijk zijn, geeft de dienst het bewaarde huis, hooguit tien
  tellen lang (de kleuren van scènes en de meting van de ligging veranderen
  zonder dat de dienst het ziet).
- **Niet gedaan, en waarom:** het opzoeken van de rookmelders bij elke
  verandering kost 0,2 ms en blijft zoals het is. De film en de rondleiding pas
  laden als je ze opent scheelt na het bewaren alleen nog het inlezen, een paar
  milliseconden.
- **Versie 0.48.0.**

*Wat afviel:* de bestandsnamen zelf een hash geven (`thuis.3f2a.js`): het
stempel achter het adres doet hetzelfde zonder dat elke verwijzing verandert.

---

## 174. Het huis en wie er thuis is, live

*Onderwerp: weergave · Status: geldig*

Stap 3 uit het stappenplan van besluit 172, op 21 oktober 2026. Thuis vroeg
het huis en wie er thuis is elke 15 tellen op, Kamer het huis elke 5, per open
scherm en ook 's nachts als er niets veranderde. Een lamp die je in Home
Assistant aanzette, zag je pas na een paar tellen.

*Besluit:*

- **De dienst zegt het als er iets veranderde,** over de live-verbinding die
  er al was voor de besluiten, de deurbel en het rookalarm (`event: huis` en
  `event: bewoners`). De pagina haalt het daarna zelf op, ingepakt waar dat
  kan (besluit 173); de live-verbinding zelf wordt niet ingepakt, dus daar gaat
  alleen een vingerafdruk over.
- **Meteen wat je bedient of ziet bewegen:** lampen, schermen, scènes,
  klimaat, camera's, beweging, rookmelders, en wie er thuis komt of weggaat,
  binnen een derde tel. **Rustig wat verschuift:** een temperatuur, verbruik of
  batterij na twee tellen, en de pagina telt dat hooguit eens per 15 tellen
  (Thuis) of 5 (Kamer), zoals ze het eerst zelf vroeg. Na elk besluit ook
  rustig, want de stand van de kamers hangt eraan.
- **Alleen als het huis echt anders is:** de dienst rekent het huis uit
  (besluit 173 bewaart het) en vergelijkt een vingerafdruk; gelijk is geen
  bericht. Zonder open pagina doet hij niets.
- **Alleen in beeld:** een pagina op de achtergrond haalt niets op, en haalt
  het in zodra ze weer in beeld is. Valt de verbinding weg en komt ze terug,
  dan haalt de pagina het huis en de bewoners meteen opnieuw.
- **De terugval blijft:** Thuis en Kamer laden elke minuut alles opnieuw,
  zoals ze al deden, voor als de live-verbinding er niet is.
- **Gevonden onderweg:** zonder besluit om mee te sturen (een verse
  installatie) ging de live-verbinding pas bij de eerste ping open, na 25
  tellen; de pagina toonde dan na 15 tellen "geen verbinding". Nu gaat ze
  meteen open.
- **Versie 0.49.0.**

*Wat afviel:* het hele huis over de live-verbinding sturen (ruim 100 kB,
niet ingepakt, bij elke meting); alleen wat veranderde sturen en de pagina het
laten samenvoegen (elke soort apparaat een eigen regel in de app, voor weinig
winst na het inpakken).

---

## 175. Op je startscherm, en de favorieten zoals de kaart

*Onderwerp: weergave · Status: geldig*

Gevraagd door de bewoner op 21 oktober 2026, tussen de stappen van besluit 172
door: een snelkoppeling op het startscherm van Android met het icoon van de
app; bij de favorieten de zone in plaats van de etage, vasthouden naar de lamp
zelf, en de gekozen favorieten als tegels met een greep; en twee dingen op
Bewoners.

*Besluit:*

- **Op je startscherm** staat bij Functies › Weergave. Met het eigen icoon kan
  alleen als Chrome de app installeert: over https en buiten Home Assistant.
  Kan dat (`beforeinstallprompt`), dan een knop die het vraagt. In de app van
  Home Assistant kan het niet; staat de eigen poort open (besluit 160), dan een
  knop die Smart Climate in Chrome opent, met het adres om te kopiëren;
  anders de vijf stappen om de eigen poort via Tailscale te openen, met het
  adres van dit huis erin (uit dat van Home Assistant: een adres op `ts.net`
  geeft `smartclimate.<tailnet>.ts.net`). Daaronder de snelkoppeling van Home
  Assistant zelf, met een icoon van Home Assistant. De dienst zegt bij
  `/api/startscherm` of de eigen poort er is en op welk adres hij gebruikt is.
  Tailscale mag daarom in de teksten van de app; de tekstcontrole van besluit
  131 verbiedt het niet meer.
- **Een favoriet noemt zijn zone:** staat een lamp of scherm in een zone van een
  open ruimte, dan die zone en zijn icoon; anders stond bij elke plafonnière
  van een samengevoegde begane grond de naam van die ruimte.
- **Vasthouden opent het apparaat:** dat deed het adres al, maar op de telefoon
  staat het blad onder de tekening; nu gaat de pagina er één keer naartoe.
- **De gekozen favorieten** staan bovenin het kiesblad als dezelfde tegels als
  op de kaart, met hun plek en een greep. Slepen kan alleen aan de greep, zodat
  het blad onder de vinger blijft scrollen; met de pijltjes één plek opzij of
  een rij op en neer.
- **Bewoners op de telefoon:** thuis of weg en "geldt nu" onder de naam; ernaast
  bleef er voor de naam één woord per regel over.
- **Iemand erbij in de add-on:** de QR-code wijst naar Smart Climate in Home
  Assistant, niet naar het adres binnen Home Assistant dat alleen werkt voor
  wie er al is. Elk vak op Bewoners tekent apart; lukt er een niet, dan zegt
  dat vak wat er misging. Waarom de vakken op de Pi leeg bleven, is nog niet
  gevonden: op de NAS en in de test staan ze er.
- **Versie 0.50.0.**

*Aangevuld 21 oktober 2026.* Op de Pi staan de vakken er met 0.50.0 wel; de
QR-code kwam pas na even. Op de telefoon viel bij Volgende het begin van een
lange titel weg ("leutel voor de assistent"): de titel mocht niet afbreken en
stond rechts uitgelijnd. Nu breekt hij af, en de paginatest meet waar de tekst
begint. Versie 0.50.1.

*Aangevuld 23 oktober 2026.* Op de Pi nagelopen: de eigen poort via de dienst
`svc:smartclimate` in de Tailscale-add-on werkt, en de app staat met het eigen
icoon op de telefoon. In Tailscale hoorde er naast de tag en de dienst ook een
toegangsregel bij (`autogroup:member` naar `svc:smartclimate` op `tcp:443`);
die staat nu in de README van de add-on. De knop Open in Chrome had zijn tekst
niet in het midden: een link met de knopstijl centreert nu altijd, zoals een
echte knop. En met de app van de NAS en die van de Pi naast elkaar stonden er
twee gelijke iconen: een eigen server (de NAS, die beta volgt) geeft nu een
eigen manifest, "Smart Climate beta", met een label BETA op het icoon
(`frontend/tools/beta-icoon.py`). Versie 0.59.8.

---

## 176. Apparaten op zon in de voorrang: een lijst Op zon

*Onderwerp: kern en regeling · Status: geldig*

Stap 4 uit het stappenplan van besluit 172, op 21 oktober 2026. De bewoner
koos een derde lijst bij Comfort › Voorrang, en niet een schakelaar per
apparaat. Tot nu toe kreeg een apparaat op zon, zoals de droger, alleen wat de
kamers overlieten (besluiten 85 en 98).

*Besluit:*

- **Comfort gaat altijd voor.** Comfort en bijspringen besluiten eerst, zoals
  altijd. De lijst Op zon ordent alleen wat er daarna over is: de kamers die op
  zon opwarmen of koelen, en de apparaten op zon, in één volgorde.
- **In de configuratie** heet dat `sunOrder`: een lijst van
  `{ kind: "zone" | "deferrable", id }`. Wat er niet in staat, komt achteraan:
  eerst de zones op hun voorrang per richting, dan de apparaten. Zonder
  `sunOrder` rekent de regeling precies zoals eerst.
- **In de arbiter** vraagt een apparaat dat op zon wacht zijn deel op zijn plek
  in die volgorde, net als een start: het past als het vrije overschot (min
  `stopImportW`) zijn geschatte vermogen draagt, en er deze ronde nog niets
  startte (besluit 68) en de stabilisatie niet loopt. Krijgt het zijn deel, dan
  telt dat als de start van deze ronde: een airco daarna wacht een ronde. In de
  schaduw start het apparaat niets en begint er geen stabilisatie; de droger
  zegt alleen "zou nu starten". Wat er vóór het overschot al vaststaat (draait,
  niet klaar, de hoofdzekering, klaar voor), blijft zoals in besluit 98 en 101.
- **In de app** staat Op zon als derde lijst bij Voorrang, alleen als er een
  apparaat op zon is, met omhoog en omlaag. Hij gaat pas naar de regeling als
  de bewoner hem verandert; zolang staat er de gewone volgorde. Bewaard in
  `comfort.json` als `voorrang.zon`, met `soort` kamer of apparaat.
- **Eerlijk erbij:** een apparaat dat draait, gaat niet terug. Staat de droger
  boven de zolder, dan krijgt de zolder die middag minder zon om voor te koelen.
  Dat staat onder de lijst.
- **Bewaakt** met een test van de volgorde (de droger vóór en na de zolder, te
  weinig zon, comfort dat voorgaat), een regel over 3.000 gegenereerde
  toestanden dat comfort met of zonder volgorde precies hetzelfde besluit en de
  droger nooit een opdracht krijgt (de droger kreeg zijn deel in 141 ervan), de
  configuratie, het comfortbestand en de pagina.
- **Versie 0.51.0.**

*Wat afviel:* een schakelaar per apparaat ("gaat voor de kamers op zon"),
eenvoudiger maar met minder keus; de droger ook vóór comfort laten gaan.

---

## 177. Universeel, deel 1: het wekwoord mee, Assist zonder NAS, en meldingen live

*Onderwerp: uitrol en beheer · Status: geldig*

Stap 5 uit het stappenplan van besluit 172, op 21 oktober 2026, met een punt
van de bewoner erbij: een melding zoals een nieuwe versie kwam pas als je van
tab wisselde.

*Besluit:*

- **Het wekwoord "Hé huis" gaat mee in de add-on** (`addon/wekwoord/`,
  207 kB, getraind op Piper-stemmen, zonder opname van een bewoner). Bij het
  starten zet `run.sh` het in `/share/openwakeword`, waar de
  openWakeWord-add-on eigen wekwoorden zoekt, alleen als het daar nog niet
  staat: een eigen getraind wekwoord met dezelfde naam blijft. Daarna één keer
  de openWakeWord-add-on herstarten; dat zegt het logboek en Functies › Praten.
- **Assist zonder het adres van de NAS:** bij Sleutel voor de assistent staat
  nu ook het adres waar Home Assistant zijn vraag stelt. In de add-on is dat de
  naam van de add-on in het netwerk van Home Assistant (`http://<naam>:8099`);
  anders het adres waarop de beheerder de app opent. `ha-assist/` noemt geen
  NAS meer. De eigen koppeling zonder YAML (besluit 91) blijft een volgende
  stap.
- **Meldingen live:** verandert de lijst (een nieuwe versie, een lege batterij,
  of iemand haalt er een weg), dan zegt de dienst het over de live-verbinding
  (`event: meldingen`), en de bel en de open lijst werken meteen bij. Een
  nieuwe versie in Home Assistant zet meteen een ronde in gang, niet pas na
  een minuut.
- **De terugblik zegt met wie hij vergelijkt** (besluit 73): met een regeling in
  YAML "het oude systeem", anders "de apparaten zelf".
- **Geen namen uit dit huis:** "wat is nieuw" noemt de hoofdgebruiker en een
  kamer ernaast in plaats van een naam en de wasruimte van dit huis; zonder
  configuratie valt het weer terug op de tijdzone van de dienst (in de add-on
  die van Home Assistant) in plaats van Amsterdam.
- **Nog niet in dit deel:** regels per land (salderen, daluren), meer merken voor
  apparaten op zon, en het vermogen van het typeplaatje (de badkamer).
- **Versie 0.52.0.**

---

## 178. Universeel, deel 2: regels per land, meer merken, en het typeplaatje

*Onderwerp: configuratie en onboarding · Status: geldig*

De rest van stap 5 uit het stappenplan van besluit 172, op 21 oktober 2026.

*Besluit:*

- **Regels per land, bij Meters en prijzen:**
  - **Daluren:** naast "23 tot 7" en "21 tot 7 (Brabant, Limburg)" ook *eigen
    tijden*: van welk hele uur tot welk, over middernacht of binnen een dag, en
    of het weekend helemaal dal is. Met eigen tijden tellen de Nederlandse
    feestdagen niet als dal (`dalUren: 'eigen'`, `dalEigen`).
  - **Salderen:** "tot 2027", zoals in Nederland, of "geen salderen"
    (`salderen: false`): dan telt alles wat teruggaat meteen tegen de
    vergoeding min de kosten, en vraagt het scherm geen vergoeding boven je
    verbruik. Zonder keuze blijft het Nederlands.
- **Meer merken voor apparaten op zon** dan Home Connect, met de namen van hun
  koppeling in Home Assistant: LG ThinQ (`remote_control_enabled`,
  `current_status`, `remaining_time`), SmartThings van Samsung
  (`remote_control`, `..._machine_state`, `completion_time`) en Miele
  (`mobile_start`, `status`, `remaining_time`). De regeling kent hun woorden:
  `in_use`, `running`, `waiting_to_start`, `paused` en de fasen van een
  programma als bezig; `end` en `program_ended` als klaar; `programmed`,
  `initial`, `standby`, `stop` en `idle` als klaarstaan. Een sensor die alleen
  `status` heet, telt alleen als niets anders past, en nooit die van de deur of
  de batterij.
- **Het typeplaatje** (het open punt over de badkamer): een apparaat kan
  `power.ratedW` hebben, wat het werkelijk trekt. De hoofdzekering (besluit 78)
  rekent daarmee bij een start; het budget blijft `estimatedW`. De app vult het
  in uit het vermogen van een slimme elektrische bron bij Indeling, ook als die
  niet op zon mag: de badkamer houdt 0 W voor het budget en krijgt 1.150 W voor
  de zekering.
- **Terugwinbaar** telt alleen wat de regeling zelf terugschakelt: een
  bijspringer, of een apparaat dat op zon mag. Wat comfort aanhoudt, zoals de
  badkamer, is geen ruimte voor een ander. In dit huis verandert er niets: daar
  zijn dat al alleen de airco's; de replay blijft gelijk.
- **Versie 0.53.0.**

---

## 179. Klaarzetten in Home Assistant, bij Wat je huis kan

*Onderwerp: configuratie en onboarding · Status: geldig*

Stap 6 uit het stappenplan van besluit 172, op 21 oktober 2026. Wat een nieuwe
gebruiker in Home Assistant moet klaarzetten, stond alleen in het rapport van
die dag. Nu zegt de app het zelf.

*Besluit:*

- **Een knop bij Wat je huis kan:** "In Home Assistant", met hoeveel er mist.
  Een tik opent het blad met de lijst, in zeven groepen: de basis (locatie en
  tijdzone, etages en ruimtes), klimaat (thermostaten en airco's, temperatuur
  per kamer), zon en energie (slimme meter, omvormer, Energie-dashboard,
  apparaten op zon), bewoners (een persoon per bewoner met een account, de app
  van Home Assistant voor thuis of weg), gemak (lampen, schermen, camera's en
  deurbel, rookmelders, weer), praten (spraakassistent, wekwoord, taalmodel) en
  de wand en je telefoon (bewegingsmelder, en in de add-on de eigen poort).
- **Drie standen:** klaar (groen), mist voor de regeling (oranje), of maakt een
  functie mogelijk (grijs). Alleen wat de regeling nodig heeft, telt als mist.
- **Waar het staat:** in Home Assistant opent een knop dat scherm van Home
  Assistant (het paneel verandert het adres van Home Assistant zelf en zegt het
  met `location-changed`; het volledige scherm gaat eerst uit). Buiten Home
  Assistant staat erbij waar je het vindt, zoals Instellingen › Personen.
- **Alleen tellen** (besluit 45): de dienst (`/api/klaarzetten`,
  `klaarzetten.ts`) telt etages, ruimtes, apparaten zonder ruimte, personen
  met een account en een telefoon, thermometers in een ruimte, en wat de app
  al vond; een zin noemt nooit een entiteit. Het omvormerpunt zegt het ook als
  de sensor trager is dan eens per twee minuten (besluit 89).
- **Versie 0.54.0.**

---

## 180. De twee grootste bestanden opgeknipt, zonder dat er iets verandert

*Onderwerp: kwaliteitsbewaking · Status: geldig*

Stap 7 uit het stappenplan van besluit 172, op 21 oktober 2026.
`backend/src/web/server.ts` was 2.578 regels en `backend/src/main.ts` 1.733.
Elke wijziging aan de app liep door die twee, en wie er iets in zocht,
scrolde door alles heen; een fout in het ene deel kon een ander deel raken
omdat ze dezelfde toestand deelden.

*Besluit:* knippen langs de naden waar geen gedeelde toestand overheen loopt,
en verder niets veranderen.

- **`web/http.ts`:** wat de webserver over HTTP zelf weet: de soort van een
  bestand, of een verzoek van de eigen pagina komt, een JSON-verzoek lezen met
  een dak, inpakken (besluit 173), een antwoord in JSON, en een bestand uit de
  weergave met zijn versiestempel.
- **`web/live.ts`:** de live-verbinding als eigen klasse (`LiveStroom`): de
  besluiten, aanbellen, het rookalarm, de wand wekken, en dat het huis, de
  bewoners of de meldingen veranderden (besluiten 174 en 177). De webserver
  geeft elke vraag één op één door, en levert het besluit en het huis aan.
- **`web/server-opties.ts`:** wat de dienst aan de webserver meegeeft, en de
  versie. `server.ts` geeft ze ongewijzigd door, dus wie ze daar importeert,
  merkt niets.
- **`env.ts` en `web/inhuis.ts`:** uit `main.ts` het lezen van `.env`, wat er
  mis is aan een token, en welke veranderingen in Home Assistant het huis
  raken en meteen of rustig live gaan. Die twee laatste waren niet te toetsen
  zolang ze in `main.ts` stonden; nu wel (`test/inhuis.test.ts`).
- **Hoe nagegaan dat er niets veranderde:** typecheck, lint, alle tests en de
  54 paginatests in de browser groen; en elke regel die uit de twee bestanden
  verdween, staat letterlijk in een van de nieuwe, op de imports en drie
  bedoelde verschillen na (`#subscribe` heet `abonneer`, en de live-verbinding
  vraagt het besluit en het huis aan de webserver in plaats van er zelf bij te
  kunnen).
- **Wat het oplevert:** `server.ts` is 1.943 regels, `main.ts` 1.663. Een
  volgende wijziging aan de live-verbinding of aan het inpakken raakt alleen
  dat bestand, en is apart te toetsen. Geen nieuwe versie: voor de bewoner
  verandert er niets.

*Wat afviel:* de duizend regels van de routes in `server.ts` per onderwerp in
eigen bestanden zetten. Die delen de toestand van de webserver (de toegang,
de opties, de caches); daarvoor moet eerst een gedeelde context komen, en dat
is meer verbouwen dan opknippen. En `main.ts` verder uit elkaar: het is één
script dat alles aan elkaar knoopt, met veel gedeelde stand.

*Aangevuld 23 oktober 2026: de routes toch per onderwerp.* Op verzoek van de
bewoner. Eerst de gedeelde context die hierboven ontbrak: `web/diensten.ts`
(de opties, de toegang, wie er kijkt, de live-verbinding en de caches). De
routes staan nu in negen bestanden onder `web/routes/`: camera, inloggen,
beheer, energie, bewoners, opbrengst, stand, assistent en huis. Elk krijgt de
context mee als `d` en zegt of het een verzoek afhandelde; `server.ts` houdt
de toegangsregels (hostnamen, inloggen, de 405-muur, de eigen pagina, een gast)
en vraagt de onderwerpen op volgorde. Hun paden overlappen niet. Nagegaan zoals
hierboven: typecheck, lint, alle tests en de 62 paginatests groen, en elke
regel die uit `server.ts` verdween staat letterlijk terug, op de bedoelde
omzettingen na (`this.#` wordt `d`, een private methode een functie met `d`
vooraan, en de deurbel heet `bel` omdat `d` de context is). `server.ts` is
473 regels.

Uit `main.ts` alleen wat op zichzelf staat, als functie met zijn invoer
expliciet, en daardoor nu getoetst: wat de bel elke minuut opbouwt
(`web/meldingen-bron.ts`), wie een melding op de telefoon krijgt en de
proefmelding (`push.ts`), de weerbron (`web/weerbron.ts`), de historie uit
de statistiek (`web/historie.ts`) en de configuratie met alles wat de app
erover legt (`web/config-uit-app.ts`). Het aan elkaar knopen blijft in
`main.ts` (1.728 regels): geen test laat dat script starten, dus daar alleen
wat zonder gedeelde stand kan. `--check-config` loopt erna nog zoals ervoor.
Geen nieuwe versie: voor de bewoner verandert er niets.

## 181. Een profiel per bewoner: licht of donker, een eigen kleur, en de wand volgt wie er geldt

*Onderwerp: weergave · Status: geldig*

Stap 10 uit het stappenplan van besluit 172, het eerste punt: de lichte versie
en de eigen kleur van besluit 87, per bewoner. Op 21 oktober 2026 koos de
bewoner na de schetsen `Thuis-Tel-Licht`, `Instellingen-Tel-Jij` en
`Wand-Thuis-Profiel`: alles licht, ook de lucht; drie keuzes voor het thema; op
de telefoon je eigen kleur en op de wand die van wiens comfort geldt; de kleur
op het menu, de keuzes, de hoofdknoppen en je naam, maar niet op het logo. Hij
zei erbij: een bewoner heeft zo een eigen profiel (comfort, thema en kleur, de
kaarten en favorieten), en wie thuis is, of de hoofdgebruiker als er meer
thuis zijn, ziet op de wand zijn eigen profiel.

*Besluit:*

- **Het thema, op je eigen apparaten:** donker (zoals het was en de
  standaard), licht, of zoals je telefoon. Ook als je telefoon of tablet ligt
  en de brede indeling toont; eerst bleef die donker, en dan stonden de lichte
  balken van Home Assistant om een donkere pagina. Een scherm, zoals de wand,
  blijft altijd donker. Licht is
  alles: een lichte lucht van hetzelfde moment, lichte kaarten en tabs,
  donkere tekst. Het huis houdt zijn eigen kleuren; de grond, de wolken en de
  maan worden lichter.
- **Zes eigen kleuren, elk een andere tint:** lucht (de standaard, zoals de
  app altijd was), framboos, zeegroen, violet, koper en grafiet. Elk met een
  tint voor donker en een voor licht die het contrast van WCAG AA haalt
  (besluit 86). Nooit het blauw, oranje, amber of groen van de betekenis: die
  zeggen wat het huis doet (87). Wie nog niets koos, krijgt er een op zijn plek
  in de volgorde: de hoofdgebruiker lucht, de tweede framboos, de derde
  zeegroen. Eerst waren het lucht, roze, violet, paars, indigo en zilver; de
  bewoner vond dat te veel paars en roze. De kleur staat op het menu, op wat gekozen is, op de
  hoofdknoppen en op je naam in de begroeting; op de wand ieder die thuis is in
  zijn eigen kleur, ook in de rondjes van wie er thuis is. Die rondjes hadden
  een vaste rij met amber en groen; nu de kleur van de bewoner.
- **De wand volgt het profiel dat geldt:** de kleur, de kaarten en de
  favorieten van wiens comfort geldt (147), en bij niemand thuis die van de
  hoofdgebruiker. Eén indeling per bewoner: de wand toont de kaarten en
  favorieten van zijn telefoon, zonder de kamers en Straks, die de wand zelf
  al laat zien. Pas je ze op de wand aan, dan verandert de telefoon mee; de
  bewerkbalk zegt van wie je aanpast. Eerst kreeg ieder een eigen indeling
  voor de wand naast die van zijn telefoon; de bewoner vond dat twee keer zo
  veel instelwerk. Van de wand zelf blijven: de nachtstand en de rust (164,
  165), eenvoudig of uitgebreid, en minder beweging. Zonder bewoners blijft de
  wand van het huis. Dat verandert besluit 162, waar de wand van iedereen was.
- **Jij, bovenaan Instellingen** (`jij.html`): alles van één bewoner op één
  plek. Het thema en de kleur kies je daar, in een blad; grotere letters en
  minder beweging zet je er aan; de rest wijst naar waar het al stond (de
  weergave op Thuis, je comfort, je naam en hoe het huis weet dat je thuis bent
  bij Bewoners, je gegevens). Kaarten en Favorieten openen elk meteen het
  aanpassen op Thuis. Een scherm ziet alleen hoe de app eruitziet, een
  gast heeft geen profiel. De losse regel Weergave op Instellingen is daarin
  opgegaan.
- **Waar het staat:** bij de voorkeuren per account (`voorkeuren.json`,
  `thema` en `kleur`); de dienst weet uit de bewoners wie op welke plek
  staat en wiens comfort geldt. Een klein script in de `<head>` van elke pagina
  zet het thema en de kleur vóór de eerste weergave, uit wat de pagina de
  vorige keer onthield; de dienst heeft het laatste woord.
- **De kleurlaag:** `kit/kit.css` heeft nu tokens die het lichte thema
  omdraait (`--wit` voor glas en lijnen, `--nacht` voor wat zweeft, `--tegen`
  voor tekst op een vlak in de tekstkleur, en de betekeniskleuren als tekst).
  De vaste kleuren in de pagina's zijn daarnaar omgezet; op de wand verandert
  er niets. Een paginatest zet elke pagina licht en meet het contrast van alle
  tekst; het bolletje met een getal bij de bel haalde maar 2,6:1 (wit op
  oranje) en heeft nu donkere tekst, ook in het donker.
- **Het huis in het licht:** elke donkere kleur van het huis gaat een tint
  omhoog, tot leisteen, licht genoeg om geen zwarte vlek te zijn en donker
  genoeg voor de witte namen op de muren. De labels op het huis zijn witte
  kaartjes met donkere tekst; de ring tussen de bollen van wie er thuis is, is
  licht.
- **Versie 0.55.0;** na het nalopen door de bewoner (één indeling, andere
  kleuren, een lichter huis) versie 0.55.1; liggend ook licht, Kaarten en
  Favorieten apart bij Jij, en favorieten die niet meer terugsprongen naar de
  eerste pagina in 0.55.2.

*Wat afviel:* het logo in je kleur (de bewoner wilde dat niet). De wand licht:
die hangt aan de muur en wordt 's avonds bekeken (87). En een eigen indeling
voor de wand naast die van de telefoon (zie hierboven).

## 182. Vier kaarten voor Thuis: de auto, de batterij, deze maand en de deurbel

*Onderwerp: weergave · Status: geldig*

Stap 10 uit het stappenplan van besluit 172, het tweede punt: de vier kaarten
die besluit 162 voor later liet. Op 21 oktober 2026 koos de bewoner na de
schets `Thuis-Tel-Kaarten`: alle vier nu, ook de auto en de batterij, die dit
huis niet heeft; deze maand met opgewekt, zelf gebruikt en wat het kostte; en
een tik op de auto of de batterij naar Apparaten.

*Besluit:*

- **Vier kaarten om te kiezen,** bij Thuis aanpassen, op de telefoon en op de
  wand; niet standaard. Wat het huis niet heeft, staat er niet en wordt ook
  niet aangeboden bij Kaart toevoegen.
- **De auto:** hoe vol (een balk en een percentage), of hij laadt en met
  hoeveel kW, of hij aangesloten is, en het bereik. Een tik opent Apparaten,
  bij de kaart van de auto.
- **De batterij:** hoe vol, en of hij laadt, het huis voedt of rust, met het
  vermogen. Ook bij Apparaten een eigen kaart. Smart Climate kijkt alleen; hij
  stuurt de batterij niet.
- **Deze maand:** opgewekt (of zonder panelen: gebruikt), welk deel zelf
  gebruikt, en wat het kostte naast de maand ervoor, uit Opbrengst; een tik
  opent Opbrengst. Zonder meters een zin met wat er nodig is.
- **De deurbel:** het laatste beeld, hooguit elke minuut ververst, en wanneer
  er het laatst werd aangebeld. Een tik opent het live beeld groot, zoals bij
  aanbellen; geeft het gekozen beeld niets, dan een ander beeld van dezelfde
  camera (`/api/deurbel`).
- **Herkennen in Home Assistant** (`web/opslag.ts`): Home Assistant kent geen
  vaste soort voor een thuisbatterij of een auto, dus per apparaat, op wat het
  meet en wie het levert. Een auto heeft een actieradius of komt van een
  koppeling voor auto's (Tesla, Volkswagen, Kia, ...); een laadpaal komt van
  een koppeling voor laadpalen (Easee, Zaptec, Wallbox, ...) en is de auto als
  die zelf niet in Home Assistant staat; een thuisbatterij heeft een lading in
  procenten en slaat energie op, of komt van een koppeling of een type voor
  thuisbatterijen (Powerwall, Sessy, Marstek, Huawei LUNA, ...). Laden of
  leveren volgt uit het vermogen; een paar merken tellen omgekeerd. Weet de
  app het niet zeker, dan zegt hij alleen het percentage. Getoetst met
  nagebootste apparaten; dit huis heeft ze niet, dus nog nergens echt gezien.
- **Versie 0.56.0.**

*Wat afviel:* "vol rond 16:30" bij de auto: dat vraagt de capaciteit van de
accu, en die zegt lang niet elke koppeling. En de batterij of de auto sturen:
dat is schrijven, en hoort bij stap B.

## 183. Meldingen op de telefoon, via de app van Home Assistant

*Onderwerp: weergave · Status: geldig*

Stap 10 uit het stappenplan van besluit 172, het derde punt: de pushmelding
van besluit 79. Op 22 oktober 2026 koos de bewoner na de schets
`Instellingen-Tel-Meldingen`: vier soorten naar de telefoon; komt iets vanzelf
goed, dan verdwijnt de melding stil; en het dringende staat meteen aan.

*Besluit:*

- **Wat naar de telefoon gaat,** per bewoner te kiezen bij Jij › Meldingen op
  je telefoon:
  - **rook en koolmonoxide** en **als de regeling hapert** (een apparaat in
    een kamer dat al een uur niet reageert, een meter die niets levert):
    dringend, altijd, ook 's nachts; standaard aan;
  - **een batterij of filter bijna op** en **een nieuwe versie**: overdag;
    wat in de nachtrust opkomt, komt na de nachtrust als het dan nog speelt;
    standaard uit.
  De rest blijft bij de bel in de app (136), zoals besluit 79 al zei.
- **Weer goed:** de melding op de telefoon wordt stil vervangen door "weer
  goed", met hetzelfde label en zonder geluid. Wat langer dan een dag speelt,
  gaat niet meer op de telefoon als je het aanzet: geen stapel oude meldingen.
- **De nachtrust** is per bewoner in te stellen, standaard 23:00 tot 07:00.
- **De telefoon:** de app van Home Assistant op een telefoon (`mobile_app`).
  Hangt die aan de persoon van je account, dan is het de jouwe; anders kies je
  er een. Een proefmelding laat zien of het aankomt. Een tik op een melding
  opent Smart Climate in de app van Home Assistant: het paneel op `/<slug>`
  van de add-on. Eerst was dat `/hassio/ingress/<slug>`, en dat gaf een 404
  (0.58.1).
- **Een zevende smalle deur** in de client (`allowNotify`, `isNotifyCall`):
  precies `notify.mobile_app_…`, zonder doel, met alleen een titel, een tekst
  en de vaste velden van zo'n melding (een label, waar een tik heen gaat, hoe
  dringend). Een andere notify-dienst, een doel, of knoppen in de melding
  blijven werpen, net als klimaat (besluit 15); een test bewijst het.
- **Alleen vanuit de add-on.** De schaduw op de NAS kijkt mee en blijft stil;
  anders kwam elke melding dubbel. Wat er verstuurd is, staat in een eigen
  bestand (`push.json`) naast de dataset.
- **Versie 0.57.0.**

*Wat afviel:* knoppen in de melding (zoals "Nog een uur" bij een ingreep die
afloopt, uit besluit 79): die ingreep bestaat nog niet, en een knop die iets
doet is weer een deur. Het sluipverbruik van de nacht ervoor als melding: de
bel kent het nog niet. Beide kunnen later in hetzelfde scherm.

## 184. De integratie Smart Climate: Assist zonder YAML

*Onderwerp: visie en principes · Status: geldig*

Stap 10 uit het stappenplan van besluit 172, het laatste punt: de eigen
integratie van besluit 91. Op 22 oktober 2026 koos de bewoner, na uitleg over
waarom (geen YAML voor een ander huis, zinnen die verouderen, de weg voor stap
B) en over HACS: alleen Assist, nog geen sensoren; de zinnen uit de add-on, zodat
een verbetering met een gewone update komt; en zowel HACS als een knop in de
app, zodat niemand HACS nodig heeft. Hij vatte het samen: dit is zodat mensen
niets met de hand in de YAML hoeven te doen, zoals hij moest.

*Besluit:*

- **Een integratie in `custom_components/smart_climate`,** in deze
  repository. Hij registreert de vraag voor Assist in code
  (`SmartClimateVraag`, met de soort vraag als vaste waarde: nu, waarom,
  straks, zon, doe) in plaats van `intent_script` en `rest_command`, en stelt
  hem aan Smart Climate met de sleutel. Alles leest alleen; een opdracht
  krijgt als antwoord wat Smart Climate zou doen.
- **De zinnen komen uit de add-on** (`/api/assist`, `zinnen.ts`): de zinnen
  en de kamers van dit huis, met de namen van de kamers in de indeling die bij
  een zone horen ("keuken" bij de woonkamer). De integratie schrijft ze in één
  eigen bestand in `custom_sentences/<taal>/`, werkt het elk half uur bij als
  het verandert, en haalt het weg bij verwijderen. Een nieuwe zin komt zo met
  een update van de add-on; de integratie zelf verandert zelden.
- **Toevoegen met één klik:** de add-on meldt zich bij de Supervisor aan met
  zijn adres en de sleutel (`discovery`), en Home Assistant toont "Nieuw
  apparaat gevonden: Smart Climate". Zonder add-on vul je het adres en de
  sleutel uit de app in.
- **Installeren via HACS, of met een knop in de app** (Sleutel voor de
  assistent): de add-on kopieert dan alleen `custom_components/smart_climate`
  naar de configuratie van Home Assistant, met een merkje, en werkt hem bij
  met elke update van de add-on. Staat hij er via HACS (zonder merkje), dan
  blijft de add-on eraf. Daarvoor mag de add-on in de configuratie van Home
  Assistant schrijven (`homeassistant_config:rw`), en dat doet hij alleen na
  die tik. Na neerzetten of een nieuwe versie herstart de bewoner Home
  Assistant zelf; de app zegt het, en ziet aan de geladen versie of het
  gebeurd is.
- **Een eigen versie, los van de app** (0.58.1): de integratie begint op 1.0.0
  en gaat alleen omhoog als zijn code verandert; een test bewaakt dat met een
  vingerafdruk. Voor HACS komt er bij zo'n versie een GitHub-release. Zo vraagt
  een update van de app geen herstart van Home Assistant; eerst had de
  integratie het nummer van de app, en zagen HACS en de knop bij elke update
  een nieuwe versie. De app legt de stappen in HACS uit, en dat het eenmalig
  is.
- **Reparatie (0.58.2):** bij het installeren herstartte Home Assistant een paar
  keer, en daarna bleef de app hangen. Een vraag aan Home Assistant zonder
  verbinding ging stil verloren en kreeg nooit antwoord; de lijst van
  beheerders achter Ingress (besluit 161) wachtte daarop, en daarmee elke
  pagina, ook nadat de verbinding terug was. Nu faalt zo'n vraag meteen, krijgt
  elke vraag een grens van 20 seconden, wordt een verbinding die niet binnen
  20 seconden staat opnieuw geprobeerd, en geldt de vorige lijst van beheerders
  zolang er geen nieuwe is. En `manifest/get` mag (lezen), zodat de app ziet
  welke versie van de integratie geladen is.
- **`ha-assist/` is weg.** Wie Assist met de YAML had ingericht, haalt na het
  installeren `rest_command`, `intent_script` en de sleutel in `secrets.yaml`
  weg; het zinnenbestand wordt vanzelf overschreven.
- **Getoetst in een echte Home Assistant** (2026.10, met
  `pytest-homeassistant-custom-component`, ook in de CI): toevoegen met de hand
  en ontdekt via de add-on, het zinnenbestand, een vraag, verwijderen, en
  gesproken zinnen ("waarom draait de zolder?", "koel de keuken naar 21
  graden") die met de goede kamer bij Smart Climate uitkomen.
- **Versie 0.58.0.**

*Wat afviel:* sensoren per kamer voor eigen dashboards (later, als iemand ze
wil). Een eigen gespreksagent: dan gaat ook "doe het licht aan" eerst langs
Smart Climate (91). En de add-on die de integratie ongevraagd neerzet: dat
schrijft zonder dat de bewoner erom vroeg.

## 185. Meertalig: het fundament, met Thuis als proef

*Onderwerp: weergave · Status: geldig*

Stap 8 uit het stappenplan van besluit 172, de uitwerking van "Engels naast
Nederlands" uit besluit 86. Op 22 oktober 2026 koos de bewoner uit opties: de
taal uit je account van Home Assistant, bij Jij te wijzigen; de wand volgt het
account waarmee hij in Home Assistant zit; een sleutel en een bestand per taal;
en Engels in Britse stijl. Tussendoor vroeg hij of er meteen rekening werd
gehouden met meervouden: ja, met de regels per taal.

*Besluit:*

- **Alle teksten op één plek, per taal:** `frontend/kit/teksten.nl.js` en
  `teksten.en.js`, een sleutel per tekst (`thuis.weer.kop`). De code vraagt ze
  met `t('…')`, de HTML met `data-t="…"` (de tekst), `data-t-html` (met
  `**vet**`) of `data-t-aria-label="…"` (een attribuut). `{naam}` vult zich
  met wat de code meegeeft. In `kit/`, naast de tekenmotor: zo nemen de
  schetsen van ontwerp 2 ze ook mee.
- **Meervoud met de regels van de taal:** een tekst als
  `{ one: '1 lamp aan', other: '{n} lampen aan' }` kiest zijn vorm met
  `Intl.PluralRules`, met `zero` voor een eigen zin bij nul. Een taal met meer
  vormen, zoals later Duits of een andere, past erin zonder dat de code
  verandert.
- **Welke taal:** wat de bewoner bij Jij koos (Automatisch, Nederlands,
  English; per account bewaard in de voorkeuren en op de telefoon onthouden),
  anders de taal van zijn account in Home Assistant (binnen Home Assistant
  leest de app die van het paneel eromheen), anders die van de browser. De
  wand en elk ander scherm hebben geen profiel en volgen hun eigen account.
  Een andere keuze laadt de pagina opnieuw.
- **Engels is nog een proef:** Automatisch kiest alleen een taal die de hele
  app spreekt. Tot stap 9 klaar is, is dat Nederlands; Engels kies je zelf bij
  Jij. Anders zag iemand met een Engels account op de andere pagina's een
  mengtaal.
- **Getallen, tijden en datums in die taal:** `taal.getal`, `taal.klok`,
  `taal.datum`. Engels in Britse stijl: 22:00, 20.5° en Thursday 22 October;
  temperaturen blijven in °C.
- **De dienst praat mee:** de app stuurt de taal mee (`x-taal`, en `?taal=`
  bij de live-stroom), en de uitleg die al tweetalig was (de kop van Thuis, de
  kamers, het apparaat) komt in die taal. Niet Accept-Language: die zet de
  browser, en dan zou de uitleg wisselen met de taal van de telefoon.
- **Thuis als proef:** de pagina, de kaarten, het weer, de bladen, Hoe voelt
  het, het menu en de tekst in de tekening. Kamernamen blijven zoals de
  bewoner ze noemde; in het Engels zonder Nederlands lidwoord.
- **Bewaakt:** een test houdt de twee bestanden gelijk (sleutels, `{plekken}`,
  meervoudsvormen), kijkt of elke gevraagde sleutel bestaat, en vindt losse
  Nederlandse tekst in de bestanden die al omgezet zijn; die lijst groeit met
  stap 9. Een paginatest zet Thuis in het Engels, met de
  toegankelijkheidscontrole van besluit 86 (axe, WCAG 2 A en AA). Die vond
  meteen iets: de tekening van het huis heette voor een schermlezer een
  plaatje, met aantikbare kamers erin die zo niet te bereiken waren; nu is het
  een groep.
- **Versie 0.59.0.**
- **Stap 9, eerste deel (0.59.1):** wat op elke pagina staat (`basis.js`: geen
  verbinding, het rookalarm, aanbellen, de meldingen en Onderhoud, wat er
  nieuw is en bijwerken), en de rest van Thuis: Aanpassen en de favorieten, de
  rondleiding en de wand als niemand kijkt. `npm run teksten` toont per bestand
  wat er nog om te zetten is; de taaltest gebruikt dezelfde herkenning. De
  proefomgeving op de NAS (`index.html`, `app.js`) blijft
  Nederlands: die is voor de ontwikkelaar.
- **Stap 9, tweede deel (0.59.2):** Kamer, Vandaag, Apparaten, Opbrengst en
  de Assistent, met de microfoon en "Hé huis" (het wekwoord zelf blijft
  Nederlands). Wat de app aan de assistent vraagt, gaat in de taal van de app
  (`?taal=`), zodat het antwoord in die taal komt. Piper spreekt hier alleen
  Nederlands; in een andere taal leest de assistent voor met de stem van het
  apparaat. De paginatest zet al deze pagina's in het Engels, met de
  toegankelijkheidscontrole op elk. Woorden die de dienst nog in het
  Nederlands geeft en die de app herkent (een scherm dat beweegt, "Er draait
  niets"), staan als vaste patronen in de code tot de dienst meertalig is.
- **Stap 9, derde deel (0.59.3):** Instellingen en de pagina's erachter: Jij
  (ook de meldingen op je telefoon), Comfort, Regeling, Energie met hoe de
  panelen liggen (`panelen.js`), Functies, Bewoners en toegang, en Bewoners;
  ook de opbouw die ze delen (`groep.js`: vorige en volgende, "Bewaard"). Van
  `stand.js` staan wat er nog mist en het zoeken in beide talen; het zoeken
  vindt een instelling op de woorden van de taal van de app. Wat je huis kan
  (`stand.kan`) volgt in deel 4, met Inrichten en Indeling. Een paar uitleggen
  met vet of code (de stappen voor het startscherm en voor HACS) hebben hun
  HTML in de tekst; wat erin komt, wordt ontsnapt. Namen die bewaard worden,
  zoals de vaste posten bij Contract en prijzen, krijgen de taal van wie ze
  aanmaakt. De herkenning van losse Nederlandse tekst kent nu meer woorden
  (ook "hoofdmenu", "instellingen", "terug"), en de taaltest vindt een
  sleutel in elke ternary, niet alleen voor Thuis. De paginatest zet ook deze
  acht pagina's in het Engels met de toegankelijkheidscontrole; die vond dat
  de QR-code bij Bewoners een label had zonder rol (nu een afbeelding). Met
  `HEMS_PAGE_SHOTS=<map>` maakt hij per pagina een afdruk, om te zien of de
  Engelse zinnen passen.
- **Stap 9, vierde deel (0.59.4):** Wat je huis kan (heel `stand.js` en
  `huis-kan.*`), `huismodel.js` (de soorten kamers, delen en buitenruimtes,
  en de bronnen van warmte), Kamers en indeling, Inrichten, het begin bij een
  leeg huis, het welkom bij de eerste inlog en de film. Een buitenruimte wordt
  ook aan een Engelse naam herkend. Wat de dienst als stand van een airco geeft
  (`huismodel.ACTIEF`), staat als vast patroon tot de dienst meertalig is. De
  hulpscripts om om te zetten staan in `backend/tools/omzetten`, met een
  LEESMIJ over waar het staat, zodat een andere sessie verder kan. De
  paginatest zet ook deze pagina's en de film in het Engels.

- **Stap 9, vijfde deel (0.59.5):** wat de dienst zelf zegt. De stand van een
  apparaat, wat een klimaatapparaat doet, de samenvatting en de status van een
  kamer die meedoet (`api/huis`, per taal bewaard), met een vaste code ernaast
  (`standCode`, `klimaat.actieCode`). De app let op die code in plaats van op
  het woord, zodat de vaste patronen (`huismodel.ACTIEF`, `BEWEEGT` in
  `kamer.js`, "Er draait niets") vervallen. Ook het weer, Opbrengst (de
  periodes, de vakken, de vergelijking en de kostenregels, elke regel met een
  vaste soort; per taal bewaard), de besluiten bij Vandaag (opnieuw in woorden
  uit de bewaarde opdrachten; de app haalt de actie en het doel uit de
  opdracht), de ligging van de panelen, Klaarzetten (met de plekken zoals de
  Engelse Home Assistant ze noemt), de vragen bij het begin en de
  standaardnamen van de etages. Meldingen maakt de dienst in beide talen en
  bewaart de Engelse woorden ernaast: de bel krijgt de taal van de app, een
  melding op de telefoon de taal die de bewoner bij Jij koos (Automatisch is
  daar Nederlands, zolang Engels een proef is). Een melding van vóór 0.59.5
  blijft Nederlands. Wat er nieuw is heeft per versie ook Engelse regels; een
  test eist ze bij elke versie die de app laat zien. Wat een opgeslagen naam
  is (een kamer, een vaste post, een apparaat) blijft zoals de bewoner hem
  noemde.

- **Stap 9, zesde deel (0.59.6):** de assistent. De woordzoeker en bedienen met
  een zin verstaan Engels, met Engelse kaartjes en een Engels vervolg dat de
  woordzoeker zelf weer verstaat. De dienst maakt de zinnen voor Assist ook in
  het Engels (`custom_sentences/en`); de integratie hoefde daarvoor niet te
  veranderen, en de test in een echte Home Assistant vraagt het nu ook in het
  Engels. Piper zoekt per taal een stem (Engels: Brits eerst) en zegt een
  Engelse zin met Engelse eenheden (`uitspraak(tekst, 'en')`); zonder Engelse
  stem leest de app voor met de stem van het apparaat. Het wekwoord blijft
  "Hé huis".

- **Engels is geen proef meer (0.59.7):** op 23 oktober 2026 koos de bewoner
  ervoor dat Automatisch ook Engels kiest, nu de app, de dienst en de assistent
  het spreken (`'en'` in `HEEL`, `frontend/kit/taal.js`). Een melding op de
  telefoon volgt bij Automatisch de taal waarin de app van dat account het
  laatst opende (`VoorkeurenStore.zagTaal`): de dienst kent de taal van het
  account in Home Assistant niet, de app wel. Dat wordt niet bewaard; na een
  herstart is het Nederlands tot de app weer opent. De paginatest opent zijn
  vensters in het Nederlands, tenzij een test anders vraagt.
- **Een andere taal wordt Engels (0.202.2):** op 19 november 2026 koos de
  bewoner dat wie alleen een taal spreekt die de app niet kent (Frans, Duits),
  vanzelf Engels krijgt: "die snappen niks van Nederlands". Een Belg met
  Nederlands in zijn account of browser, ook als tweede taal, krijgt
  Nederlands. Zonder enige taal blijft het Nederlands.

- **De laatste restjes (0.59.11):** op 23 oktober 2026 koos de bewoner beide
  talen in één bestand voor de notities bij een update: `addon/CHANGELOG.md`
  zet per versie eerst het Nederlands en dan onder *English* het Engels
  (**New**, **Improved**, **Fixed**). Home Assistant toont het hele bestand;
  de app leest het deel in de taal van wie kijkt, en het Nederlands bij een
  versie zonder Engels. Ook wat het begin zegt als bewaren niet lukt, staat nu
  in beide talen.

## 186. Warmte bewaren: de boiler en de jacuzzi op zon

*Onderwerp: kern en regeling · Status: geldig*

Het eerste deel van de makeover voor het grote publiek, op 23 oktober 2026.
Het volgende proefhuis heeft een Intex-jacuzzi op wifi. De bewoner koos uit
opties en een schets (`design/app2/Wand-Apparaten-Warmte.html`): warm houden
plus "klaar om" bij de jacuzzi, vier soorten boiler herkennen maar alleen de
eigen soort laten zien, zonder zon van het net in de goedkoopste uren, en in de
lijst Op zon standaard helemaal achteraan.

*Besluit:*

- **Een nieuwe soort naast de droger:** een warmtebuffer (`heatStores` in de
  configuratie, `core/warmtebuffer.ts`). Een droger draait één programma en
  stopt; een buffer mag aan zolang er zon is en uit als die wegvalt. Hij heeft
  een ondergrens (`minC`), een doel op zon (`sunC`), een snelheid in graden per
  uur, en bij een boiler eens per week een temperatuur tegen legionella.
- **Wat hij zou doen,** in deze volgorde: onder de ondergrens altijd bijwarmen;
  "klaar om" uiterlijk zo laat dat hij het met zijn snelheid haalt (met een
  half uur speling), en eerder in de goedkoopste uren, maar hooguit vier uur
  vóór die uiterlijke start, anders koelt het water weer af; tegen legionella
  een dag over de week in de goedkoopste uren; een boiler zonder temperatuur
  (aan een stekker) elke dag een keer vol; verder op zon tot het doel.
- **Op zon zoals de droger:** hooguit één start per beslissing (besluit 68),
  de hoofdzekering gaat voor (78), comfort gaat voor (85). Een buffer die al
  stookt mag door met de tolerantie van een draaiend apparaat (51), zonder de
  afkapping op nul van het budget, want zijn eigen verbruik komt er weer bij;
  doorgaan is geen start. In de volgorde op zon (176) heet hij `heatStore` en
  staat hij zonder keuze achter de kamers en de apparaten met een eindtijd.
- **De goedkoopste uren** zijn voorlopig de daluren van het contract, als het
  een daltarief heeft (`cheapWindows`, uit de dienst). Dynamische prijzen komen
  met stap E. Zonder goedkopere uren gebeurt wat van het net moet zo laat als
  het kan.
- **Herkennen** (`web/buffers-vinden.ts`): een jacuzzi aan zijn naam of de
  koppeling Intex Spa, als thermostaat of, via Tuya Local, als boiler; een
  `water_heater` als boiler met temperatuur (een warmtepompboiler trekt 0,5 kW
  en verwarmt 6° per uur, een elektrische 2 kW en 10°); een schakelaar die boiler
  heet, met de meter van hetzelfde apparaat; een regelaar als AC·THOR. Ze komen
  in de lijst van de zon en je aansluiting, naast de droger.
- **Wat de dienst onthoudt** staat in `warmtebuffers.json` naast de dataset:
  klaar om, wanneer de boiler warm genoeg was tegen legionella, en wanneer een
  boiler aan een stekker vol was. Een zesde smalle deur (`/api/klaarom`); er
  gaat niets naar Home Assistant.
- **In de app:** een kaart op Apparaten (de boiler als tank, de jacuzzi als
  ring met de temperatuur) met een kop en een zin uit de dienst, bij de
  jacuzzi de keuzes voor klaar om; een rij op Vandaag; een plek in het huis en
  de indeling; en een plek in de lijst Op zon.
- **Eerst in de schaduw:** elke beslissing zegt wat hij zou doen, en het
  logboek legt het vast (`warmte`). Echt schakelen hoort bij stap B, net als bij
  de droger.
- **Wat de Intex niet zegt:** of hij echt stookt. De koppeling meldt
  "verwarmen" zodra hij aan staat. Met een slimme stekker met meting ziet het
  huis het wel, en die neemt de app mee als hij bij hetzelfde apparaat hoort.
- **Versie 0.60.0.**

*Wat afviel:* de boiler en de jacuzzi als uitstelbaar apparaat met een
programma (ze hebben er geen); alleen op zon, nooit van het net (dan raakt de
boiler leeg); alle vier de soorten boiler in het instelblad tonen (verwarrend:
alleen die van de bewoner).

---

## 187. Huis 3.0: het huis als eiland, kaarten smal of breed, en de panelen op elk dak

*Onderwerp: weergave · Status: geldig*

Het tweede deel van de makeover voor het grote publiek, op 23 en 24 oktober
2026. De bewoner koos uit schetsen (`design/app2/Wand-Thuis-3.html`,
`Tel-Huis-3.html`, `Wand-Huis-3.html`, `Wand-Energie-Panelen-3.html` en
`Wand-Huis-kan-3.html`), in vier rondes met punten tussendoor: een eindbeeld
met wow, geen kleine uitbreiding van het oude huis, geen doorzichtige buren,
weinig tekst en niets dubbel.

*Besluit:*

- **Het huis staat op een eiland** (`kit/huis.js`, `opts.wereld`): het perceel
  zweeft, dun, met de voorkant als doorsnede door huis en grond. De kelder ligt
  opengewerkt in een nis, de kabel van het net loopt onder de grond naar de
  meterkast. Bomen, een haag, een lantaarn, de tuin met vaste plekken (tuinhuis
  achter, jacuzzi op een vlonder, terras, pad met lampjes, border) en een schaduw
  met de zon. Op de wand en de telefoon van Thuis, bij Zonnepanelen en bij Wat je
  huis kan; de andere pagina's houden voorlopig het oude huis.
- **Het weer en de seizoenen** op het huis: vallende regen en sneeuw uit het weer
  van nu, kale bomen in de winter en oranje in de herfst (oktober en november).
- **Elke stroom een eigen kleur:** van de zon goud, terug naar het net groen,
  van het net violet, uit de batterij blauw. Het label van het net heeft de kleur
  van zijn lijn.
- **De kelder gaat onder de grond.** Wat Home Assistant onder de begane grond
  zet, komt in de etage `kelder` (eerst bleef een kelder bij de begane grond,
  besluit 119). In de tekening van huis 3.0 ligt hij onder de grond
  (`kelderOnder`); Inrichten en de indeling houden hem als gewone etage.
- **De boiler is geen droger.** Een boiler of jacuzzi (besluit 186) krijgt bij
  het huis een veld `warmte` (soort, temperatuur, doel, grenzen, op zon). De
  boiler staat als ronde tank in de kamer die bij het inrichten gekozen is, geen
  vaste plek; de jacuzzi in de tuin, en zonder tuin komt er een.
- **Panelen op elk dak:** naast het huis ook op de garage, de carport of het
  tuinhuis (`elders` in de antwoorden van de aansluiting, een aantal per plek).
  Ze staan in de tekening en in de lijst; de meting van de ligging blijft over
  de panelen op het huis gaan.
- **Energie › Zonnepanelen opnieuw:** het huis met de gemeten ligging op het dak
  en per dakvlak een label met de richting in graden en de helling; een lijst
  "Waar liggen ze?" met per dak het aantal (plus en min) en "Ook panelen op"
  voor de andere daken; "Wat Smart Climate meet" met de richting in graden vanaf
  het noorden (met een kompasje), de helling, het vermogen en de omvormer.
  Klopt het voorstel, dan staan Klopt en Aanpassen naast de kop. Zelf aanpassen
  opent wat er al was: de kant, het aantal en Aanpassen. Het kompas op het eiland
  draait zo dat de getekende dakvlakken naar hun gemeten richting wijzen.
- **De kaarten op de wand in twee kolommen,** elk smal of breed (`breed` in de
  voorkeuren, bij wiens indeling het is, besluit 181). Standaard breed:
  Favorieten, Vandaag en Hoe voelt het. In de bewerkstand per kaart Smal en
  Breed; slepen gaat ook opzij.
- **Op de telefoon één bovenbalk:** op Thuis, Vandaag, Apparaten, Opbrengst en
  Assistent de hulp, de bel en het tandwiel, alle drie 36 px, rechtsboven. De
  hulp start de rondleiding bij deze tab. Onder het huis op Thuis een regel met
  de zon, het huis en het net, in de kleuren van de lijnen.
- **Wat je huis kan in zes groepen:** Comfort, Wat het huis eerst leert (op tijd
  warm of koel, wat jij prettig vindt, de ligging van de panelen), Op zon (met de
  boiler en de jacuzzi), Kosten, Gemak en Overzicht.
- **Alles wissen bij de meldingen:** wat nog speelt, laat de app niet meer zien
  tot het voorbij is; wat voorbij is gaat uit de lijst (`{ alles: true }` op
  `/api/meldingen`).
- **Versie 0.61.0.**

*Wat afviel:* de buren tekenen, ook doorzichtig; een groot eiland met veel grond
eronder; de kaarten in één kolom zonder keuze; een vaste plek voor de boiler
zonder kelder; nieuwe iconen alleen op de panelenpagina (dat kan later, en dan
overal tegelijk).

*Nog te doen:* Inrichten opnieuw in stappen (met de klimaatschetsen per merk), de
andere pagina's op het eiland, een huis zonder slimme regeling, P1-meter of
panelen, en de film.

---

## 188. In de schaduw zegt de app wat er echt gebeurt, als het klopt

*Onderwerp: weergave · Status: geldig*

Op 24 oktober 2026, bij het nalopen van versie 0.61.0 op beta. Thuis zei
"Badkamer: zou verwarmen" terwijl de oude regeling de badkamer al echt
verwarmde. Dat klopt niet met wat de bewoner in huis ziet.

*Besluit:*

- **Doet het echte apparaat al wat het besluit wil,** dan zegt de kamer ook in
  de schaduw "Verwarmt" of "Koelt" (met "op zon" als dat zo is), en niet "Zou
  verwarmen". Het besluit vergelijkt zijn actie met wat het apparaat in Home
  Assistant werkelijk doet (`observed`, zoals `heat@21`); de kamer krijgt een
  veld `klopt`.
- **De kop volgt:** één kamer "De badkamer wordt verwarmd"; meer kamers die
  allemaal kloppen en hetzelfde doen "De badkamer en beneden worden verwarmd".
  Wijkt er één af, dan blijft het "zou" (besluit 124).
- **De lange zin van de assistent** blijft zeggen wat Smart Climate zou doen:
  daar gaat het om het besluit, niet om wat er al gebeurt.
- **Ook in deze versie:** de lucht op de wand loopt door achter het huis (het
  eiland tekende zijn eigen lucht in een vak, dat ophield); op de telefoon onder
  het huis drie vakjes, zon, huis en net, elk met een icoon in de kleur van zijn
  lijn, zonder pijl; bij Wat je huis kan staan de labels van de auto en de
  batterij vrij van het menu en de vakken.
- **Versie 0.61.1.**

*Wat afviel:* "zou" houden tot het huis zelf regelt (dat zegt iets wat niet
klopt met wat je ziet); de pijlen tussen zon, huis en net (een pijl naar links
zei niets).

---

## 189. De kaarten op de wand als tegel, en een kaart Boiler

*Onderwerp: weergave · Status: geldig*

Op 24 oktober 2026. In versie 0.61.0 kwam smal of breed (besluit 187), maar een
smalle kaart was de oude kaart in een smaller vak: de grafiek van Vandaag liep
eruit. De bewoner verwachtte de kaarten uit de schets (`Wand-Thuis-3.html`).

*Besluit:*

- **Een smalle kaart op de wand is een tegel,** zoals in de schets: een kleine
  kop met het icoon, een groot getal, een zin, en rechtsboven een beeldje. De
  auto met een ring, de batterij met een staaf, deze maand met balkjes van de
  laatste dagen, de boiler met een tank, morgen met het weer, Vandaag met een
  kleine lijn van de zon, en de deurbel met het beeld als achtergrond.
- **Breed, en op de telefoon,** blijft de kaart zoals hij was: daar is ruimte
  voor meer (`.kvol` naast `.ktegel`).
- **Favorieten, Hoe voelt het en het apparaat** blijven kaarten om op te tikken;
  smal passen ze zich aan (de uitleg van Hoe voelt het valt dan weg).
- **Alles blijft binnen zijn kaart:** een smalle kaart snijdt af wat niet past,
  en elke rij in de kolom is zo hoog als zijn inhoud, zodat een volle kolom een
  kaart niet platdrukt; de kolom schuift zelf (besluit 167).
- **Een kaart Boiler** (`boiler` bij de kaarten): de boiler, of anders de
  jacuzzi (besluit 186), met hoe warm hij is en of hij op zon verwarmt; om te
  kiezen, alleen als het huis er een heeft.
- **Het kompas** staat niet op Thuis (24 oktober 2026, 0.62.1): het hoort bij
  Zonnepanelen, bij de ligging.
- **Het tuinhuis** (0.62.2) heeft een plat dak met een overstek op twee palen,
  een vlonder en een glazen pui, met de lamp onder het overstek. Heet het een
  schuur, berging of shed, dan is het het houten schuurtje met puntdak
  (`tuinhuisSoort`).
- **Versie 0.62.0.**

*Wat afviel:* de tegel ook op de telefoon (daar staan de kaarten onder elkaar,
op de hele breedte); een tegel voor Favorieten en Hoe voelt het (dan moet je
eerst tikken om iets te doen).

## 190. Inrichten 3.0: acht hoofdstukken, en het huis groeit mee op zijn eiland

*Onderwerp: weergave · Status: deels vervangen door 323*

Op 24 oktober 2026, voor de makeover naar het grote publiek. Inrichten had zes
hoofdstukken (besluit 144) en tekende het oude perceel; wat het huis nu kan
(huis 3.0, besluit 187; de boiler en de jacuzzi, besluit 186) kwam er niet in
voorbij. De schets is `Wand-Inrichten-3.html` met `Tel-Inrichten-3.html`;
gekozen door de bewoner: het huis groeit mee, deze volgorde, op de telefoon
dezelfde stappen, en erbij afwezig en vakantie, een huis zonder slimme
regeling en klaarzetten in Home Assistant.

*Besluit:*

- **Acht hoofdstukken,** bovenin als een pad met een streepje per stap: Je huis
  (wat voor huis, kamers, per kamer), Buiten, Wie woont hier, Klimaat (wat elk
  apparaat doet, meten met, comfort, afwezig en vakantie), Energie (zekering,
  panelen, hoe ze liggen, op zon, prijzen), Gemak, Je schermen, en Klaar
  (klaarzetten en de film).
- **Links het eiland van Thuis** (`wereld`, zonder eigen lucht, met de kelder
  in de grond en meubels in de kamers). Het groeit mee: eerst de vorm, bij de
  kamers de namen, dan de apparaten, buiten, de temperatuur, de panelen; bij
  Klaarzetten en Klaar is het avond.
- **Wat voor huis** is nieuw: vrijstaand, rijtjeshuis, hoekhuis,
  twee-onder-een-kap of appartement (`woning` in de indeling; weg is
  vrijstaand), elk met een klein huis erin; een kelder (een kamer op de etage
  Kelder) en schuin of plat dak (`dak`). Een appartement tekent het gebouw van
  drie lagen.
- **Buiten** krijgt de jacuzzi en de keus tussen het tuinhuis en het schuurtje
  (`rond.jacuzzi`, `rond.schuur`; een oudere indeling heeft ze niet).
- **Afwezig en vakantie:** voor het hele huis hoe warm het blijft als niemand
  thuis is, en met de vakantiestand; koelen erbij als het huis kan koelen. Per
  kamer anders blijft bij Comfort.
- **Op zon:** elk apparaat dat kan wachten, ook de boiler en de jacuzzi, met
  een schakelaar (dezelfde antwoorden als bij Regeling, besluit 167).
- **Zonder slimme verwarming** laat Klimaat zien wat de app wel doet (licht,
  schermen, op zon, camera's, de assistent); vanzelf als er niets is om te
  verwarmen of koelen, en anders met "Geen slimme regeling".
- **Klaarzetten** toont wat de app in Home Assistant gebruikt, zoals bij Wat je
  huis kan (besluit 179); in Home Assistant opent een tik dat scherm.
- **De wand** in het klein, met de kaarten om aan of uit te zetten, 's nachts
  uit en de taal; dezelfde indeling als op de telefoon.
- **Klaar** zegt wat nog te doen is (niet nagelopen, of wat in Home Assistant
  mist), met Wat je huis kan en de film.
- **Onderaan Terug, Later en Volgende.** Later gaat door zonder te bewaren; de
  stap staat dan bij Nog te doen.
- **De regels uit de schets:** een icoon, een naam met een zin en rechts een
  waarde of schakelaar. Op de telefoon bovenin het hoofdstuk en een streepje per
  stap, het huis klein zonder namen, en de knoppen vast onderaan.
- **De panelen op een ander dak** gaan mee als Inrichten of Regeling de
  aansluiting bewaart; eerst vielen ze dan weg.
- **Het tuinhuis** heeft twee spots onder het overstek die omlaag schijnen,
  elk in de kleur van zijn lamp.
- **Versie 0.63.0.**

*Wat afviel:* comfort per bewoner per dagdeel in Inrichten (dat staat bij
Comfort per bewoner, besluit 147); "licht als je weg bent" en "op tijd terug"
bij afwezig (de app kan dat nog niet); buren naast een rijtjeshuis (besluit
187: geen buren tekenen); de klimaatstap per merk (schets
Wand-Inrichten-Klimaat, nog niet gebouwd).

## 191. Huis 3.0 overal: het eiland is de standaard van de tekening

*Onderwerp: weergave · Status: geldig*

Op 24 oktober 2026. De tekening van het huis is één stuk code (`kit/huis.js`),
maar elke pagina zei zelf of het het eiland van huis 3.0 wilde. Thuis,
Zonnepanelen, Wat je huis kan en Inrichten deden dat; Kamer, Indeling, de
assistent, het begin, de film, het inlogscherm en het always-on display niet.
Daardoor stond het nieuwe ontwerp niet overal. De bewoner vroeg om één gedeelde
aanroep.

*Besluit:*

- **Het eiland is de standaard** van `huis.teken`, zonder eigen lucht (de pagina
  heeft die al). Een pagina die het oude perceel wil, zegt `wereld: false`; dat
  doen alleen de kleine huisjes bij Wat voor huis. Een nieuw ontwerp van de
  tekening staat zo vanzelf op elke pagina.
- **Eén etage zonder dak** (Kamer, Indeling) staat ook op het eiland; eerst
  sloeg de motor het daar over.
- **Het huis zelf komt uit één plek** (`huismodel.huisDelen`): de etages, de
  kelder, wat voor huis, de voordeur, de buitenunit en wat er buiten is, met de
  panelen op een ander dak. Een pagina zet er alleen overheen wat bij haar
  hoort: de assistent laat buiten weg (naast de bol is het vak smal), het begin
  laat buiten pas zien als alle etages er staan, Zonnepanelen zet de auto weg
  voor het kompas.
- **De kelder ligt standaard in de grond** (`kelderOnder` is weg als keuze die
  je moet maken; `kelderOnder: false` maakt hem weer een etage).
- **Versie 0.63.1.**

*Wat afviel:* een tweede functie naast `huis.teken` (dan kan een pagina nog
steeds de oude aanroepen); de panelen elders bij de assistent en de film (die
halen de aansluiting niet op).

---

## 192. Sluipverbruik: elke nacht gemeten, een eigen scherm onder Opbrengst, en een melding als het opvalt

*Onderwerp: weergave · Status: geldig*

Op 24 oktober 2026. Het sluipverbruik zat nog niet in de app: besluit 79 koos
al een melding de ochtend erna, besluit 88 hoe de app het zegt, maar de meting
zelf, de geschiedenis en het gemiddelde ontbraken. De nachten van dit huis
lieten zien waarom het telt: tot 14 oktober rond 185 W, sinds 15 oktober elke
nacht 300 à 360 W. Gekozen door de bewoner (schets `Wand-Sluipverbruik.html`
en `Tel-Sluipverbruik.html`): op Opbrengst, een kaart op Thuis, een melding de
ochtend erna, en bij de assistent en Wat je huis kan; een vaste marge van 50 W;
terug tot de eerste nacht van de meter.

*Besluit:*

- **De meting:** per nacht het laagste uurgemiddelde van de slimme meter
  tussen 01:00 en 05:00, uit de uurstatistiek van Home Assistant (alleen
  lezen). Die gaat terug tot de eerste dag van de meter; bij dit huis februari
  2025. Een nacht telt pas na 05:00, en niet met minder dan twee uren of met
  stroom terug naar het net (zoals met een thuisbatterij).
- **Je gewone nacht** is het gemiddelde van de vijf laagste van de laatste 30
  nachten. Een nacht **50 W of meer** daarboven valt op, in oranje.
- **Een eigen scherm onder Opbrengst** (`sluipverbruik.html`), met een kaart op
  Opbrengst ernaartoe; de rest van Opbrengst blijft zoals het was. Links
  vannacht, het gemiddelde van 30 nachten (met dezelfde maand een jaar eerder)
  en wat het een jaar lang is, in kWh en met je stroomprijs in euro's (bij een
  contract met dag en nacht het daltarief voor zijn deel van de uren); bij een
  hoge nacht wat het scheelt als het weer gewoon wordt. In het midden elke nacht
  (30 per keer, terug te bladeren) of elke maand. Rechts wat opviel, de melding
  en hoe de app meet.
- **Geen oorzaak zonder meter** (besluit 88): de app zegt het wat, het wanneer en
  het hoeveel. De bewoner kan zeggen wat het is ("Jij zei: de pc") of dat hij
  het niet weet; dat hoort bij die reeks hoge nachten (`sluipverbruik.json`,
  een eigen smalle deur, besluit 42).
- **De melding:** één melding per reeks hoge nachten bij de bel ("Al 10 nachten
  meer dan gewoon"), en op de telefoon de ochtend erna, na de nachtrust (een
  eigen keus `sluip` bij Jij, standaard aan). Een gewone nacht maakt hem stil
  "weer gewoon".
- **Een kaart Sluipverbruik** voor Thuis (`sluip`): smal een tegel met vannacht
  en staafjes van de laatste nachten, breed 30 nachten.
- **De assistent** weet het ("Wat is mijn sluipverbruik?"), en **Wat je huis
  kan** heeft het bij Kosten.
- **Versie 0.66.0.**

*Wat afviel:* een eigen drempel per bewoner (eerst de vaste 50 W); het
sluipverbruik per uur van de nacht (de uurstatistiek zegt het laagste uur, niet
wanneer iets aanging); een huis met een thuisbatterij (daar zegt het net 's
nachts niet wat het huis gebruikt).

---

## 193. Kamers en indeling als groep, en één lijstje voor wat er rond het huis is

*Onderwerp: weergave · Status: geldig*

Op 24 oktober 2026. Kamers en indeling had zijn eigen opbouw: links de etages
als knoppen, in het midden het huis, rechts een blad en onderin een strook. Op
de telefoon stonden de etages als rij om opzij te schuiven. De andere groepen
achter het tandwiel (besluiten 130 en 163) hebben één opbouw; de bewoner vroeg
dezelfde voor Kamers en indeling. Daarbij meldde hij dat een garage of carport
die hij buiten toevoegde niet leek te werken. Dat klopte: er waren twee
lijstjes die elkaar overschreven. Wat er rond het huis is (besluit 158, bij
Inrichten › Buiten) won zodra het er was, en Kamers en indeling keek er niet
naar.

*Besluit:*

- **Kamers en indeling is een groep zoals Energie** (`groep.js`). De delen zijn
  de etages van boven naar beneden met Buiten, een stippelregel om een etage
  toe te voegen, en onder Apparaten Nog in te delen (oranje als er iets mist)
  en Verborgen. Op de telefoon eerst de lijst; een deel opent als eigen scherm
  met terug naar de lijst. Op de wand staan de lijst en het deel naast elkaar,
  met onderaan *Waarvoor is dit?* en Vorige en Volgende.
- **Een etage** is de tekening zonder dak met het blad ernaast, en eronder de
  strook met wat nog in te delen is. Slepen, ongedaan maken, zones, het blad
  per kamer en Verwarmen en koelen blijven zoals ze waren. Sleep je een
  apparaat boven een etage in de lijst, dan opent die etage.
- **Buiten** is het huis met zijn dak, zoals Thuis het tekent, met hetzelfde
  lijstje als Inrichten › Buiten (`huismodel.rondom`): elk deel aan of uit,
  met de ruimte uit Home Assistant die erbij hoort. Een ruimte die een carport
  is, hoort nu ook ergens bij.
- **Eén lijstje rond het huis.** Kies je bij Kamers en indeling een soort
  (garage, carport, terras), een auto op de oprit of een zone Tuinhuis, of
  maak je buiten een ruimte die zo heet, dan staat dat deel ook aan bij wat er
  rond het huis is (`huismodel.rondMet`). Kamer en Kamers en indeling tekenen
  buiten met dat lijstje, net als Thuis.
- **De garage en de carport staan ook in een tekening zonder dak**, en de
  garage is daar aan te tikken.
- **Het adres blijft werken:** `indeling.html#woonkamer/warmte` opent de etage
  van de kamer met de kamer gekozen; het adres wordt dan die etage.
- **Versie 0.65.0.** Besluit 192 en versie 0.64.0 zijn voor het sluipverbruik.

*Wat afviel:* de etages als knoppen naast de groep; een eigen lijstje rond het
huis bij Kamers en indeling (dan zijn er weer twee); een tweede oprit, terras
of garage tekenen, de buitenzones zoals moestuin of vijver in de tekening, en
een balkon bij één etage: dat komt later.

---

## 194. Een huis zonder slimme regeling: de app draait ook zonder zones

*Onderwerp: kern en regeling · Status: geldig*

Op 25 oktober 2026, voor de makeover naar het grote publiek. De configuratie
eiste minstens één zone en één klimaatapparaat; zonder slimme verwarming of
airco startte de dienst niet, terwijl licht, schermen, energie, op zon,
het sluipverbruik en de assistent daar niets mee te maken hebben. De bewoner
koos eerder (makeover, 23 oktober): **werkt zonder klimaat**, en klimaat staat
bij Wat je huis kan als iets dat erbij kan. Dit is de basis; een huis zonder
slimme meter of zonder panelen volgt na zijn schets.

*Besluit:*

- **Zones en klimaatapparaten zijn niet meer verplicht.** Zonder `zones` en
  `actuators` (of met lege lijsten) is de configuratie geldig; de regeling
  draait en heeft dan niets te regelen. Een zone die naar een apparaat wijst dat
  er niet is, blijft een fout.
- **Het begin** zegt het niet meer als blokkade: zonder gebied met een
  klimaatapparaat en een thermometer doet de app licht, schermen, energie en op
  zon, en kan comfort per kamer later erbij.
- **Wat de app zegt:** op Thuis "Geen zon, en er hoeft niets te draaien" in
  plaats van "geen kamer heeft iets nodig"; de assistent zegt "Het is rustig: er
  draait niets."
- **Comfort** toont dan alleen "Comfort per kamer kan erbij", met wat het
  oplevert. **Wat je huis kan** zet Op temperatuur, Verwarmen per kamer, Afwezig
  en vakantie en Op tijd warm of koel op "Airco of thermostaat nodig" (eerst
  stonden de laatste drie op "kijkt mee" of "leert nog").
- **Versie 0.67.0.**

*Wat afviel:* de klimaatstap van Inrichten aanpassen aan een huis met wel
apparaten in Home Assistant maar zonder zones (dat komt met de klimaatstap per
merk); een eigen keus "geen slimme regeling" bewaren (een huis zonder zones is
dat al).

---

## 195. Wat beweegt in een eigen laag: het huis weer licht genoeg voor een tablet aan de wand

*Onderwerp: weergave · Status: geldig*

Op 25 oktober 2026. Op de Galaxy Tab A7 Lite aan de wand (Fully Kiosk) werd
Thuis erg traag: bij Aanpassen schoof de kolom niet mee en reageerde niets meer
tot een herstart. De bewoner dacht aan de regen en vroeg eerst na te gaan waar
het aan lag, voordat er een lichte stand kwam. Gemeten in Edge op het formaat van
de tablet: de processor was het niet (ook tien keer vertraagd 1 tot 6% bezig,
een tik wachtte 2 tot 20 ms, opnieuw tekenen 150 tot 200 ms), en het geheugen
liep niet op (150 keer opnieuw tekenen: evenveel knopen en luisteraars). Wel het
schilderen: 60 keer per seconde de hele tekening, 316 ms schilderwerk per seconde
op een pc. De oorzaak waren de bewegende stroomlijnen: elke beweging in de
tekening laat de browser alles eronder opnieuw schilderen, en sinds huis 3.0
(besluit 187) is dat het eiland, de bomen, de verlopen en een vervaagde gloed om
die lijnen. De regen, het glas achter de kaarten en het masker van de kolom
maakten bijna geen verschil.

*Besluit:*

- **Wat beweegt, staat in een eigen laag.** `huis.teken` zet de stroom, een
  draaiende ventilator, damp, regen, sneeuw en vuurvliegjes (en wat met SMIL
  beweegt) in een tweede, doorzichtige tekening boven het huis, met de groepen
  eromheen. Het huis eronder staat stil en wordt één keer geschilderd. Gemeten:
  van 316 naar 15 ms per seconde, met regen van 307 naar 12. Het geldt op elke
  pagina met het huis.
- **De gloed om de stroom staat stil**; alleen de stipjes erop bewegen.
- **Geen lichte stand.** Met de oorzaak weg is die niet nodig; Minder beweging
  bij Weergave blijft er voor wie geen beweging wil.
- **De verdiepingen niet meer op het gras** (kamerweergave): bij een verdieping
  hoger zakt het eiland één etage, staat de etage eronder er vaag onder en loopt
  naar het gras weg, en staat erboven de omtrek van de volgende etage of het dak.
  De begane grond blijft op het gras, de kelder zoals hij was.
- **Kleiner:** in de grafiek Vandaag staat elk apparaat op een eigen regel met
  de baan eronder (een blokje vroeg op de dag liep door de naam); op de wand
  staan bij Aanpassen de knoppen van een smalle kaart in de kaart (ze vielen half
  weg), en een kaart die opnieuw gevuld wordt, houdt zijn knoppen.
- **Versie 0.67.1.** In 0.67.2 opgelost: het vak van de tekening gaat de laag
  dragen (`position: relative`), en daarmee telde op de telefoon een `top: 96px`
  uit de regel voor de wand mee; het huis zakte onder de stroombalk. Zo'n vak
  krijgt nu ook `inset: auto`.

*Wat afviel:* een lichte stand die zware delen uitzet (de oorzaak bleek één
ding, en dat is nu weg); de stroom stilzetten op een oudere tablet.

---

## 196. Een huis zonder slimme meter of zonder panelen

*Onderwerp: weergave · Status: geldig*

Op 25 oktober 2026, voor de makeover naar het grote publiek, na besluit 194 (een
huis zonder slimme regeling). Zonder slimme meter (P1) gaf de app "0 kW van het
net" en telde Opbrengst alle opgewekte stroom als zelf gebruikt; zonder panelen
stond er een zongrafiek zonder zon en heette de tab Opbrengst. Gekozen door de
bewoner (schets `Wand-Huis-Zonder.html`, "1 en 2 pakken we weer op").

*Besluit:*

- **Wat het huis heeft**, staat in `api/site`: `meter` (een netmeter in de
  configuratie) en `zonMeter` (de opbrengst van de panelen). Elke pagina leest
  het één keer en onthoudt het, zodat de navigatie het meteen goed zegt.
- **Zonder panelen** heet de tab **Verbruik**, met de kop "Je gebruikte …
  kWh stroom" en een kaart "Panelen erbij?" naar Wat je huis kan. De kaart
  Vandaag op Thuis zegt wat het huis vandaag gebruikte en kostte, met de
  **daluren van vandaag** eronder (`api/goedkoop`, uit het contract; op de dag
  van de klokwissel 23 of 25 uur). Bij Wat je huis kan staan op zon en
  apparaten op zon op "Zonnepanelen nodig".
- **Zonder slimme meter** schat de app: per uur gaat de zon eerst naar de
  apparaten met een eigen meter en wat een gewoon huis overdag gebruikt
  (`BASIS_ZONDER_METER_W`, 400 W), de rest naar het net. Liever te zuinig dan
  te mooi: bij het huis van de bewoner schatte dit oktober 47% zelf gebruikt,
  met de meter was het 63%; over het contractjaar 53% tegen 55%. Een jaar
  rekent dan per uur, niet per dag.
  - **Thuis:** bij de panelen "± 0,6 kW over, geschat", geen label en geen
    lijn van het net, op de telefoon zon en "over, geschat". Geen deel "zelf
    gebruikt" bij Vandaag. De kaart Sluipverbruik zegt dat het erbij kan met
    een slimme meter en wijst naar de meters.
  - **Opbrengst:** "Je panelen leverden … kWh"; opgewekt (gemeten), zelf
    gebruikt en bespaard met "±" en een label geschat; het schema "Waar je
    zonnestroom heen ging" alleen met de zon, naar het net "(geschat)", met hoe
    het geschat is; een kaart "Precies weten?" naar de meters.
  - **Wat je huis kan:** op zon, apparaten op zon en het sluipverbruik op
    "Slimme meter nodig"; Opbrengst werkt, met zelf gebruikt geschat. Instellingen
    vraagt niet meer om een meter van het net als het huis er geen heeft.
- **De regeling zelf** verandert niet: zonder netmeter viel op zon al weg
  (degraderen in de configuratie); de schatting is alleen om te tonen.
- **Versie 0.68.0.**

*Wat afviel:* "Wat Smart Climate scheelde" op Verbruik (in de schaduw valt er
niets te schelen, stap B); een eigen kaart Goedkope uren (de kaart Vandaag doet
het, zonder een nieuwe keuze); dynamische tarieven (de app kent alleen
dag en nacht); op zon sturen op de schatting.

---

## 197. Wat elk apparaat kan: de klimaatstap per merk in Inrichten

*Onderwerp: configuratie en onboarding · Status: geldig*

Op 25 oktober 2026, na besluit 196. De schets `Wand-Inrichten-Klimaat.html`
lag er sinds 23 oktober, met de keuzes van de bewoner: lijst links en details
rechts (op de telefoon één lijst die openklapt); met een open vraag mag je door,
en die staat bij Nog te doen; wat Home Assistant zegt plus een vaste tip per
koppeling, in beide talen; een bereik dat niet kan kloppen wordt een voorstel
dat de bewoner aanpast. Gelezen uit dit huis: de LG's staan er twee keer in
(LG ThinQ 7° tot 35°, SmartThinQ 16° tot 30°) en zeggen niet wat ze doen; de
Tuya in de badkamer geeft 0° tot 80° en "heat_cool" op; de radiatorknop en de
Nest zeggen wel wat ze doen.

*Besluit:*

- **Een nieuwe stap in Klimaat**, na Verwarmen en koelen (zo heet de stap
  ervoor nu): **Wat elk apparaat kan**.
- **De dienst geeft per klimaatapparaat `ha`**: de koppeling (het platform),
  het bereik, de standen, of het `hvac_action` geeft, en een tweede koppeling
  van hetzelfde apparaat.
- **Per apparaat punten**, elk werkt (✓), werkt met een omweg (halve stip, de
  zin zegt welke), een vraag (?), of kan niet (–):
  - wat het kan, met het bereik en of het droogt;
  - of het zegt wat het doet, of hoe Smart Climate het anders ziet (de
    stroommeter, of de temperatuur, een paar minuten later); infrarood zegt
    niets terug;
  - de stroommeter, of waarom die niet nodig is (de cv);
  - het filter, de batterij, en of het de kamer meet (een radiatorknop vlak bij
    de radiator);
  - "Zegt dat hij ook koelt" bij een thermostaat met alleen "heat_cool".
- **Een bereik onder 4° of boven 35°** kan niet kloppen: Smart Climate stelt 10°
  tot 25° voor (16° tot 30° bij een airco), de bewoner kiest anders. Volgende
  bewaart het voorstel. Het bereik staat in de indeling (`apparaten[].bereik`)
  en geldt in de regeling (`setpointRange`, de stand-by erbinnen).
- **De vraag "Wat verwarmt hij?"** bij een thermostaat zonder stroommeter die
  niet de ketel aanzet: de cv-ketel, elektrisch of weet ik niet
  (`apparaten[].warmte`). Open staat hij bij Nog te doen.
- **Een tip per koppeling**: LG (de cloud, een paar seconden), Nest (zijn eigen
  schema), Tuya (de cloud), infrarood, en een radiatorknop (stookt alleen als
  de ketel brandt); en wie er twee keer in staat, zegt via welke het stuurt.
- **De rol** (op temperatuur, op zon, kijkt mee) staat er ook, dezelfde als bij
  Verwarmen en koelen.
- **De thermostaat van de ketel**: in het voorstel gaat een thermostaat van een
  ketelkoppeling (Nest, tado, Netatmo, Honeywell en zo) voor; eerst was het de
  eerste in het huis, hier de badkamer.
- **Versie 0.69.0.**

*Wat afviel:* zelf kiezen via welke van twee koppelingen gestuurd wordt (dat
volgt de configuratie); een wattage per airco zonder meter kiezen (eerst 0,8 kW
zoals de regeling rekent); meer merken met een eigen tip (wat Home Assistant
zegt, staat er al).

---

## 198. Wat de wand zegt, de zon op zijn plek, de deurbel meteen, en feestdagen in het huis

*Onderwerp: weergave · Status: geldig*

Op 25 oktober 2026, na een dag met de tablet aan de wand. De bewoner zag:
- "De woonkamer wordt verwarmd" terwijl het oude systeem niets deed;
- "Het huis wacht op zon" terwijl de zon die dag niet meer kwam;
- een tuinhuis dat niet aan te tikken was;
- een zon die precies andersom liep;
- een droger met "Start op zon" die hij zelf had gestart;
- een deurbel die bij aanbellen niet liet zien wie er stond.

En hij vroeg om het seizoen en het weer in het huis aan of uit te zetten, en om
feestdagen.

*Besluit:*

- **Verwarmt alleen als hij stookt.** Een kamer "wordt verwarmd" (besluit 188)
  als het echte apparaat in die stand staat én, als het dat zegt
  (`hvac_action`), ook echt stookt of koelt. Een Nest op "verwarmen naar 20°"
  die stil staat: dan "zou verwarmen". De dienst bewaart wat een apparaat zegt
  dat het doet apart (`observedAction`); het logboek blijft zoals het was.
- **Wacht op zon, met de zon erbij.** De dienst rekent uit de ligging waar de
  zon staat: op, nog niet op, of vandaag niet meer genoeg ('s middags lager dan
  10°). Dan "Nog geen zon" of "Vandaag geen zon meer", en per kamer "Op zon
  zodra hij op is" of "Morgen weer op zon". De zin zegt koelen of verwarmen
  naar wat de kamer wil; eerst stond er altijd koelen.
- **Tuin en tuinhuis aan te tikken**: het vak van de tuin is zo groot als het
  gras op het eiland, dat van het tuinhuis ligt op het huisje zelf (eerst op
  een vaste plek ernaast).
- **De zon aan de kant van het oosten.** In de tekening ligt rechts de richting
  van het kompas min 90°; daar komt de zon op als daar het oosten ligt
  (`zon.opRechts`, anders het kompas). De schaduw valt van de zon af; eerst viel
  hij naar de zon toe.
- **De droger**: draait hij, dan "Zelf gestart" in plaats van "Start op zon";
  Smart Climate start nog niets zelf.
- **De deurbel meteen live**: het vloeiende beeld start tegelijk met het
  plaatje, met voorrang (aanbellen telt niet mee in de grens van vier live
  beelden), opnieuw als het wegvalt of het scherm net aangaat; tot dan na
  anderhalve tel elke seconde een vers plaatje (eerst na vijf).
- **Bij Weergave, onder "In het huis"**: Seizoenen, Het weer en Feestdagen,
  standaard aan, per account. Uit is een gewone groene dag zonder regen.
- **Feestdagen**, stil getekend, alleen bij het hele huis: een pompoen bij de
  deur met Halloween (24 oktober tot 1 november, 's avonds met een kaarsje),
  lichtjes langs de gevel met Kerst (6 december tot 6 januari), vuurwerk met
  Oud en Nieuw (31 december vanaf 18:00), eieren in het gras met Pasen (Goede
  Vrijdag tot tweede paasdag).
- **Versie 0.70.0.**

*Wat afviel:*
- Rekenen met de verwachting voor de rest van de dag (een bewolkte middag). Eerst
  de stand van de zon zelf.
- Feestdagen per land, zoals Koningsdag. Eerst wat overal gevierd wordt.
- Bewegende lichtjes; die kosten een oude tablet schilderwerk (besluit 195).

---

## 199. De wand neemt alle persoonlijke instellingen over van wie hij volgt

*Onderwerp: weergave · Status: geldig*

Op 25 oktober 2026, na 0.70.0. Twee dingen die de bewoner zag:
- **De drie nieuwe schakelaars** (seizoenen, weer, feestdagen) stonden bij Jij los
  in de lijst. Ze horen bij Weergave, onder een kopje Huis.
- **De wand volgt van wie hij is** (besluit 181) al wel voor de kaarten, de
  favorieten en de kleur. Voor de weergave, het thema en de taal nam hij die
  van zijn eigen schermaccount. Hij moet alles overnemen van wie hij op dat
  moment volgt.

*Besluit:*

- **Bij Jij** staan seizoenen, weer en feestdagen niet meer los; ze staan bij
  Weergave, onder **Huis**, met eenvoudig of uitgebreid, grotere letters en
  minder beweging.
- **De wand neemt alles over** van wie hij volgt: de dienst geeft bij `wand`
  ook `persoon` (de weergave, het thema en de taal van diens account), en een
  scherm aan de wand gebruikt die, naast de kaarten, de favorieten en de kleur.
  Wisselt wiens comfort geldt, dan wisselt de wand mee (binnen een minuut).
- **Weergave op de wand** laat zien wat geldt, met "De wand volgt de weergave
  van Noor": veranderen gaat bij Jij op de telefoon van die bewoner.
- **Versie 0.71.0.**

*Wat afviel:* de weergave op de wand zelf veranderen voor iemand anders (dat is
diens keuze, op diens telefoon); grotere letters op de wand (die schuift nooit,
besluit 164).

---

## 200. De film als trailer, en een groot welkom bij Inrichten

*Onderwerp: weergave · Status: geldig*

Op 25 oktober 2026, met de schetsen Wand-Film-3 en Wand- en
Tel-Inrichten-Welkom. De bewoner koos voor de film een trailer met wow. Wat
stoorde: het huis stond stil (klein rechts, steeds op dezelfde plek) en het
einde was saai. Eerder gevraagd (16 en 23 oktober): een mooie intro en
afsluiting, niet te snel, muziek die opbouwt, en stukken uit de app zoals de
etages, de apparaten en de assistent die praat. Voor wie nieuw is, koos hij een
groot welkom bij Inrichten; de film komt na Inrichten, zoals nu.

*Besluit:*

- **De film is een trailer** van acht shots op de maat (112 per minuut, twee
  maten per shot, het slot vier), zo'n veertig seconden. Een camera beweegt
  over het getekende huis, over het hele scherm:
  1. de opkomst, van nacht naar ochtend;
  2. je huis, met het aantal kamers en apparaten;
  3. een etage op hoogte, de andere vaag eromheen, zoals Kamer;
  4. je dak, met wat de panelen gisteren gaven;
  5. de apparaten, als kaarten uit de app naast de zolder, met wat ze nu doen;
  6. de assistent die praat: een vraag aan "Hé huis", en het antwoord loopt
     woord voor woord mee (de temperatuur van een kamer, en de zon van morgen);
  7. de drop, met wat deze maand van je eigen dak kwam;
  8. het slot: het logo, "Je huis kijkt mee", en Naar je huis of Nog een keer.
- **Alleen echte cijfers**: een shot zonder zijn cijfer valt weg. De muziek
  blijft dezelfde en volgt de shots: de drop valt op het getal van de maand.
- **Minder beweging** (bij de browser of bij Weergave): dezelfde shots, zonder
  vliegen en zonder meelopende woorden.
- **Groot welkom**: het eerste wat Inrichten laat zien, over het hele scherm
  en nog zonder de stappen. Links "Welkom thuis", drie beloftes, Begin en "Ik
  heb een back-up" (naar Toegang). Rechts bouwt het huis zich op uit wat Home
  Assistant al weet, etage na etage, dan buiten en de panelen. Op de wand hangt
  wat er gevonden is als labels aan het huis; op de telefoon staat het als een
  rij getallen onder het huis. Een tik geeft de lijst, zoals eerst.
- **Versie 0.72.0.**

*Wat afviel:*
- Een echte video: die moet geladen worden en kent je huis niet.
- Wat de assistent echt zou antwoorden: in de film staat alleen wat vaststaat.
- De film meteen na het welkom: eerst inrichten, dan de film als beloning.

---

## 201. De kaart Camera's: zoveel camera's als je wilt, met wat ze zien

*Onderwerp: weergave · Status: geldig*

Op 25 oktober 2026, met de schets Wand-Cameras. De bewoner wilde de kaart
Deurbel uitgebreider: een kaart Camera's waarop je zoveel camera's kiest als je
wilt, geschikt naar de maat van de kaart, en een tik maakt het beeld groter.
De deurbel zegt nog steeds wanneer er het laatst werd aangebeld; een camera
wanneer hij het laatst beweging zag, of dat er nu iets beweegt. Zijn camera's
herkennen ook personen, voertuigen en dieren: dat moest erin.

*Besluit:*

- **De kaart Deurbel wordt de kaart Camera's.** In de code blijft hij
  `deurbel` heten, zodat ieders indeling blijft staan.
- **Zoveel als je wilt**: bij Kies op de kaart zet je camera's aan of uit; wat
  je erbij zet komt achteraan. De keuze hoort bij je indeling, voor telefoon en
  wand samen (zoals de favorieten); zonder keuze staan ze er allemaal, de
  deurbel voorop.
- **Geschikt naar de maat**: breed één beeld groot, twee naast elkaar, drie met
  de eerste breed, vier en meer twee aan twee. Smal één beeld; de andere
  wisselen elke zes tellen, met een stipje per camera.
- **Wat beweegt, gaat voor**: dat beeld komt vooraan met een gloeiende rand en
  "Persoon, nu", en zijn plaatje ververst elke tien tellen (anders elke
  minuut). Bovenaan de kaart staat dan bijvoorbeeld "Persoon bij Camera oprit".
- **Per beeld een regel**: bij de deurbel wanneer er werd aangebeld; bij een
  camera wat hij nu ziet, of wanneer het laatst ("Beweging om 17:16", "Persoon,
  zondag 25 oktober"); zonder melders alleen de naam.
- **De melders zoekt de dienst zelf**: bewegingsmelders op hetzelfde apparaat
  als de camera, en uit hun sleutel of naam wat ze herkennen: een persoon, een
  voertuig of een dier. Een persoon gaat voor een dier, voor een voertuig, voor
  gewone beweging. Wanneer het laatst komt uit de historie van Home Assistant
  (`history/history_during_period`, lezen; de laatste twee dagen) en daarna
  uit wat de dienst ziet (`api/cameras`).
- **Een tik maakt het groot**: live, met de andere camera's eronder om te
  wisselen; na twee minuten dicht. Alleen de deurbel heeft voorrang in de grens
  van vier live beelden.
- **Versie 0.73.0.**

*Wat afviel:* beweging live op de kaart zelf (kost een oude tablet te veel); de
melder per camera zelf kiezen (de dienst vindt hem op het apparaat); een
melding op de telefoon bij een persoon (kan later bij Meldingen).


*Aanvulling (25 oktober 2026, versie 0.73.1):* de bel meldde een nieuw apparaat,
maar niet als er een verdween. Nu onthoudt hij welke apparaten het huis kent;
is er een tien minuten weg uit Home Assistant, dan staat er "Weg uit Home
Assistant: …", met de kamer waar het stond. Wat je zelf verbergt bij Indeling
telt niet, en is meer dan de helft tegelijk weg, dan is het huis even niet te
lezen en telt het ook niet. Komt het apparaat terug, dan gaat de melding stil
weg; na dertig dagen vergeet de bel het. Alleen bij de bel, niet op de
telefoon.

---

## 202. Klaarzetten voor iedereen: de assistent met één knop, volledig scherm, een eigen account voor de wand

*Onderwerp: configuratie en onboarding · Status: geldig*

Op 25 oktober 2026, met de schets Wand-Inrichten-Klaarzetten. De bewoner vond
de app functioneel af, maar zag waar mensen afhaken: het klaarzetten in Home
Assistant. De integratie vroeg na het neerzetten nog om Home Assistant te
herstarten en bij "Nieuw apparaat gevonden" op Toevoegen te tikken; de app
voelde in de app van Home Assistant niet als een eigen app; en nergens stond
dat een tablet aan de muur het beste een eigen account krijgt.

*Besluit:*

- **De assistent gaat aan bij Klaar, terwijl de film speelt.** De add-on zet
  de integratie neer (besluit 184), herstart Home Assistant als hij die versie
  nog niet geladen heeft, en voegt de integratie zelf toe met het adres en de
  sleutel van de add-on. Bij Inrichten is daar geen eigen knop voor: het
  begint als je bij Klaar op Speel af tikt, zodra de film zijn cijfers heeft
  (daarna speelt hij zonder verbinding). Na de film wacht de rondleiding met
  de drie stappen in beeld tot Home Assistant terug is; Overslaan doet
  hetzelfde zonder film. Klaarzetten zegt alleen dat het bij Klaar gebeurt.
  Bij Instellingen › Toegang staat de knop "Zet de assistent aan". Lukt het
  niet, dan staat er waarom, met Probeer opnieuw.
- **Dit verruimt de schrijfgrens, maar smal.** Naast licht, scènes en
  schermen mag de add-on nu twee dingen: Home Assistant herstarten
  (`homeassistant/restart`) en de eigen integratie toevoegen
  (`config/config_entries/flow`, alleen `smart_climate`). Allebei alleen na
  een tik van de beheerder (Speel af of Overslaan bij Klaar, of de knop bij
  Toegang), alleen in de add-on (via de Supervisor), en niet via HaClient. Geen
  andere integraties, geen add-ons installeren.
- **De stand blijft in de dienst** (`api/integratie` geeft `aanzetten` mee),
  zodat een pagina die tijdens het herstarten opnieuw laadt, ziet waar het is.
- **Volledig scherm staat standaard aan** in de app van Home Assistant; uit
  is een keuze per apparaat bij Functies › Dit scherm. De rondleiding heeft
  daar een extra stop die de knop terug naar Home Assistant aanwijst (in de
  zijbalk boven de bel, op de telefoon naast het tandwiel). De knop wordt
  opnieuw gezet als de navigatie opnieuw getekend wordt.
- **Een eigen stap "Een eigen account voor de wand"** in Inrichten, vóór Hoe
  ziet de wand eruit: waarom (de wand is een scherm, geen bewoner; geen
  beheerder; uitloggen op je telefoon raakt de wand niet), de drie stappen en
  een knop naar Personen. Is er al een scherm, dan staat er wie. Zonder inlog
  (lokaal) alleen een korte zin.
- **Versie 0.74.0.**

*Wat afviel:* de add-on zelf add-ons laten installeren voor de stem (dan wordt
hij manager en zakt zijn veiligheidsscore; voor "helemaal in huis" opent een
knop de pagina van de add-on, dat komt in 0.75.0); herstarten zonder te vragen;
een eigen app in de Play Store (later, als de rest staat).

*Aanvulling (28 oktober 2026, versie 0.75.0):* de app los op je startscherm
(via de eigen poort in Tailscale, besluit 160) blijft te moeilijk voor de
meeste mensen. Functies › Op je startscherm staat daarom onder een nieuw
kopje **Gevorderd**; de gewone weg is de app van Home Assistant, met volledig
scherm. Dat een add-on de startpagina van die app wordt, kan in Home
Assistant niet; de app kan wel de laatst geopende pagina onthouden.

---

## 203. De stem: van het apparaat zelf, of helemaal in huis

*Onderwerp: configuratie en onboarding · Status: geldig*

Op 25 oktober 2026, met de schets Wand-Inrichten-Klaarzetten (#stem); gebouwd
op 28 oktober. De bewoner zag dat de stem met Piper, Whisper en het wekwoord
niet voor iedereen weggelegd is: drie add-ons installeren, ze koppelen en een
spraakassistent maken. Zijn keuze: standaard de stem van het apparaat zelf,
zonder installatie (B), en voor gevorderden helemaal in huis met één knop (A).
De add-ons installeert de bewoner zelf (de add-on wordt geen manager), en
verstaan via de browser staat aan, met eerlijke uitleg.

*Besluit:*

- **Waar de stem vandaan komt** is een keuze bij Functies › Praten en in een
  nieuwe stap van Inrichten, "Hoe praat je huis?" (hoofdstuk Klaar, na
  Klaarzetten): **Met dit apparaat** of **Helemaal in huis**. Wat bij een keuze
  hoort, staat alleen onder de gekozen kaart; zo past het op de wand.
- **Met dit apparaat**: de telefoon of tablet leest voor met zijn eigen stem
  (alleen een stem die op het apparaat zelf draait), en zonder die stem Piper
  als die er is. Verstaan gaat via de browser zelf (Chrome, Safari), als dat aan
  staat; de tekst zegt dat Chrome het daarvoor naar Google stuurt en Safari naar
  Apple. Kan de browser het niet (de app van Home Assistant, Fully Kiosk), of
  staat het uit, dan verstaat Home Assistant het, als Whisper erin staat.
- **Helemaal in huis**: Piper leest voor, Whisper verstaat, en "Hé huis" op de
  wand gaat via openWakeWord, zoals het was (besluit 150). Alleen bij deze keuze
  staan de spraakassistent en "dit scherm luistert" bij Functies › Praten.
- **De drie add-ons op een rij** (alleen in de add-on, voor de beheerder):
  per add-on Staat erin, Gevonden (Home Assistant zag hem, nog niet bevestigd)
  of Installeer, dat zijn pagina in Home Assistant opent. Staan Whisper en
  Piper erin of zijn ze gevonden, dan maakt **Maak de spraakassistent** de
  rest: wat Home Assistant van de drie vond bevestigen, een spraakassistent
  "Smart Climate" maken in de taal van de app (met "Hé huis" als dat wekwoord
  er al is), en die kiezen met de stem helemaal in huis.
- **De schrijfgrens wordt weer iets ruimer, en blijft smal.** Na die tik van
  de beheerder mag de add-on via de Supervisor (niet via HaClient) twee dingen:
  een gevonden Wyoming-add-on bevestigen (`config/config_entries/flow`, alleen
  stromen van `wyoming`) en één spraakassistent maken
  (`assist_pipeline/pipeline/create`). Een bestaande "Smart Climate" blijft
  zoals hij is; Home Assistant zijn eigen voorkeur verandert niet. Lezen komt
  erbij: `config_entries/flow/progress` en `wake_word/info`.
- **De standaard**: wie de stem nog niet koos, krijgt helemaal in huis als Home
  Assistant al een spraakassistent heeft die verstaat (wie Whisper al had,
  houdt het); anders het apparaat.
- **Versie 0.75.0.**

*Wat afviel:* de add-ons zelf installeren (dan wordt de add-on manager en zakt
zijn veiligheidsscore); verstaan via de browser standaard uit (dan werkt praten
niet meteen); een stem die online praat voor het voorlezen; "Hé huis" in de
browser zelf (eerst meten of de Tab A7 het aankan).

---

## 204. De standaard voor een nieuw huis, en terug naar standaard

*Onderwerp: configuratie en onboarding · Status: geldig*

Op 28 oktober 2026. De bewoner wilde dat een nieuwe gebruiker niet zijn
instellingen voorgeschoteld krijgt, en dat je op een paar plekken terug kunt
naar de standaard. Nagelopen: het bestand van zijn huis (meter, Nest, zekering,
panelen) zit niet in de add-on; een nieuwe installatie begint leeg en leest wat
Home Assistant heeft. Wel stonden de standaarden op meer plekken, en net
verschillend: een nieuwe kamer kreeg voorverwarmen 19°, de basisregels 20°;
Inrichten liet de dag om 7:00 beginnen, de basisregels om 8:00.

*Besluit:*

- **Eén standaard, zuinig** (`backend/src/config/standaard.ts`): verwarmen tot
  20° overdag, 16° 's nachts, voorverwarmen 19°, weg 15°, vakantie 12°; koelen
  vanaf 25°, standaard alleen overdag (weg 27°, vakantie 28° als je het
  aanzet); "nooit warmer dan" twee graden boven koelen. De dag van 7:00 tot
  22:00, voorverwarmen vanaf 6:00. De basisregels, een kamer die er via de app
  bij komt, Inrichten en Comfort lezen hem allemaal hier; `api/comfort` geeft
  hem mee.
- **Binnen wat de apparaten kunnen.** Comfort geeft per kamer mee van welke
  tot welke stand de apparaten kunnen (`haalbaar`). Terug naar standaard en
  Inrichten blijven daarbinnen: een thermostaat die bij 16° begint, krijgt 16°
  voor weg. Eerst weigerde de dienst dan het hele comfort.
- **Terug naar standaard** op vier plekken:
  - bij een kamer in Comfort, klein in de kopregel, als hij afwijkt;
  - Comfort › Terug naar standaard: alle kamers en (bij de hoofdgebruiker) de
    dagdelen, pas na "zeker?";
  - bij elk onderdeel van Functies dat een voorstel heeft (camera's, deurbel,
    licht, weer, meldingen, praten), rechtsboven, als het afwijkt;
  - bij Jij: het uiterlijk (thema, de kleur van je plek, de weergave) en de
    kaarten op Thuis. Je favorieten blijven staan.
- **Wat op het eerste huis is afgesteld, blijft**, met uitleg in de code: op
  zon een graad verder, hulp bij opwarmen na vijf minuten en een halve graad,
  400 W zonder meter. Redelijk voor een gemiddeld huis.
- **Een huis met eigen waarden merkt niets**: dit vult alleen aan wat er nog
  niet is. Het huis van de bewoner heeft zijn tijden en temperaturen in zijn
  eigen bestand.
- **Versie 0.76.0.**

*Wat afviel:* de gangbare set (20/17/20/16/12, koelen vanaf 24°); de dag om
8:00; de waarden van het eerste huis voorzichtiger maken.

---

## 205. Het dak volgt het huis, en de ring van de zon

*Onderwerp: weergave · Status: geldig*

Op 28 oktober 2026. Bij het huis van de bewoner ligt de nok langs de straat:
de voorgevel kijkt naar het oosten (93°), en de zon valt 's ochtends op de
voorgevel en het dakvlak aan de voorkant. De tekening had het poppenhuis met
de nok van voor naar achter, dus de panelen lagen opzij en het kompas draaide
met een dakvlak in plaats van met het huis. Ook was het dak steiler dan het
gemeten dak (51°), en stond de zon als een stip op een boog.

*Besluit:*

- **Het dak zoals het huis ligt.** `api/huis` geeft `ligging` mee: waar de
  voorgevel kijkt, hoe de nok loopt en hoe steil het dak is. De nok loopt
  langs de straat, tenzij elk schuin vlak opzij kijkt; dan haaks. Langs de
  straat tekent het huis een glazen dakvlak aan de voorkant met de panelen
  erop, en de zolder erachter met een schuine achterwand; haaks blijft het
  poppenhuis. De helling is het gemiddelde van de schuine vlakken.
- **Zelf kiezen** bij Zonnepanelen › Zelf aanpassen: "De nok", langs of haaks
  op de straat. Haaks draait de vlakken een kwart, zodat de opbrengst klopt
  met de tekening.
- **Het kompas draait met de voorgevel**, op elke pagina met het huis.
- **De echte zon.** `api/zon` geeft de baan van vandaag mee, elke tien
  minuten van net voor opkomst tot net na ondergang. Bij Zonnepanelen staat de
  zon op zijn echte plek, met een ring rond het huis: een stip per uur en de
  tijd van opkomst en ondergang bij de uiteinden. De straal valt op het dakvlak
  dat de zon het best raakt; bij een dak opzij loopt de ring er niet doorheen.
  De schaduw valt aan de andere kant.
- **Niet op Thuis en niet op de telefoon.** Op Thuis liep de ring door de kop,
  de stromen en de labels; daar staat de zon zoals eerst op zijn boog, maar nu
  aan de goede kant. Op de telefoon is het te krap.
- **Uit te zetten** bij Jij › Weergave: "De baan van de zon". Uit staat
  alleen de zon zelf.
- **Versie 0.77.0.**

*Wat afviel:* een platte ring onder het huis (raakte de tekst en de labels);
de ring ook op Thuis; het dak altijd op de gemeten helling zonder grens (een
plat dak tekent toch schuin, met de panelen erop zoals eerst).

---

## 206. Buiten op Thuis: de tuin in zones, een blad per deel, en alles buiten uit

*Onderwerp: weergave · Status: geldig*

Op 28 oktober 2026, uit de schets Wand-Huis-Ligging. De bewoner heeft in de
achtertuin een border met gekleurde spots, en een tuinhuis met licht binnen en
gekleurde spots onder het overstek. Op Thuis kon je alleen het tuinhuis
aantikken; de oprit en de garage openden de kamer, en je ging weg van Thuis.

*Besluit:*

- **De tuin in zones, elk op een vaste plek**: het terras tegen het huis, het
  gazon in het midden, de border langs de rand, het tuinhuis achterin. Het
  overstek van het tuinhuis is een eigen soort zone. Een lamp in de border
  staat in de border, in de kleur van zijn lamp; het terras en het overstek
  lichten op als hun lampen branden. Elke zone is aan te tikken.
- **Een blad per deel, en je blijft op Thuis.** Een tik op de oprit, de garage,
  de tuin of een zone opent een blad naast het huis (op de telefoon onderin), en
  dat deel licht op in de tekening. Erin: de lampen met een schakelaar, alle
  lampen aan of uit, en wat er nog meer is: de auto aan de lader, een camera,
  de garagedeur, en de andere zones.
- **De garagedeur alleen bekijken.** `api/huis` geeft `toegang`: garagedeuren,
  poorten en deuren met open of dicht. De app opent of sluit ze nooit (besluit
  148).
- **Alles buiten**: een knop Buiten in de kopregel van de wand, met hoeveel
  lampen er branden. Per deel aan of uit, voor het huis en in de tuin, en
  "Alles buiten uit" in één keer. `api/licht` kent daarvoor `zone`
  (`kamer::zone`) en `buiten`; buiten gaat alleen uit. Alleen lampen, binnen de
  schrijfgrens van besluit 97.
- **Erbij in deze versie**: de helling van het dak kun je precies invullen bij
  Zonnepanelen › Zelf aanpassen (de bewoner mat 44°); de helderheid van het
  always-on display is een schuif van 0 tot 100, standaard 75 overdag en 25 in
  de avondstand.
- **De baan van de zon (besluit 205) doet overal iets**: uit haalt ook de
  stippelboog op Thuis weg, op de wand en op de telefoon. De bewoner zette hem
  uit op zijn telefoon en zag niets veranderen, want de ring staat alleen bij
  Zonnepanelen op de wand.
- **Versie 0.78.0.**

*Nagekomen, versie 0.78.1* (dezelfde avond, na proberen op het eigen huis):

- **De schakelaar slaat meteen om**, en het huis kleurt meteen mee. Eerst
  wachtte hij tot Home Assistant de lamp aan meldde; een groep Hue-lampen doet
  er een paar tellen over.
- **Licht buiten is te zien.** Een lamp van de border kleurt zijn stuk border
  over de hele lengte; één lamp in Home Assistant is vaak een groep
  wandlampen. Het licht van binnen valt uit het tuinhuis over de vlonder en het
  gras, en de spots onder het overstek geven een plas in hun kleur. Eerst was
  het een stip, en zag de bewoner niets gebeuren.
- **Een lamp in een zone** zet je bij Kamers en indeling: tik op de lamp en
  kies de zone. Dat staat er nu bij de zones, en het blad buiten heeft een link
  naar de zones en lampen van dat deel.
- **Wat is er rond je huis?: alleen aanvinken.** Het deel komt op zijn vaste
  plek. De keuzelijst met de ruimte uit Home Assistant, het lijstje ruimtes en
  het veld voor een nieuwe ruimte zijn weg; bij een deel dat aan staat een
  knopje naar zijn lampen en zones. Een ruimte die bij geen deel hoort, staat
  er nog om te openen. Bij Inrichten net zo.

*Wat afviel:* een eigen pagina Buiten (je verlaat Thuis, en de schets liet het
blad ernaast zien); de knop Buiten ook op de telefoon (de bovenbalk liep vol;
een tik op een deel buiten opent het blad ook); de garagedeur bedienen.

---

## 207. Sluipverbruik dat vaak terugkomt, de wand in Fully Kiosk, en een QA-ronde

*Onderwerp: weergave · Status: geldig*

Op 29 oktober 2026, na een QA-ronde op het eigen huis. Drie dingen vielen op:
de wand bleef 's nachts licht en leeg, bij Sluipverbruik stond "Vannacht
gewoon" terwijl 16 van de 30 nachten opvielen, en buiten stonden nog knoppen
voor links en rechts die sinds besluit 206 niets meer doen.

*Besluit:*

- **Vaak meer dan gewoon.** Valt een op de vier van de laatste 30 nachten op,
  niet per se op rij, dan zegt `api/sluipverbruik` dat in `vaak`: hoeveel
  nachten, hoeveel watt de middelste hoge nacht erboven ligt (een uitschieter
  telt dan niet zwaar), en sinds wanneer (de maanden terug zolang er een op de
  vier opviel). Hier wisselde het huis sinds augustus tussen 190 en 340 W. De
  app zet er een eigen kaart voor neer, met dezelfde vraag wat het is. Het
  antwoord geldt voor het patroon, over de reeksen heen; daarna geeft de bel er
  niet elke ochtend opnieuw een melding over. Je gewone nacht blijft het
  gemiddelde van de vijf laagste: die klopt als het huis zonder het extra.
- **Een staaf aantikken** bij Sluipverbruik toont die nacht of maand: hoeveel
  watt, en hoeveel boven of onder je gewone nacht, of tegen dezelfde maand een
  jaar eerder. Alles uit wat de dienst al geeft.
- **De wand in Fully Kiosk.** De melder `fully` is de camera van de wand zelf.
  Fully voert zijn gebeurtenissen (`onMotion`, `screenOn`) uit in de bovenste
  pagina, en in Home Assistant is dat niet de app (Ingress); een
  BroadcastChannel brengt ze erheen. Zet Fully het scherm zelf aan, dan toont de
  app de klok in plaats van een zwarte pagina. Bij Functies › Scherm uit zegt
  de wand of hij Fully ziet en of de camera meekijkt. Zonder melder staat er
  niet meer dat beweging het scherm aanzet.
- **Buiten een vaste plek, ook in het blad.** Geen Naar links en Naar rechts
  voor een deel buiten, geen pijltjes bij de zones van de tuin, en Weghalen in
  plaats van Kamer weghalen.
- **Opgeruimd.** Wat de app nergens gebruikte (teksten, CSS, drie stukken in
  de dienst) is weg; pagina's halen niets meer op wat ze niet gebruiken, en
  hetzelfde verzoek tegelijk gaat één keer.
- **Versie 0.79.0.**

*Wat afviel:* je gewone nacht als mediaan van de 30 nachten (dan wordt het
extra van de helft van de nachten gewoon, en zegt de app er niets meer over); de
camera alleen via de Fully-integratie van Home Assistant (die staat hier niet,
en de app hoort het zo zonder omweg).

*Nagekomen, versie 0.79.1* (dezelfde dag, de rest van de QA-ronde):

- **De film:** de kaarten bij Je apparaten gaven de temperatuur onder een
  andere naam door dan het rondje las, dus het rondje bleef leeg. En in het
  lichte thema waren de namen donker op een donkere kaart: de film heeft nu
  zijn eigen donkere kleuren.
- **De assistent** kent een kamer ook bij een gewone andere naam ("living
  room", "huiskamer", "attic"), als er maar één kamer bij past; eerst ging het
  antwoord dan over een andere kamer. Een onbekende kamer of nog geen besluit
  zegt hij letterlijk (`letterlijk` in het antwoord), zonder het
  sfeerzinnetje dat het model erachter zette.
- **Een kamer met alleen een airco op zon** wacht op zon, en zo zegt de
  assistent het ook (al in 0.79.0).
- **Nagelopen zonder fout:** alle stappen van Inrichten, de overige pagina's in
  het Nederlands en het Engels, het lichte thema, en opslaan met de hand. De
  regeling naast de oude YAML over drie dagen: de airco in de woonkamer was
  het altijd eens; die op de zolder zou vijf keer, hooguit een kwartier, zon
  gebruiken die de oude regeling liet liggen; de failsafe ging op 28 oktober
  twee uur aan door de temperatuursensor van de Hue-bewegingsmelder op zolder.

*Nagekomen, versie 0.79.2* (dezelfde dag, wat de assistent nog niet kon):

- **Aan zonder meer.** "Zet de airco aan" gaf de stand van nu, want "aan"
  zei niet of hij moest koelen of verwarmen. Nu is `aan` een wens: koelen of
  verwarmen naar wat de kamer nodig heeft (onder of boven het doel, anders de
  buitentemperatuur). Zonder kamer kiest hij de enige kamer die het kan, of
  vraagt welke. Een opdracht zonder kamer moet over klimaat gaan (airco,
  verwarming); licht en schermen blijven van de opdrachten (besluit 148).
- **Drie vragen erbij:** `thuis` (uit de aanwezigheid; op naam alleen met
  bewoners, na de rust van tien minuten), `terug` (vandaag uit het
  dagoverzicht, de maand uit Opbrengst) en `draait` (de apparaten die op zon
  wachten; een ander apparaat zegt hij dat hij niet ziet).
- **Wat de stroom kost** noemt eerst het hele huis deze maand, uit de regels
  van Opbrengst: stroom met de teruglevering ervan af, gas, en met de vaste
  kosten erbij. Daarna de apparaten met een eigen meter.
- **De borderverlichting** gloeit alleen in de border zelf en zachter; eerst
  straalde hij over de rand van de tuin.
- **Nagezocht zonder fout:** de zon van 760 W tegen 1.240 W terug op 27
  oktober. De zonnesensor meet eens per minuut, de slimme meter vaker; om
  12:36 ging er zo'n 2,7 kW uit terwijl de zon doorbrak. De regeling kijkt naar
  de slimme meter.

*Nagekomen, versie 0.79.3:* de ring van de zon (besluit 205) staat ook op het
always-on display overdag. Daar staan geen labels, stromen of kop op het huis,
en het huis staat rechts van de klok en de tekst; de reden om hem op Thuis weg
te laten geldt hier niet. 's Avonds niet (de zon is onder), en uit bij
Weergave zoals overal.

---

## 208. Luisteren in de dienst: het wekwoord met een schuif, en wachten tot je klaar bent

*Onderwerp: weergave · Status: geldig*

Gevraagd door de bewoner op 29 oktober 2026, als eerste stap van een
assistent die echt meedenkt: de wand reageerde regelmatig uit zichzelf op
"Hé huis", de gevoeligheid wilde hij zelf instellen, en het huis antwoordde
soms al voordat hij uitgesproken was. Beide hadden dezelfde oorzaak: de app
had het luisteren niet in de hand. Het wekwoord en het einde van de spraak
bepaalde Home Assistant (besluit 150), en de drempel van openWakeWord staat in
de add-on, waar de app niet bij mag (de rol *manager*, eerder afgewezen).

*Besluit:*

- **De dienst hoort het wekwoord zelf.** Het geluid van de wand liep al langs
  de dienst (besluit 150). Nu gaat het daar eerst door hetzelfde model als in
  de openWakeWord-add-on (`he_huis.onnx`, uit de training van besluit 150),
  met de twee voorstappen van openWakeWord (`melspectrogram.onnx`,
  `embedding_model.onnx`), stap voor stap zoals `openwakeword/utils.py`.
  Pas na het wekwoord start de dienst in Home Assistant een spraakopdracht,
  vanaf het uitschrijven (`start_stage: stt`). Zo heeft de spraakassistent
  ook geen wekwoord meer nodig.
- **Zonder bibliotheek** (`web/onnx.ts`). Het image houdt nul
  runtime-afhankelijkheden (besluit 57); een ONNX-runtime is tientallen
  megabytes en native code die op Alpine niet draait. De rekenaar kent alleen
  de 25 bewerkingen van deze drie modellen en weigert elke andere bij het
  laden. Elke stap van 80 ms zijn maar 8 van de 76 rijen nieuw; de lagen
  zonder rand in de tijd rekenen alleen die (`runSchuivend`), met dezelfde
  uitkomst (getoetst tot 1e-5). Eén stap kost op een Ryzen 7600X 7,4 ms; op
  de Pi naar schatting drie keer zoveel, niet gemeten.
- **Getoetst op de opnames van de training** (`tools/wekwoord-toets.ts`): van
  40 opnames met het wekwoord 95% gehoord, van 40 die erop lijken geen enkele
  (de training zelf: 93%). De kenmerken uit de training geven 0,97 voor een
  duidelijk "Hé huis" en 0,001 voor iets anders; die staan in de test.
- **De gevoeligheid per scherm**, in vijf standen bij Functies › Praten, van
  heel streng (0,85, twee stappen achter elkaar) tot heel gevoelig (0,3).
  Normaal is 0,5, zoals de add-on. Bewaard in die browser, net als "Dit scherm
  luistert"; de pagina geeft het mee aan `/api/luister`.
- **Wachten tot je klaar bent.** De dienst stuurt `no_vad` mee, zodat Home
  Assistant niet zelf stopt na 0,7 seconde stilte, en zegt zelf wanneer het
  geluid op is (`web/spraakeinde.ts`): luidheid per 10 ms tegen een
  achtergrond die meeloopt, praten pas na 150 ms (een tik is geen zin), klaar
  na de wachttijd van het scherm: Vlot 0,7 s, Normaal 1,2 s, Rustig 1,8 s.
  Ook als Home Assistant het wekwoord hoort, en op de telefoon.
- **Wakker zonder vraag is stil.** Komt er na het wekwoord binnen vijf
  seconden geen woord, dan was het waarschijnlijk niet voor het huis: de laag
  sluit zonder "niet verstaan". Functies › Praten zegt hoe vaak het huis
  vandaag wakker werd en hoe vaak zonder vraag, en raadt bij vaak een stand
  strenger aan. Alleen tijd, kans en of er een vraag kwam, in het geheugen;
  nooit geluid (`/api/luister-stand`).
- **Een halve zin wacht op de rest.** Eindigt wat Whisper uitschreef op een
  woord waar geen zin op eindigt ("de", "en", "in", "zet"), dan luistert de
  wand door zonder wekwoord en plakt het vervolg erachter, hooguit twee keer.
  Niet op "aan", "uit", "het" of "dan": daar eindigt een opdracht juist op.
- **Een veiligheidsklep.** Rekent het wekwoord gemiddeld meer dan 60% van de
  tijd die het geluid duurt, dan hoort Home Assistant het weer, tot de dienst
  herstart; Functies zegt dat. Zonder de modellen, of als de gekozen
  spraakassistent een ander wekwoord heeft, ook.
- **De modellen** staan in `backend/wekwoord/` (de NAS checkt `addon/` niet
  uit) en gaan mee in de add-on en het image van de NAS; alleen de `.tflite`
  uit `addon/wekwoord/` gaat naar `/share/openwakeword`. De twee voorstappen
  zijn van openWakeWord (CC BY-NC-SA 4.0), ongewijzigd; zie de LEESMIJ daar.
- **Versie 0.80.0.**

---

## 209. Een assistent die meedenkt: een gevoel wordt een opdracht, licht dat bij het moment past, en doorvragen

*Onderwerp: weergave · Status: geldig*

Gevraagd door de bewoner op 29 oktober 2026, stap 1 en 2 van het plan voor
een assistent die echt meedenkt: hij moet snappen dat "het is koud in de
woonkamer" verwarmen betekent en "het is donker in de keuken" licht, dat
licht meteen comfortabel is voor het dagdeel en het weer, alle kamers, zones
en apparaten kennen, doorvragen als er twee screens zijn ("klein of groot?"),
en 's avonds bij "zet de zithoek aan" vragen of de sfeerverlichting aan moet.

*Besluit:*

- **Een gevoel is een opdracht.** "Het is donker in de keuken" zet het licht
  daar aan, of feller als het al aan was; "het is hier zo fel" dimt het, in de
  enige kamer waar licht brandt of na de vraag welke. "Het is koud in de
  woonkamer", "ik heb het warm op zolder" en "het mag wat warmer" worden een
  wens om te verwarmen of te koelen (`gevoelWens`); die gaat de weg van
  besluit 75, en tot stap B zegt het huis wat het zou doen. Een vraag blijft
  een vraag: "waarom is het koud?" en "is het donker in de keuken?" niet. Een
  plek die de woordzoeker niet kent ("op de trap") laat hij aan het taalmodel.
- **Licht dat bij het moment past** (`web/lichtrecept.ts`). Gaat licht aan
  zonder getal en was het uit, dan kiest de dienst helderheid en wit uit de
  klok, de stand van de zon en het weer: overdag en bij grijs weer 100%
  neutraal, in de schemer 80% warm, 's avonds 70% warm, na tienen 45%, 's
  nachts (23:30 tot 6:00) 20%. Een lamp die al aan staat houdt zijn stand; een
  getal of tint die je noemt gaat voor. Het getal staat bij de feiten (besluit
  88), en de zin zegt waarom: "op 70%, warm voor de avond".
- **De delen van een kamer.** De zones uit de Indeling (besluit 95, 206) met
  eigen lampen zijn te bedienen bij naam ("zet de zithoek aan"), via de deur
  die de app al had (`doel: zone`), ook voor het taalmodel.
- **Doorvragen met korte keuzes.** Zijn er twee screens, of geen kamer
  genoemd, dan vraagt het huis welke, met het woord dat het verschil maakt
  ("klein of groot?", `onderscheid`), en geeft het keuzes mee: elk een label
  en de hele zin die het huis dan zelf verstaat. Op de pagina zijn het
  knoppen; de pagina stuurt ze mee met je volgende zin (`opties`), zodat "de
  grote", "de eerste", "ja" of "nee" begrepen worden (`kiesUit`). De dienst
  onthoudt niets: de gekozen zin gaat gewoon opnieuw door de woordzoeker, met
  dezelfde deuren en regels.
- **'s Avonds de sfeerverlichting.** Gaat het licht van een kamer of zone aan
  terwijl het uit was, 's avonds of later, dan vraagt het huis "Wil je de
  sfeerverlichting?" als er in die zone of kamer een sfeerlamp staat naast
  ander licht (sfeer, gezellig of avond in de naam), of bij een hele kamer een
  scène met zo'n naam. Ja zet alleen de sfeerlamp aan (of de scène), "Nee,
  gewoon licht" alles. Eén voorstel, zonder aandringen; overdag niet, en niet
  in een zone zonder sfeerlamp, zoals de keuken van een woonkeuken.
- **Gevonden op de wand (0.80.0):** "Kan je de lamp in de keuken aanzetten?"
  werd "Welk licht bedoel je?". In de Indeling is de keuken hier een zone van
  de woonkamer (een woonkeuken), en de assistent kende alleen kamers. Met de
  zones gaat het nu goed; de test bootst deze indeling na.
- **Wat het taalmodel straks mag zien.** Voor het brein (stap 3 van het plan)
  koos de bewoner: alles wat de assistent nodig heeft, ook of er iemand thuis
  is. Dat verruimt besluit 148 zodra het brein er is; in deze versie gaat er
  nog niets extra's naar het model, behalve de namen van de zones.
- **Versie 0.81.0.**

---

## 210. De klimaatbrug: tot stap B via de knoppen van het oude systeem

*Onderwerp: visie en principes · Status: geldig*

Gevraagd door de bewoner op 29 oktober 2026: "het is koud in de woonkamer"
moet echt warmer worden, niet alleen "dan zou ik". Klimaat bleef tot nu toe
dicht tot stap B (besluit 15, 64), en dat blijft voor de regeling van de app
zo. Uit drie wegen (wachten op B; een eigen deur naar de thermostaat, die het
oude systeem binnen drie minuten terugzet; of de knoppen van het oude
systeem) koos hij de knoppen. Voor de winterdataset maakt het niets uit: het
is een ingreep van een bewoner, zoals een draai aan de knop in Home
Assistant, en het oude systeem blijft de baas. Zo zie je alvast hoe de app de
apparaten bedient.

*Besluit:*

- **Een achtste smalle deur** in de client (`allowKnoppen`, `isKnopCall`):
  alleen `input_number.set_value` met een getal op
  `input_number.temp_nest_dag` of `input_number.temp_airco_woonkamer_koelen`,
  en `input_select.select_option` met de optie `dag` op
  `input_select.verwarming_modus`. Een thermostaat of airco zelf (`climate.`)
  komt hier nooit doorheen; een test bewijst dat. De deur is open als de
  brug aan staat, of als er nog iets terug moet.
- **Alleen in de add-on**, net als meldingen (besluit 183): de NAS kijkt mee en
  blijft eraf, anders ging een opdracht twee keer.
- **Standaard uit**, aan te zetten bij Functies › Praten, en alleen te zien als
  de knoppen van het oude systeem er zijn. Alleen voor dit huis: de knoppen
  staan in zijn YAML. Bij stap B verdwijnt de brug.
- **Wat hij doet** (`web/klimaatbrug.ts`), met de vier standaarden van de
  bewoner: verwarmen in de kamer van de Nest zet de dagtemperatuur een graad
  hoger, of op de genoemde temperatuur, binnen het bereik van de knop. 's
  Nachts, afwezig of bij voorverwarmen zet hij eerst de modus op dag; de timer
  van het oude systeem zet die na twee uur terug op automatisch. De zolder doet
  niet mee: daar verwarmt de airco alleen met zon of als hulp. Koelen gaat via
  de koelknop van de woonkamer, alleen als de koelstrategie aan staat. Bij
  vakantie of koelen in de regeling verwarmt hij niet.
- **Tot hoe laat** (besluit 75): wat je zegt ("een uur", "twee uur"), anders het
  eind van het dagdeel, 22:00, of 's nachts twee uur. Dan zet de brug de knop
  terug op zijn standaard (`…_standaard`), maar alleen als hij nog staat waar
  de brug hem zette: wie hem intussen zelf verzette, wint. Wat terug moet staat
  in `klimaatbrug.json` in de logmap, zodat een herstart het niet vergeet.
- **Via dezelfde weg als licht** (besluit 148): de assistent geeft een opdracht
  terug, de pagina stuurt die naar `/api/klimaat`, en de deur rekent opnieuw
  en toetst alles. Een gast mag het niet. Het antwoord zegt wat er gebeurt en
  tot wanneer, met elk getal als feit: "Ik zet de woonkamer op 21°, tot 22:00.
  Daarna weer 20°."
- **Versie 0.82.0.**

---

## 211. Sneller verstaan, de screens samen, en het venster dicht na een opdracht

*Onderwerp: weergave · Status: geldig*

Getest door de bewoner op de wand, 29 oktober 2026. Wat goed ging: "het is
koud in de woonkamer" en "het is donker in de keuken" deden wat ze moesten,
en "Hé huis" werkte snel. Wat niet: na je zin duurde het 20 tot 25 seconden
voordat de tekst in beeld kwam; "kan je de screens naar beneden doen?" vroeg
welke, "allebei" werkte niet, en een tik op "groot" werd een vraag over de
app; en na een opdracht bleef het venster luisteren zonder iets te doen.

*Besluit:*

- **De app kiest zelf hoe hij verstaat** (`web/verstaan.ts`). De spraakassistent
  die hier gekozen was, schreef uit met Google AI: in de logboeken van Home
  Assistant 32 tot 46 seconden per ronde, en 22 seconden voor een opname van
  2,2 seconden, waar Whisper in huis er 1,6 over deed. Nu neemt de dienst je
  zin na het wekwoord zelf op tot je klaar bent (besluit 208) en vraagt een
  spraak-naar-tekst in huis rechtstreeks om tekst (`/api/stt/<entiteit>`):
  Whisper eerst, dan een andere die geen cloud is. Er verandert niets in het
  huis. Zonder spraak-naar-tekst in huis gaat het via de spraakassistent,
  zoals eerst. De dienst schrijft per ronde in zijn logboek hoe lang het
  duurde.
- **Getoetst:** tien zinnen zoals de bewoner ze zegt, uitgesproken door drie stemmen
  (Piper en twee van Google), door beide uitgeschreven. Whisper (model "auto"
  in de add-on, op de Pi het kleinste): 7 van 30 foutloos, 28% woordfouten,
  1,8 s per zin. Google AI: 20 van 30, 16% woordfouten, 26 s per zin (soms 70
  tot 96 s, drie keer een fout). Whisper maakt er vooral bijna-goede woorden
  van ("wonkamer", "slabkamer", "zoldeer", "zette"). Daarom zet de dienst een
  woord dat heel dicht bij een naam uit het huis ligt recht (`verbeter`: één
  letter vanaf zes letters, twee vanaf negen, dezelfde eerste letter, zodat
  "wandkamer" nooit de badkamer wordt). Daarmee 15 van 30 foutloos, en een
  deel van de rest doet toch het goede. Een groter Whisper-model kiest de
  bewoner in de add-on; de app verandert geen andere add-ons. Met
  `small-int8` (dezelfde avond door de bewoner gezet): 20 van 30 foutloos, 8%
  woordfouten, 7 s per zin; na rechtzetten 25 van 30. Dat is beter dan Google
  AI, en bijna vier keer zo snel. Een s of z en een f of v tellen bij het
  rechtzetten als dezelfde beginletter ("solder" is de zolder).
- **Meer screens tegelijk.** Meervoud of "allebei" ("de screens", "alle
  screens", "beide") doet ze allemaal: de eerste als opdracht, de rest erachter
  (`meer`), elk door dezelfde deur. Bij één screen zonder kamer vraagt het huis
  welke, met "allebei" erbij, en de keuzes houden de richting vast ("Screen
  groot dicht"): eerst viel "naar beneden" eruit en werd het "Screen groot kan
  je doen".
- **Het venster sluit na een opdracht of antwoord**, twee en een halve seconde
  nadat het huis klaar is met praten. Alleen bij een vraag terug of als het je
  niet begreep, luistert het nog vijf seconden zonder wekwoord; "nee" of "oké
  bedankt" sluit het, zoals eerder.
- **Versie 0.83.0.**

---

## 212. De stem kiezen, en stem en luisteren op één plek

*Onderwerp: weergave · Status: geldig*

Gevraagd door de bewoner op 29 oktober 2026, na de schets
`Wand-Instellingen-Stem`: de stem kiezen in de app, vrouw of man, met per stem
een voorbeeld; weg met wat de app uit openWakeWord haalde (het wekwoord is
altijd "Hé huis") en met "Waar de stem vandaan komt": de app regelt dat zelf,
zodat het voor iedereen meteen werkt, tenzij je een stem uit de cloud kiest.
Google Cloud staat in zijn Home Assistant, met de Chirp 3 HD-stemmen in het
Nederlands.

*Besluit:*

- **Een eigen onderdeel bij Functies: Stem en luisteren.** Links de stem van je
  huis, rechts het luisteren ("Hé huis", hoe gevoelig, de wachttijd, of dit
  scherm luistert, en hoe de app verstaat). De keuze van de spraakassistent
  en "Met dit apparaat / Helemaal in huis" staan er niet meer: de app hoort het
  wekwoord zelf (besluit 208), verstaat met Whisper in huis als dat er is
  (besluit 211), en luistert anders zoals eerst.
- **De stem kies je uit een korte lijst** (`web/stemmen.ts`, `/api/stemmen`):
  van Google Chirp 3 HD zes vrouwen- en zes mannenstemmen, met een paar woorden
  over hoe ze klinken; van Piper de stemmen die niet brabbelen (Nathalie, Pim,
  Ronnie, Rdh; niet mls); en altijd "Dit apparaat", dat zonder iets erbij
  werkt. Alleen wat Home Assistant echt heeft, staat erin.
- **Eerst horen:** ▶ speelt een voorbeeldzin met die stem
  (`/api/stem?keuze=…`), ook vóór het kiezen; een tik op de kaart kiest hem en
  laat hem meteen horen. Bewaard bij Functies (`praten.stemKeuze`), voor het
  hele huis.
- **Een stem uit de cloud alleen als de bewoner hem kiest.** Besluit 141 zei dat
  de app nooit vanzelf een stem uit de cloud kiest; dat blijft zo. Vanzelf is
  het Piper als die er is, anders het apparaat. Kiest de bewoner Google, dan
  gaat alleen de tekst van het antwoord naar Google, niet zijn stem (tot een
  miljoen tekens per maand gratis); dat staat erbij.
- **Wie spreekt:** de dienst zegt de pagina welke stem spreekt (`spreek`), los
  van hoe hij luistert (`bron`). Kiest de bewoner het apparaat, dan spreekt
  ook de wand met de stem van de tablet; eerst bleef die dan stil.
- **Versie 0.84.0.**

---

## 213. Het brein: een gesprek, meer in één zin, en doe maar terug

*Onderwerp: weergave · Status: geldig*

Stap 3 van het plan voor een J.A.R.V.I.S.-gevoel (29 oktober 2026). De
bewoner koos eerst het gratis Gemini Flash-Lite via de AI-taak van Home
Assistant, met een teller bij Functies; het model mag alles zien wat het
nodig heeft, ook wie er thuis is. Tot nu toe was elke zin los, koos het model
hooguit één ding, en kon niets terug.

*Besluit:*

- **Een gesprek per scherm** (`web/brein.ts`, `Gesprekken`): de pagina stuurt
  een eigen id mee (`gesprek`), de dienst onthoudt de laatste zes beurten tien
  minuten lang. Het model ziet ze, zodat "en in de keuken ook" of "nog wat
  zachter" weet waar het over gaat.
- **Doe maar terug, zonder model.** Bij elke opdracht onthoudt de dienst hoe
  het was, uit de stand vóór de opdracht (`terugVan`): elke lamp zoals hij
  stond, een scherm naar zijn stand (of de andere kant op als hij die niet
  meldt), en bij de klimaatbrug de knop terug naar de standaard
  (`/api/klimaat` met `terug`, `KlimaatBrug.terugNu`). "Doe maar terug",
  "maak dat ongedaan" of "zet het terug zoals het was" stuurt dat door
  dezelfde deuren, één keer.
- **Meer in één zin:** "screens dicht en de lamp aan" leest de woordzoeker per
  deel (`herkenDelen`), alleen als hij álle delen begrijpt; anders de hele
  zin de gewone weg.
- **Het plan van het model** (`denk`): wat de woordzoeker niet begrijpt, gaat
  naar het model met de situatie: de klok, wat het huis doet, hoe warm het
  is, wie er thuis is, wat er draait, het weer, en vandaag en gisteren uit het
  logboek (`dagRegels`). Het model kiest een plan van hooguit vier stappen
  (licht, scène, scherm, klimaat via de brug), een vaste vraag, of een
  antwoord uit alleen die feiten. Elke stap gaat door dezelfde bouwers als de
  woordzoeker; elk getal in een zin moet een feit zijn (besluit 88). Woorden
  als "sluiten" of "dimmen 30%" vertaalt de dienst naar zijn eigen acties,
  want zo antwoordde Flash-Lite in de proef. Het model raakt zelf niets aan.
- **Wachten:** tien seconden op een plan (`DENK_MS`), vijf op eigen woorden.
  Een proef op 29 oktober: Flash-Lite deed er 8 tot 10 seconden over, ook een
  kale "zeg hallo" 13 tot 18; de AI-taak staat in Home Assistant op
  "Thinking level: auto". De opdracht mag nu 12.000 tekens zijn (was 6.000).
- **De teller** (`Teller`, `taalmodel-teller.json`, `/api/praten/teller`):
  per dag hoeveel vragen er naar het model gingen, de fouten, de gemiddelde en
  langste tijd, veertien dagen bewaard. Bij Functies › Praten, met een
  waarschuwing als het gemiddeld langer duurt dan de assistent wacht.
- **Te traag, dan geen eigen woorden** (`Teller.eigenWoordenNu`): duurden de
  laatste antwoorden van het model meestal langer dan de assistent wacht (vijf
  seconden), dan vraagt hij geen eigen woorden meer en zegt hij meteen het
  vaste antwoord; anders wachtte elk antwoord voor niets. Eens per tien
  minuten toch één keer, en het brein meet mee: wordt het model sneller, dan
  komen de eigen woorden vanzelf terug. Functies zegt het erbij (versie
  0.86.1).
- **Functies › Praten opnieuw ingedeeld** (30 oktober 2026, versie 0.87.0),
  zoals Stem en luisteren: links het brein (het model als kaart, vandaag in
  drie getallen, de week in staafjes, proberen, wat er naar buiten gaat),
  rechts wat de assistent mag bedienen met zinnen om te proberen. Samen met
  Stem en luisteren op één pagina past niet zonder scrollen; daarom twee
  pagina's naast elkaar in de lijst. Gemeten op 29
  oktober na het wisselen naar `gemini-flash-lite-latest`: een plan 6,6 tot
  9,5 seconden, "zeg hallo" 8 tot 12; het netwerk (onder 0,1 s) en de Pi
  waren het niet.
- **Wat naar het model gaat** staat bij Functies: je vraag als tekst, de
  laatste zinnen van het gesprek, hoe het huis ervoor staat (ook of er iemand
  thuis is) en de namen. Je stem en camerabeelden niet.
- Erbij, uit de wandtest: een getal met een komma klinkt als "21 komma 5"
  (`uitspraak`), en "Dit apparaat" spreekt ook in Fully Kiosk, dat in de
  webweergave geen spraak heeft (`app.zegMetApparaat`).
- **Versie 0.85.0.**

---

## 214. Hoe ver je huis is: de zonnewaaier

*Onderwerp: weergave · Status: geldig*

De bewoner vroeg op 29 oktober 2026 om een totale voortgangsmeter achter Wat
je huis kan: wat het huis kan, wat het al doet en hoe ver het leren is. Alleen
wat er uit Home Assistant komt; de ideeën en wat er nog bij kan blijven op Wat
je huis kan. Uit de schetsen `Wand-Voortgang` (met de visgraat ernaast) en
`Tel-Voortgang` koos hij de zonnewaaier.

*Besluit:*

- **Een eigen pagina** (`voortgang.html`): het huis komt op als een zon boven
  de horizon. Elke straal is een onderwerp uit `stand.kan`, in zes groepen;
  hoe verder hij reikt, hoe verder het is. Vier ringen: gevonden, geleerd,
  kijkt mee, werkt. De tekening staat in de kit (`kit/waaier.js`, stijl in
  `kit.css`), zodat de schetsen en de app dezelfde code gebruiken (besluit
  104).
- **Het getal in de zon telt alles mee** (`stand.voortgang`): werkt is 100%,
  kijkt mee 75% plus een kwart van de datasetmeter (`gereedheid.totaal`,
  besluit 64), leert 25 tot 50%. Op tijd warm leert met de seizoenen
  (`gereedheid.tijd`). Wat meekijkt groeit gestreept naar de buitenste ring.
- **Wat er nog bij kan staat er niet in** (stand `nodig`); wat uit staat of een
  instelling mist, krijgt een korte grijze straal op de eerste ring.
- **Rechts** wat er samen werkt en wanneer het klimaat zelf regelt: seizoenen,
  elke stand, de winterdagen en samen. **Onderaan** de weg erheen op schaal
  van de tijd; het moment met genoeg winterdagen is een schatting vanaf 1
  december en heet "op zijn vroegst". Zonder slimme regeling of zonder
  meekijken staan die twee er niet.
- **Een tik** op een straal opent het blad: de vier treden, wat het al weet en
  wat nog komt, met de knop naar de instelling. Op de telefoon staan de namen
  niet bij de stralen maar in de lijst eronder, met vier streepjes per
  onderwerp.
- **Twee ingangen:** de kleine waaier op de kaart Wat je huis kan bij
  Instellingen, en een knop op Wat je huis kan naast In Home Assistant. Zoeken
  op "voortgang" vindt hem ook. Een gast mag hem zien.
- **Leert nog is violet**, ook op Wat je huis kan en Instellingen, zodat het
  te onderscheiden is van kijkt mee.
- **De stralen groeien alleen de eerste keer**; een tik of nieuwe cijfers
  tekenen ze meteen, en een kleine waaier groeit nooit.
- **Versie 0.86.0.**

---

## 215. Sneller verstaan: het einde van je zin bij geluid, en rechtzetten op klank

*Onderwerp: weergave · Status: geldig*

Gemeld door de bewoner op 30 oktober 2026: met geluid in de kamer bleef het
huis lang denken dat er nog gepraat werd, en dat kostte tijd. Het einde van je
zin (besluit 208) volgde een achtergrondniveau dat alleen meeliep als er níet
gepraat werd; geluid dat telkens even boven die achtergrond kwam, zoals
tv-dialoog met stiltes ertussen, telde als praten. Dan luisterde het huis door
tot de grens van vijftien seconden.

*Besluit:*

- **Je eigen stem is de maat** (`Spraakeinde`): zodra je praat, onthoudt het
  huis hoe luid jij praat (het luidste van een twintigste seconde, zodat een
  tik niet telt). Wat 16 dB of meer zachter is, telt niet meer als praten; wat
  12 dB of meer zachter is, gaat mee in de achtergrond, ook terwijl je praat.
  Een zacht woord aan het eind ("… aan") telt nog wel.
- **Twee seconden zonder woord van jou**, en je zin is klaar, ook als de kamer
  blijft rommelen; de bewoner koos twee seconden. Bij de wachttijd Rustig
  (1,8 s) blijft dat twee seconden.
- Toetsen met nagebootste tv en geroezemoes; die met geroezemoes faalde met
  de oude manier.
- **Rechtzetten op klank** (`klank`, `verbeter`): een lamp bedienen duurde
  ruim tien seconden, waarvan Whisper small-int8 er zes. Gemeten op 30
  oktober met dezelfde 30 zinnen (drie stemmen): small-int8 6,1 s per zin en
  de app begreep er 27 hetzelfde uit; base-int8 2,1 s, maar 20. Wat base
  fout schreef, klonk wel goed ("sitoek", "zetuk", "koot", "koken",
  "womkamer", "Set de"). Nu zet het huis een woord ook op klank recht naar
  een naam uit het huis ("th" is t, "oe" u, "ou" o, s z, f v, geen h; gelijk,
  of één klank anders bij een naam van vijf klanken), en "set" aan het begin
  is zet. Daarmee begrijpt de app bij base-int8 er ook 27. Gewone woorden die
  op een naam lijken ("zonder", "kijken", "komen") zet het nooit recht; dat
  is nagegaan met alle 1444 woorden uit de teksten van de app. Een naam die
  nog een id is ("light.hal") geeft geen woord. De bewoner zette de
  Whisper-add-on op base-int8.
- **Versie 0.87.1.**

---

## 216. Te doen: herinneringen, de lijsten van Home Assistant, en afval en agenda

*Onderwerp: weergave · Status: geldig*

Stap 5 van het plan voor een J.A.R.V.I.S.-gevoel (30 oktober 2026), na de
schetsen `Wand-Te-doen` en `Tel-Te-doen`. Keuzes van de bewoner: de lijsten
zijn die van Home Assistant (de Boodschappenlijst en To-do, zodat ze ook in de
app van Home Assistant staan); een herinnering komt hardop op de wand als er
iemand thuis is, en als melding op de telefoon van wie hem vroeg; het huis
leest de agenda's Afval en Gezin, en ieder kiest bij Jij zijn eigen agenda's,
meer tegelijk, ook de gezinsagenda, of zet het uit. Geen extra tab: een kaart
op Thuis. De naam werd Te doen ("Niet vergeten" klonk raar).

*Besluit:*

- **Een nieuwe smalle deur** (`HaClient`, `allowTodo`, `isTodoCall`): alleen
  `todo.add_item` met een tekst, of `todo.update_item` met een tekst en klaar
  of niet klaar, op precies één `todo.`-entiteit. Niets weghalen, geen datum,
  geen andere lijstdienst. Alleen in de add-on, zoals de meldingen: de NAS
  kijkt mee. Lezen gaat met `calendar.get_events` en `todo.get_items`; daar
  verandert niets door.
- **Herinneringen bewaart de dienst zelf** (`web/tedoen.ts`,
  `herinneringen.json`). Elke vijftien seconden: wat aan de beurt is, gaat
  spelen, en de telefoon van wie hem vroeg krijgt een melding
  (`notify.mobile_app_…`, besluit 183). Een herinnering van de wand is voor
  het huis: alleen de wand. Na twee uur zonder antwoord is hij vanzelf klaar.
- **De wand** vraagt elke twintig seconden wat er speelt
  (`/api/te-doen?alleen=nu`), wekt zichzelf (besluit 164), toont het moment en
  zegt het één keer hardop, met Gedaan, Over 10 minuten en Over een uur. Met
  de stem: "gedaan", "straks", "over een uur".
- **De zinnen** leest de woordzoeker zonder model: een tijd in gewone woorden
  ("om half negen", "over een kwartier", "morgen om 7 uur", "vanavond",
  "donderdag om 16:15"; een uur zonder dagdeel is het eerstvolgende), iets op
  een lijst ("zet melk op de boodschappen", "we hebben geen eieren meer"), en
  vragen over de lijsten, het afval en de agenda van vandaag, morgen of de
  week. Zonder tijd vraagt het huis hoe laat, met drie keuzes. Een vraag zet
  nooit iets op een lijst.
- **De kaart op Thuis** staat er alleen als er iets is: het afval van vandaag
  of morgen, de eerstvolgende herinnering, de boodschappen. Een tik opent het
  blad: herinneringen, de week met afval en agenda's, en de lijsten om af te
  vinken of aan te vullen.
- **Instellen:** bij Functies › Te doen aan of uit, en welke lijst en agenda
  wat is (het voorstel kiest ze op hun naam); bij Jij je eigen agenda's
  (`voorkeuren.agenda`). Een eigen agenda staat nooit op de wand.
- **Versie 0.88.0.**
- **Na de eerste dag (0.88.1):** de bewoner vond Te doen niet: de kaart stond
  er alleen bij afval vandaag of morgen, een herinnering of boodschappen. Nu
  staat hij er altijd als Te doen aan staat ("Niets te doen" als er niets is),
  met het afval van de hele week. Bij Functies keuzelijsten in plaats van
  rijen knoppen (elf agenda's werd onoverzichtelijk), en een link naar je eigen
  agenda's bij Jij (`jij.html#agenda` opent het blad meteen).

---

## 217. Te doen als eigen tab, en de assistent als groep bij Instellingen

*Onderwerp: weergave · Status: geldig*

Na 0.88 (30 oktober 2026). De bewoner: "Ik ben nog steeds voor een tab. Daar
kan je taken, agenda, boodschappen, herinneringen op één pagina krijgen, met
een losse kaart die je kunt verbergen, net als de andere." Voor de ruimte op de
telefoon wees hij op een andere app: alleen iconen, en tekst bij de gekozen
tab. Bij de schetsen `Wand-Te-doen-tab` en `Tel-Te-doen-tab`: "zorg dat de hele
app meegroeit", en de instellingen van de assistent als eigen groep. Dit
vervangt in besluit 216 "geen extra tab" en het blad.

*Besluit:*

- **Zes tabs:** Te doen staat tussen Vandaag en Apparaten (`tedoen.html`). Op
  de wand drie kolommen: de herinneringen, de agenda van twee weken (vandaag en
  elke dag waarop iets staat, elke bron een eigen kleur: het afval naar zijn
  bak, het gezin roze, je eigen agenda's elk een kleur), en de boodschappen en
  to-do onder elkaar. Op de telefoon onder elkaar. Het blad van 216 is weg.
- **De tabbalk op de telefoon:** alleen iconen; de gekozen tab is een pil met
  zijn naam. Bij Te doen een getal: hoeveel herinneringen er vandaag nog komen
  (onthouden per tabblad, zodat niet elke pagina alles ophaalt).
- **De kaart op Thuis** is een gewone kaart (`tedoen` in `KAARTEN`): een tik
  opent de tab; verbergen en verplaatsen bij Thuis aanpassen. Standaard staat
  hij erbij, op de wand breed. Wie Thuis al had aangepast, voegt hem toe met
  Kaart toevoegen.
- **Instellingen › Assistent:** Praten met je huis, Stem en luisteren en Te
  doen staan in een eigen groep (`functies.html?groep=assistent`), Functies
  houdt de rest. Een oud adres als `functies.html#praten` gaat vanzelf naar de
  groep. Instellingen heeft zeven tegels, op de wand vier en drie.
- **Meegroeien:** Inrichten zet Te doen aan of uit bij Functies en heeft hem
  bij de kaarten van de wand; de rondleiding heeft een stop op de tab (dertien
  stops); Wat je huis kan en de zonnewaaier hebben het onderwerp Te doen onder
  Gemak; zoeken vindt Praten, Stem en Te doen.
- **De zonnewaaier:** geen blauw vak meer bij een tik op een straal (de
  markering van de browser en geselecteerde tekst).
- **Versie 0.89.0.**

---

## 218. Later uitvoeren, afvinken op uid, en de afgevinkte weghalen

*Onderwerp: weergave · Status: geldig*

Na 0.89 op de wand (30 oktober 2026). De bewoner: "Ik kan niet vragen om een
taak later uit te voeren. Vragen om na zonsondergang de screens dicht te doen
begrijpt de assistent niet. Ook over 5 min de lamp in de keuken aan wordt
direct uitgevoerd" (en op 5% gezet: het getal uit "over 5 minuten" werd als
helderheid gelezen). "Bij to-do kan ik niks afvinken": de app vinkte af op
naam, en Home Assistant pakte het eerste item met die naam, een oud item dat al
afgevinkt was. Keuzes van de bewoner: later op een tijd én bij de zon; wat
gepland staat in Te doen met annuleren; bij de lijsten de afgevinkte in één
keer weghalen (geen losse items); bij Instellingen een tegel Jij op de lege
plek. Ook: "wat staat er dinsdag op de agenda" werd niet begrepen, en op de
wand stond een knop naar "jouw agenda's" terwijl een scherm er geen heeft.

*Besluit:*

- **Later uitvoeren** (`web/gepland.ts`, `routes/gepland.ts`): een opdracht
  met een tijd ("over vijf minuten", "om 22:00", "morgen om zeven uur",
  "vanavond") of een zonsmoment ("na zonsondergang", "als het donker wordt",
  "morgen bij zonsopkomst") wordt bewaard in plaats van gedaan. Het
  zonsmoment rekent de dienst bij het plannen uit voor de plek van het huis.
  Alleen licht, scènes en schermen; het klimaat niet. De opdracht staat bij de
  herinneringen (`herinneringen.json`) met zijn stappen, speelt niet op de
  wand, en de dienst voert hem op het tijdstip zelf uit door dezelfde deuren
  als de pagina, binnen wat bij Functies aan staat. "Wat staat er gepland?"
  zegt het, "annuleer" haalt de laatste weg. Vraagt het huis door ("welke
  screen?"), dan houden de keuzes de tijd vast.
- **Te doen › Gepland:** onder de herinneringen, met de tijd (of "na
  zonsondergang") en een kruisje om te annuleren.
- **Een getal bij een tijd is geen stand:** "over 5 minuten", "om 8 uur" en
  "10 minuten" tellen niet als helderheid of schermstand.
- **Afvinken op uid:** de pagina stuurt de uid van het item mee; de deur geeft
  die door (`todo.update_item` met de uid als `item`). Een naam alleen kan
  vaker op een lijst staan.
- **De afgevinkte weghalen:** een knop per lijst ("3 afgevinkt weghalen"), die
  eerst vraagt ("Zeker? 3 weg"). De smalle deur van besluit 216 laat daarvoor
  ook `todo.remove_completed_items` door, zonder gegevens, op één lijst. Losse
  items weghalen kan nog steeds niet. Op een lange lijst toont de tab alles
  wat open is en de laatste vijf afgevinkte.
- **De agenda:** ook een dag van de week ("dinsdag", de eerstvolgende),
  overmorgen en volgende week (maandag tot en met zondag).
- **Jouw agenda's** alleen voor een bewoner: het overzicht zegt of wie kijkt
  er een is.
- **Instellingen:** acht tegels; de achtste is Inrichten, stap voor stap, op
  de wand en op de telefoon gelijk. Dat was eerst een knop bovenin. (In 0.90.0
  stond daar Jij, en op de wand Dit scherm; de bewoner vond twee situaties
  raar, en de telefoon heeft staand geen lege plek.)
- **Eén manier voor buiten:** de knop Buiten in de kopregel van Thuis (besluit
  206) is weg; buiten tik je aan op het huis, zoals een kamer, en daar staat
  Alles buiten. "We hebben ook geen knop Binnen."
- **Bij Jij geen rij "Herinneringen naar":** die wees naar dezelfde telefoon
  als Meldingen. De uitleg bij Agenda zegt waar een herinnering heen gaat.
- **Versie 0.90.0, en 0.90.1** (Inrichten, Buiten, Jij).

---

## 219. Je eigen agenda's op de wand als je thuis bent

*Onderwerp: weergave · Status: geldig*

Na 0.90 (30 oktober 2026). De bewoner: "Waarom zie ik mijn geselecteerde
agenda's niet op de wand als ik thuis ben?" Besluit 216 hield eigen agenda's
van de wand, voor wie er langsloopt. Keuzes van de bewoner: op de wand de
eigen agenda's van iedereen die thuis is (niet alleen van wie de wand volgt,
en niet per agenda aan te zetten), en alles van een afspraak, zoals op je
telefoon.

*Besluit:*

- **Wie thuis is**, zoals de regeling het ziet (het profiel uit het laatste
  besluit, besluit 147): van elke bewoner die thuis is en geen gast is, staan
  de agenda's die hij bij Jij koos op de wand. Gaat hij weg, dan verdwijnen ze.
  Afval en Gezin staan er altijd, zoals in 216.
- **Met de naam erbij:** op de wand krijgt elke bewoner een eigen kleur in de
  agenda, en zijn naam bij de afspraak en bij de bronnen bovenaan.
- **De assistent op de wand** leest ze ook voor ("wat staat er morgen?").
- Een bewoner op zijn eigen telefoon ziet, zoals altijd, zijn eigen agenda's.
- Dit vervangt in besluit 216 "een eigen agenda staat nooit op de wand".
- **Versie 0.91.0.**

---

## 220. Wat een nieuwe gebruiker tegenkwam

*Onderwerp: configuratie en onboarding · Status: geldig*

Een beoordeling van Smart Climate als nieuwe gebruiker (30 oktober 2026): een
lege installatie tegen de echte Home Assistant, het welkom, alle stappen van
Inrichten, en de pagina's op wand en telefoon. De bewoner vond alle punten goed
en voegde er twee toe: in Inrichten kon een elektrische vloerverwarming alleen
de Nest als thermostaat krijgen, en lampen in een groep stonden er ook los in.

*Besluit:*

- **Vloerverwarming in Inrichten** vraagt eerst "op water of elektrisch", zoals
  Kamers en indeling al deed. Op water gaat hij aan met de thermostaat van de
  cv; elektrisch met een thermostaat naar keuze (bewaard als
  `vloer-elektrisch`).
- **Een groep van Home Assistant** (platform `group`) is altijd een groep, ook
  als hij niet beschikbaar is en zijn lampen dan niet opsomt. "Hal (alles)"
  stond anders als losse lamp naast de spots in de hal.
- **Een kamer uit de naam** (besluit 157): naast de hele kamernaam ook een woord
  dat alleen in de naam van één kamer staat ("Matts" bij "Slaapkamer Matts"),
  of het woord voor een soort als er één kamer van die soort is ("hal" bij de
  Entree). Volgende neemt het voorstel over, zoals altijd.
- **De buitentemperatuur** wordt ook gevonden als hij in één woord heet
  (`sensor.buitentemperatuur`). Zonder die sensor mist de winterdataset een
  kolom.
- **Vandaag op één plek** (`Diensten.vandaag`): het logboek, aangevuld met de
  statistiek van Home Assistant waar het nog niets heeft. De pagina Vandaag
  deed dat al; nu ook de assistent, het brein en het weer. Op de eerste dag
  zeiden die anders "bijna niets geleverd" naast 3,1 kWh op Vandaag.
- **Mist nog** in plaats van "Nog te doen" (dat botste met de tab Te doen), en
  een stap telt daar alleen als hij niet nagelopen én niet ingevuld is. Op een
  ander apparaat telde anders alles weer als open.
- **Het welkom** telt etages en ruimtes zoals Inrichten (binnen, "en buiten"
  erbij) en gaat na het opslaan meteen naar de eerste stap, zonder tweede
  welkom.
- **De add-on in Home Assistant:** een `DOCS.md` voor de gebruiker, en
  `translations/` met een naam en uitleg per instelling. De drie technische
  getallen zijn optioneel; leeg is de standaard van de dienst.
- **Kleiner:** een bevestigde ligging telt bij Instellingen als gekozen; de
  klaarzetlijst zegt dat de ruimtes van Home Assistant bedoeld zijn; Thuis zegt
  in de schaduw "Het huis kijkt mee"; Te doen heeft overal hetzelfde icoon; de
  rondleiding noemt geen aantal stops meer; de README zegt dat de app Engels
  spreekt.
- Een licentie kiezen ligt bij de bewoner.
- **Versie 0.92.0.**

---

## 221. Groepen van Zigbee2MQTT, en de rest van de beoordeling

*Onderwerp: weergave · Status: deels vervangen door 360*

Na besluit 220 (30 oktober 2026). De bewoner: de spots van Matts en Mylan
zitten in Zigbee2MQTT in een groep. Zigbee2MQTT zet zo'n groep in Home
Assistant als gewone lamp ("Plafonnière Matts", model Group), zonder zijn
lampen te noemen; de app zag daardoor de groep én de drie spots. Keuzes van de
bewoner: een groep als één lamp, alleen voor Zigbee2MQTT (Hue-zones en groepen
van Home Assistant blijven zoals ze zijn), en de vier open punten uit de
beoordeling meteen.

*Besluit:*

- **De leden uit Zigbee2MQTT zelf.** Zigbee2MQTT bewaart zijn groepen op
  `zigbee2mqtt/bridge/groups`; Home Assistant geeft dat bericht door met
  `mqtt/subscribe`. De dienst leest het bij het laden van het huis, alleen als
  er lampen van Zigbee2MQTT zijn, en zegt het meteen weer op. Alleen lezen.
  Een groep is `<nummer>_light_zigbee2mqtt`, een lamp `<ieee>_light_zigbee2mqtt`.
- **Een groep van Zigbee2MQTT is één lamp**, zoals een armatuur met verborgen
  peren: de groep staat in het huis, zijn lampen niet, en een plek die een lamp
  al had gaat naar de groep. Nooit een overzicht. Zonder het bericht blijft
  alles zoals het was.
- **Praten met je huis** zegt "vaste antwoorden, zonder AI" of "eigen woorden,
  met een AI".
- **Apparaten:** doet het apparaat het niet zelf, dan begint de zin onder de
  stand met "Smart Climate zou:". Zo zijn twee doelen bij één thermostaat uit
  elkaar te houden.
- **Opbrengst:** "63% van je zon" achter wat je zelf gebruikte.
- **Thuis:** alleen de bel telt; de sleutel van Onderhoud telde dezelfde
  batterijen en filters. Op de telefoon staat de sleutel naast de bel en opent
  hij meteen de lijst.
- **Hé huis:** het lijstje met add-ons stond er in de add-on al (besluit 203;
  de beoordeling draaide erbuiten). Staat het wekwoord nog niet in de
  spraakassistent, dan openen twee knoppen openWakeWord en Spraakassistenten
  in Home Assistant. De dienst herstart geen add-on zelf.
- **Versie 0.93.0.**

---

## 222. SunArc: een nieuwe naam en een eigen teken

*Onderwerp: weergave · Status: geldig*

31 oktober 2026. De bewoner liet drie logo's maken onder de naam SunARC en
koos ontwerp 2, zonder de bogen eromheen: het lijkt het meest op de
zonnewaaier van besluit 214. De stralen mogen ook bewegen als stem van de
assistent, en daar mag hij rond. De naam: Sun voor de zon, arc voor de boog
van de waaier, en ARC voor Autonomous Residential Climate. Keuzes van de
bewoner: SunArc met die ondertitel, door voor eigen gebruik, en alles wat je
ziet krijgt de nieuwe naam (schets `design/app2/Logo.html`).

*Besluit:*

- **Het teken** is een halve zon op de horizon met negen stralen van
  ongelijke lengte, van links naar rechts mint, ijs en violet: de kleuren van
  werkt, kijkt mee en leert in de zonnewaaier. Kleiner dan 48 pixels vijf
  dikkere stralen, anders is het een vlek. `frontend/tools/iconen.cjs` maakt
  alles uit één tekening: `kit/icoon.svg`, `kit/icoon-klein.svg`,
  `kit/merk.svg`, de iconen van de app en de beta (met BETA eronder; dat
  deed `beta-icoon.py`, dat is weg), en `icon.png`, `logo.png` en
  `dark_logo.png` voor de add-on, die er nog geen had.
- **Het teken staat** waar het gekleurde vierkantje stond: bovenaan de
  zijbalk, bij Welkom, Inrichten, Inloggen en het begin, en groot aan het eind
  van de film.
- **De naam SunArc** staat overal waar je hem ziet: de app, de teksten in
  beide talen, wat de assistent zegt, de add-on, de integratie voor Assist,
  de README en de schetsen. De technische namen blijven: het domein
  `smart_climate`, de slug `hems_climate`, de soort back-up en de repository.
  Zo blijft een bestaande installatie werken zonder opnieuw toevoegen.
- **Wat op naam zoekt, kent beide namen:** de update van de eigen add-on
  (titel "SunArc" of "Smart Climate") en de spraakassistent die we maakten.
  Anders zou een bestaande "Smart Climate" er een tweede naast krijgen.
- **Assist verstaat** "sunarc" en "sun arc" in de zinnen die eerst "smart
  climate" noemden; "smart climate" blijft ook werken.
- De naam is niet vrij: een Iers zonne-energiebedrijf heet SunArc, en
  Sunarc Technology in Denemarken maakt zonneglas. Voor eigen gebruik en als
  open project is dat geen bezwaar; wordt het een product (besluit 34), dan
  eerst het merkenregister nakijken.
- Wat vóór deze versie gebeurde, houdt zijn naam: dit log, de lijst met wat er
  nieuw was en de changelog zeggen Smart Climate.
- **Versie 0.94.0.**

*Aangevuld (0.94.1, 31 oktober 2026):* de bewoner zag het oude teken nog bij
de assistent en in de browser.

- **De integratie** heeft een map `brand/` met `icon.png`, `logo.png` en
  `dark_logo.png` (ook `@2x`). Home Assistant leest die sinds 2026.3 uit de
  integratie zelf; zonder stond de assistent er zonder logo. Integratie 1.2.0.
- **De add-on** heeft één `logo.png` die op licht en donker leesbaar is (Sun
  in zon, Arc in ijs). Home Assistant kent bij een add-on geen
  `dark_logo.png`; die was in 0.94.0 een vergissing en is weg.
- **De browser** hield het oude icoon vast, omdat het adres gelijk bleef. De
  iconen heten nu `icoon-192.png?v=sunarc`, ook in het manifest, zodat een
  tabblad en een geïnstalleerde app het nieuwe ophalen. De cijferpagina had nog
  een thermometer en een oranje stip; die heeft nu het teken.
- **De zijbalk van Home Assistant** kent alleen standaardiconen: daar staat nu
  `mdi:weather-sunset`, de zon op de horizon.
- **Versie 0.94.1.**

---

## 223. De licentie: AGPL-3.0

*Onderwerp: configuratie en onboarding · Status: geldig*

31 oktober 2026. De repository is openbaar sinds 17 oktober, maar had geen
licentie: kijken mocht, gebruiken niet. Voor wie de app wil installeren, en
voor de route naar meer gebruikers (het rapport "SunArc polijsten", ronde 4),
is een licentie nodig. Afgewogen: vrij (MIT of Apache-2.0, zoals Home
Assistant), delen verplicht (GPL-3.0), of delen verplicht ook als dienst of op
een apparaat (AGPL-3.0). De bewoner koos AGPL-3.0.

*Besluit:*

- **De code van SunArc valt onder AGPL-3.0** (`LICENSE`, de tekst van GitHub).
  Wie een aangepaste versie verspreidt of aanbiedt, ook op een kastje (stap H,
  besluit 34), deelt de broncode. De bewoner heeft alle code zelf laten
  schrijven en houdt dus de rechten: een eigen licentie voor een bedrijf kan
  later nog.
- **De naam en het teken** vallen er niet onder (besluit 222).
- **Van anderen**, in de README: qrcode-generator (MIT), de letters Bricolage
  Grotesque en Figtree (OFL 1.1), en de twee voorstappen van het wekwoord uit
  openWakeWord (CC BY-NC-SA 4.0). De dienst en de weergave hebben verder geen
  pakketten die meegaan.
- **Let op bij stap H:** die voorstappen mogen niet commercieel gebruikt
  worden. Een kastje dat verkocht wordt, heeft voor "Hé huis" andere
  voorstappen nodig, of een afspraak met de maker. Voor eigen gebruik en als
  open project is het goed.
- Geen nieuwe versie: er verandert niets aan de app.

---

## 224. De assistent bij screens en tijden, en de zon als stem

*Onderwerp: weergave · Status: geldig*

31 oktober 2026, ronde 1 uit het rapport "SunArc polijsten". De bewoner vroeg
"de screens om half acht dicht" en kreeg "ik doe screens dicht om 09:00". Bij
één screen ging het grote dicht zonder dat de assistent vroeg welke. Het
gesprek stond niet meer in het logboek; nagespeeld met de drie schermen van
het huis kwamen er vier oorzaken boven.

*Besluit:*

- **Aan elkaar geschreven werkwoorden:** "dichtdoen", "opendraaien",
  "aandoen" en zo verder worden losse woorden voordat de woordzoeker leest.
  Whisper schrijft ze vaak als één woord; dan ging de zin naar het taalmodel.
  Ook "neerlaten" en "optrekken" zijn een richting.
- **Half is een stand, geen tijd:** niet na "om" en niet voor een uur ("half
  acht", "half 8"). Een tijd in de zin telt ook niet als stand in procenten.
- **Twee screens in de genoemde kamer:** dan blijft het een vraag. Eerst pakte
  "het screen in de woonkamer" het eerste screen van de kamer.
- **Koos het taalmodel één screen** dat de zin niet noemt (ook niet verbogen,
  zoals "het grote"), en zijn er meer, dan stelt de assistent dezelfde vraag
  als de woordzoeker (`schermVaag`).
- **Een opdracht met een tijd** die de woordzoeker niet leest: het taalmodel
  krijgt de zin zonder de tijd en zegt alleen wát. De tijd houdt Gepland zelf
  vast. Lukt dat niet, dan een vast antwoord ("Ik hoorde om 19:30, maar niet
  wat er dan moet gebeuren"). Een vrije zin van het model met een eigen tijd
  komt er bij zo'n opdracht nooit meer uit. Een vraag met een tijd ("wat doet
  het licht om half acht") gaat gewoon door.
- **Vanavond** was in orde: "vanavond om half acht" om 19:00 is vandaag. Het
  rapport zei eerst anders; dat kwam door wereldtijd in de proef.
- **De zon als stem** (schets `design/app2/Logo.html`): de bol wordt de zon met
  twintig stralen. `kit/zon.js` tekent en beweegt hem: ademen in rust, het
  geluid van de microfoon bij luisteren, een golf die ronddraait bij nadenken,
  en de echte stem bij praten. Op de pagina Assistent en in het venster van "Hé
  huis"; elders, zoals onderaan Thuis, Kamer, de deurbel, een herinnering en de
  film, staat hij stil (`kit/zon.svg`). Met Minder beweging staan de stralen
  stil. Een dicht venster rekent niet mee.
- **Versie 0.95.0.**

---

## 225. Sfeerzinnen: menselijker en wisselend

*Onderwerp: weergave · Status: geldig*

31 oktober 2026, het begin van ronde 2 uit het rapport "SunArc polijsten". De
bewoner wilde de sfeerzinnen menselijker en dynamischer: de kop en de zin op
Thuis, en wat de assistent zegt als hij begint en afsluit. En Chirp, de stem
van Google, sprak "app" uit als de letters E en P.

*Besluit:*

- **De kop op Thuis** volgt het dagdeel en het weer: "Frisse ochtend", "Warme
  middag", "Rustige avond", "Het huis slaapt". Er zijn een paar varianten, en
  die wisselen per drie uur. Zo zegt Thuis niet elke dag hetzelfde, maar
  flikkert de kop ook niet.
- **Meer kamers in de schaduw:** eronder één samenvatting in plaats van
  "Zolder: zou verwarmen." per kamer. Bijvoorbeeld: "Binnen 18 tot 19,8°,
  buiten 11°. Vier kamers zijn kouder dan je wilt. Het huis kijkt nog mee." De
  kamers zelf staan al in het huis.
- **Eén kamer in de schaduw:** "De zolder is fris" of "De woonkamer is warm",
  met de getallen eronder, in plaats van "De zolder zou verwarmen".
- **Niets te doen:** wat de panelen geven en hoe het buiten is ("Je panelen
  geven 1,2 kW. Geen kamer heeft iets nodig. Buiten is het 11°."), in plaats
  van "Er draait niets" en "Geen zon, en geen kamer heeft iets nodig".
- Wat iets meldt, blijft zoals het was: een kamer die echt verwarmd wordt, de
  droger, wachten op zon, een storing.
- **De assistent begint** met je naam, de kop van dat moment en een vraag die
  per uur wisselt: "Goedemiddag, Ricardo. Frisse middag. Wat kan ik voor je
  doen?". **Hij sluit af** met drie varianten per soort ("Graag gedaan, hoor.",
  "Welterusten, slaap lekker.", "Goed. Roep maar als er iets is.").
- **Hardop:** de klankregels voor Piper ("ep", "erko", "geevel") gelden alleen
  nog voor Piper en andere Wyoming-stemmen. Chirp en de stem van je toestel
  krijgen "app" en "airco" zoals ze zijn. "cee vee" blijft voor iedereen.
- **Opgelost:** bij twee of meer kamers stond er "de de zolder". De namen
  hebben hun lidwoord al, en het samenvoegen zette er nog een voor. Dat gold ook
  voor "wacht op zon" en "worden gekoeld".
- **Versie 0.96.0.**

---

## 226. Rust op Thuis, Apparaten en Vandaag, en wat nu speelt bovenaan

*Onderwerp: weergave · Status: geldig*

31 oktober 2026, het tweede stuk van ronde 2 uit het rapport "SunArc
polijsten". Daarbij een punt van de bewoner: de kaart van een apparaat op zon
en de kaart Te doen verschijnen pas als er iets is, en kwamen dan onderaan de
kolom. Aan de wand schuift niemand, dus de droger die draait of de GFT aan de
straat zag je niet.

*Besluit:*

- **Wat nu speelt, bovenaan:** een apparaat dat draait of wacht, Straks
  (wachten op zon), en uit Te doen het afval vanaf vijf uur de avond ervoor tot
  twaalf uur op de dag zelf, of een herinnering binnen twee uur. Dat kan met
  CSS (`order`): de kaarten verhuizen niet in de pagina, dus je eigen volgorde
  blijft, en tijdens het aanpassen staat alles op zijn eigen plek. Op de
  telefoon komen ze direct onder het huis.
- **Thuis:** de sleutel van Onderhoud is weg. De bel telt en toont dezelfde
  batterijen en filters al (besluit 221). De pil "Kijkt mee" op de wand is ook
  weg; de kop zegt het (besluit 225).
- **Zou verwarmen is rustig:** een kamer die alleen in de schaduw iets zou
  doen, gloeit niet meer oranje in het huis en in de lijst op de telefoon.
  Oranje betekent "let op". In stap B, als het huis echt regelt, gloeit hij
  weer. De dienst zet daarvoor `klopt` alleen in de schaduw kritisch.
- **Apparaten:** "SunArc zou: …" staat één keer boven de kaarten als het op
  twee of meer kaarten hetzelfde zou zijn ("SunArc zou bij 5 apparaten:
  verwarmen naar 20°"). Zonder meter staat er rechtsboven niets meer in plaats
  van "– geen meter". De kaart Toevoegen is op de wand alleen de kop. De
  stroombalk noemt ook je panelen, en 's avonds, als de omvormer niets
  doorgeeft, is wat van het net komt het huis.
- **Vandaag:** het warmste moment van een kamer pas na drie uur meten. Een
  moment zonder actie ("Thermostaat badkamer: doel 20°") zegt het doel niet
  nog eens eronder.
- **Versie 0.97.0.**

---

## 227. Instellingen zonder doorlopen, en terug naar dezelfde stap van Inrichten

*Onderwerp: weergave · Status: geldig*

31 oktober 2026, het derde stuk van ronde 2 uit het rapport "SunArc
polijsten", met punt 8 van de bewoner: wie vanuit Inrichten naar Home
Assistant of naar een andere pagina gaat, moet op dezelfde stap terugkomen.

*Besluit:*

- **Een groep bij Instellingen** heeft geen "1 van 8" met Vorige en Volgende
  meer. Doorlopen hoort bij Inrichten; in een groep is de lijst links de weg.
  Bovenaan alleen wat mist, geen groen "4 klaar".
- **De tegels bij Instellingen** krijgen alleen een pil als er iets mist; geen
  groen "Klaar". De tegel Inrichten blijft, zoals de bewoner op 30 oktober
  vroeg (0.90.1).
- **Bewoners en toegang:** Bewoners opent meteen zijn eigen pagina (een deel
  met `href`); daar stond alleen een knop erheen. De sleutel voor de
  assistent staat er alleen nog als de integratie niet is toegevoegd; in de
  add-on geeft SunArc hem zelf (besluit 202).
- **Terug naar Inrichten:** Inrichten onthoudt per tabblad, een uur lang, bij
  welke stap je wegging (`sessionStorage`). Een pagina die je daarvandaan
  opent, toont "‹ Inrichten" in plaats van "‹ Instellingen", naar die stap.
  Ga je met een knop naar Home Assistant en open je SunArc weer, dan komt de
  app op die stap uit in plaats van op Thuis, één keer. Terug in Inrichten
  is alles weer gewoon.
- HACS blijft voorlopig: wie SunArc buiten de add-on draait, zet de integratie
  daarmee neer.
- **Versie 0.98.0.**

---

## 228. Minder bubbels

*Onderwerp: weergave · Status: geldig*

31 oktober 2026, het vierde stuk van ronde 2 uit het rapport "SunArc
polijsten". De bewoner: "op veel plekken ben je geneigd al die klikbare
bubbels te gebruiken". Dezelfde afgeronde knop stond voor een keuze, een stand,
een voorbeeld en een etiket.

*Besluit:*

- **Eén keuze uit twee tot vier** is een segmentbalk: één vorm, de keuze licht
  op. `app.segmenten(el)` zet de klasse `seg` op een `.chips`-rij met twee tot
  vier knoppen waarvan er hooguit één aan staat; de knoppen houden hun gedrag.
  Een rij waar je meer tegelijk kiest (`data-meer`, zoals de thermometers per
  kamer) blijft zoals hij is. Inrichten doet het na elke stap.
- **Iets aan of uit per ding:** de kaarten van de wand zijn schakelaars in twee
  kolommen, in plaats van dertien knoppen.
- **Een voorbeeld om te vragen** onderaan Thuis is tekst tussen
  aanhalingstekens, geen knop.
- **Een etiket op een apparaat** is gewone tekst in één regel: "Houdt op
  temperatuur · filter 20%".
- Kiezen uit veel was al een keuzelijst (de dag, de hoofdzekering). Wat je huis
  kan en Hoe ver je huis is samenvoegen volgt apart.
- **Versie 0.99.0.**

---

## 229. Twee pagina's, rustiger: Wat je huis kan en Hoe ver je huis is

*Onderwerp: weergave · Status: geldig*

31 oktober 2026, het laatste stuk van ronde 2 uit het rapport "SunArc
polijsten". Het plan was de twee pagina's samen te voegen. Na de schets koos de
bewoner anders: "ik mis de progressie meter en de suggesties ook nog. ik ben
bang dat we beter 2 paginas kunnen behouden met wat slimme wijzigingen".

*Besluit:*

- **Beide pagina's blijven.** Wat je huis kan zegt per functie hoe het ervoor
  staat (besluit 130); Hoe ver je huis is houdt de zonnewaaier en de weg naar zelf
  regelen (besluit 214). De knop met de kleine waaier verbindt ze.
- **De tellers bovenaan zijn tekst met een stipje,** geen pillen. Op Wat je
  huis kan blijven ze een filter: een tik laat alleen die stand zien, en de
  gekozen stand is onderstreept.
- **Een stand in een regel** (werkt, kijkt mee, leert nog, staat uit) is een
  stipje met een woord. Alleen wat iets van je vraagt, "vul in" en "iets
  nodig", blijft een omlijnd etiket (besluit 228).
- **Versie 0.100.0**, samen met besluit 230.

---

## 230. Een thuisbatterij op je eigen uren

*Onderwerp: meten, data en analyse · Status: geldig*

31 oktober 2026. De bewoner: "bij de batterij zie ik nu wel een maandelijks
besparing maar ik zou wel een aanbevolen capaciteit accu willen zien erbij met
hoeveel er ongeveer tekort kwam en waar de accu dan had bij kunnen springen".
Tot nu toe rekende Wat je huis kan met één maand: het kleinste van wat er naar
het net ging en wat ervan kwam, keer 0,85. Daaruit volgt geen maat, en ook niet
wanneer.

*Besluit:*

- **De dienst rekent het afgelopen jaar per uur na** (`web/accu.ts`,
  `api/accu`), uit de meters van het net. Per uur laadt de batterij met wat er
  terugging (90% komt terug) en levert hij wat er van het net kwam, zolang hij
  iets heeft. Laden en leveren gaan met hooguit de helft van zijn maat per uur,
  en minstens 2,5 kW. Een heel jaar, zodat de zomer en de winter allebei
  meetellen.
- **De maten zijn 2,5, 5, 7,5, 10, 12,5, 15 en 20 kWh.** Aanbevolen is de
  kleinste die minstens 90% doet van wat de grootste zou doen: groter levert
  dan nauwelijks meer op.
- **Het blad zegt:** welke maat past, wat hij gemiddeld per maand oplevert
  vanaf 2027, hoeveel er van het net kwam, wat hij daarvan zelf had geleverd en
  wat er dan nog tekortkwam, op hoeveel dagen hij leeg raakte, en wat de maat
  erboven meer had gedaan. Daaronder per uur van de dag wanneer hij had
  bijgesprongen.
- **Een schatting.** Wat er binnen een uur heen en weer ging, ziet de meter
  niet; zonder teruglevering is er geen som. Het jaar per uur is zwaar, dus de
  dienst bewaart de som zes uur, of tot de meters veranderen.
- **Versie 0.100.0**, samen met besluit 229.

---

## 231. Hoe je huis warmte vasthoudt: het thermisch model leert en laat zien

*Onderwerp: meten, data en analyse · Status: geldig*

1 november 2026. De bewoner: "ik mis bij leren eigenlijk nog 1 van de
belangrijkste aspecten. het thermische model". Onder "Wat het huis eerst
leert" stond alleen "Op tijd warm of koel", met het aantal gemeten dagen. De
tekst beloofde dat het huis leert hoe snel elke kamer afkoelt, maar dat
gebeurde nergens. Het thermisch model is stap D (besluit 46), en de gegevens
ervoor worden sinds september vastgelegd (besluit 65). Gekozen na een schets
(`design/app2/Wand-Warmte.html`): leren en laten zien, als eigen regel.

*Besluit:*

- **De dienst leert per zone uit het beslislogboek** (`web/thermisch.ts`,
  `api/thermisch`), per kwartier, over hooguit 180 dagen:
  - **afkoelen:** stukken van minstens drie uur zonder zon en zonder dat er
    iets verwarmt of koelt. Volgens Newton is de helling −k maal het verschil met
    buiten; de helling geldt over het hele stuk, omdat de meter per kwartier te
    grof is;
  - **zon:** kwartieren met zon en niets aan, wat er na het afkoelen
    overblijft, per kW van de panelen;
  - **elk apparaat van de zone:** kwartieren waarin alleen dat apparaat iets
    deed, wat er na afkoelen en zon overblijft, apart voor verwarmen en koelen.
    Een apparaat doet iets als het doel boven (verwarmen) of onder (koelen) de
    kamer ligt.
- **Eerlijk over wat het niet weet.** Een verwarmer die zo minder dan 0,2° per
  uur geeft, heet "nog onduidelijk" in plaats van een getal: het logboek ziet
  niet of de ketel werkelijk brandt. Wat het apparaat kan maar nooit deed, heet
  "nog niet gezien". Zekerheid staat in vier streepjes, zoals bij Hoe ver je
  huis is.
- **Een regel onder Leren** met een blad: een dag zonder verwarming bij 5°
  buiten per kamer, hoe ver de eerste kamer in een nacht zakt, na hoeveel
  dagen hij half naar buiten is, per kamer wat het weet, en wat het nog nodig
  heeft. Het telt mee in de zonnewaaier. "Op tijd warm of koel" zegt nu dat
  het wacht tot het huis het stoken kent.
- **Een keer per dag uitgerekend** en bewaard als `thermisch.json` naast het
  logboek. Op het logboek van de NAS (5 september tot 31 oktober) duurt dat
  minder dan twee seconden. De uitkomst komt overeen met de losse schatting
  van 28 oktober: de woonkamer koelt 0,08° per uur af bij 10° verschil, de
  zolder 0,10°.
- **Alleen wereldbeeld** (besluit 46): de regeling gebruikt het nog niet.
  Vooruitrekenen wanneer de cv of airco aan moet, volgt als het model het
  stoken kent. Komt de ventilatie, dan begint het afkoelen opnieuw (zie "Wat
  nog een besluit wacht").
- **Versie 0.101.0.**

---

## 232. Het logo naast de klok, en Over deze app

*Onderwerp: weergave · Status: geldig*

1 november 2026. De bewoner: "logo in Portretstand links naast de klok mag en
ook op het always on display aan de wand", en "ook aanklik wat je naar over
deze app brengt en daar staat groot voluit het logo". Het teken van SunArc
(besluit 222) stond alleen in de balk van de wand.

*Besluit:*

- **Het logo staat links naast de klok:** op Thuis staand (telefoon, of een
  tablet die rechtop staat) en op het always-on display van de wand, zowel de
  dagstand als de avondstand. 's Avonds is het gedimd, net als de klok.
- **Een tik op het logo opent Over deze app** (`over.html`), ook het logo in de
  balk van de wand. Op het always-on display wekt die tik de wand en opent hij
  dezelfde pagina.
- **Over deze app** toont het logo groot en voluit, met SunArc en "Autonomous
  Residential Climate". Ernaast staan de versie met wat er in de laatste versie
  nieuw is, wat de naam betekent, en dat SunArc open source is onder de
  AGPL-3.0 (besluit 223), met een link naar de broncode. Rustig, zonder
  scrollen op de wand.
- **Versie 0.102.0.**

---

## 233. Wat Whisper vast verkeerd hoort, rechtzetten

*Onderwerp: weergave · Status: geldig*

1 november 2026, met het akkoord van de bewoner voor de meting uit het rapport
"SunArc polijsten". De Whisper-add-on bleek al op small-int8 te staan. Twintig
zinnen van het huis, uitgesproken door drie Nederlandse en Vlaamse stemmen van
Piper, gingen via Wyoming rechtstreeks naar Whisper op de Pi:

- ongeveer 6 seconden per zin, voor 2,3 seconden geluid (5,4 tot 7,2 s);
- 29 van de 60 zinnen woord voor woord goed. Fouten zaten vooral in woorden
  van het huis: "screen" werd "schreeuwen" of "skriis", "airco" werd "IJko" of
  "ayacot", "jacuzzi" werd "jaken zee", "plafonnière" werd "plafond hier";
- het rechtzetten op klank (besluit 215) maakte er al 37 van.

*Besluit:*

- **Een korte lijst van vaste misverstanden** (`VERHOORD` in
  `woordzoeker.ts`), die eerst gaat, vóór het rechtzetten op klank. Daarmee
  komen 51 van de 60 zinnen woord voor woord goed uit. Van de rest is een
  deel onschuldig, zoals "8" in plaats van "acht".
- **Een echt woord alleen waar het de naam moet zijn:** "schreeuwen" wordt
  alleen "screen" na "het", "de", "kleine" of "grote", en "plafond" alleen
  voor "hier". De rest van de lijst bestaat niet in het Nederlands.
- **Small-int8 is de beste keuze.** De bewoner zette de add-on daarna op
  base-int8, en dezelfde 60 zinnen gingen opnieuw door Whisper. Base-int8 is
  drie keer zo snel (2,1 s per zin), maar maar 17 zinnen kwamen er woord voor
  woord goed uit, en met de lijst en het rechtzetten op klank 21; bij
  small-int8 zijn dat er 51. Base hoort vooral langere woorden verkeerd
  ("plaats van meer", "eigen codecimaand", "boot schap en leist"): dat haalt
  geen lijst recht.
- **Een meting met stemmen van Piper**, geen echte opnames: met je eigen stem
  en geluid in de kamer gaat er meer mis.
- **Versie 0.102.1.**

---

## 234. Vast en gepland: herhalen, de zon met minuten, en aanpassen

*Onderwerp: weergave · Status: geldig*

1 november 2026, ronde 3 uit het rapport "SunArc polijsten". De bewoner:
"je moet ook kunnen vragen, zet lamp woonkamer elke dag om 08:00 aan", en bij
Gepland "een knop aanpassen waar je bijvoorbeeld tijd (of
zonsondergang/opkomst) kunt aangeven en/of herhaling". Tot nu toe deed de
dienst een geplande opdracht één keer (besluit 218). Gekozen na de schetsen
`Wand-Gepland` en `Tel-Gepland`: een eigen pagina vanuit Te doen, per opdracht
overslaan als niemand thuis is (standaard gaat hij door), en het klimaat met
de hand daarna, met een eigen schets.

*Besluit:*

- **Een opdracht heeft een moment en een herhaling.** Het moment is een tijd,
  of de zon (op of onder) met minuten ervoor of erna. De herhaling is één
  keer, elke dag, werkdagen, het weekend, of gekozen dagen. Na elke keer
  rekent de dienst het volgende moment uit (`volgendeMoment` in
  `gepland.ts`), op de klok en de zon van het huis. Een oude opdracht zonder
  herhaling blijft één keer.
- **Pauzeren:** een opdracht die uit staat, slaat zijn beurt over; een vaste
  komt daarna gewoon terug. **Overslaan als niemand thuis is** kies je per
  opdracht; dan slaat hij ook op vakantie over. Standaard gaat hij door.
- **Met je stem:** "elke dag", "elke ochtend", "elke werkdag", "doordeweeks",
  "in het weekend", "elke maandag en woensdag", en "een kwartier voor
  zonsondergang" of "10 minuten na zonsopkomst". Het uur geldt zoals je het
  zegt: "elke werkdag om zeven" is 07:00. De assistent zegt wat hij vastlegde
  en wanneer de eerste keer is: "Goed, elke werkdag om 07:00: zet de lamp in
  de keuken aan. De eerste keer is morgen om 07:00."
- **Een eigen pagina** (`gepland.html`): bovenaan de dag als boog, net als het
  logo, met de zon van opkomst tot ondergang en elke opdracht van vandaag op
  zijn moment. Daaronder twee lijsten: "Vandaag nog" en "De komende dagen",
  met een schakelaar per opdracht. Een tik opent Aanpassen, met Wanneer (één
  balk: om een tijd, zonsopkomst of zonsondergang, met minuten ervoor of
  erna), Herhalen (een lijst; de zeven dagen pas bij Kies dagen), Overslaan
  als niemand thuis is, en Weghalen. Wat je doet, verander je met een nieuwe
  opdracht; Nieuw opent de assistent.
- **Te doen** toont één regel "Vast en gepland" met hoeveel er is en wanneer
  de volgende is, in plaats van de losse lijst met Annuleren.
- Het blijft binnen wat de app mag: licht, scènes en schermen (besluit 218).
- **Versie 0.103.0.**

---

## 235. Klimaat met de hand: elk apparaat, via de knop of direct, met een eindtijd

*Onderwerp: visie en principes · Status: geldig*

1 november 2026, ronde 3 uit het rapport "SunArc polijsten", punt 5. De
bewoner bedient de airco of de thermostaat soms met de hand via het oude
systeem, en vroeg of SunArc dat ook kan. Tot stap B blijft het regelen bij de
oude regeling (besluit 15, 64); de klimaatbrug (besluit 210) deed alleen de
Nest en het koelen in de woonkamer. Gekozen na de schetsen `Wand-Klimaat-Hand`
en `Tel-Klimaat-Hand`.

*Wat de oude regeling doet* (nagelezen in `klimaat_controller_apply`): in de
winter verwarmt zij met een airco alleen met zon over (`pv_verwarmen`) of als
hulp voor de cv. Staat een airco op verwarmen, dan neemt het pv-deel het over: het
zet hem op 18° bij stroom van het net, tenzij een knop met de hand verzet is
(`manuele_override_actief`), of als de kamer warm genoeg is.

*Besluit:*

- **Elk klimaatapparaat met de hand** (`web/hand.ts`, `api/hand`):
  - de Nest via de dagtemperatuur, 's nachts eerst de modus op dag, zoals de
    klimaatbrug;
  - koelen met een airco via zijn koelknop, alleen als de koelstrategie aan
    staat;
  - de badkamer via de uit-temperatuur overdag;
  - **verwarmen met een airco** (woonkamer en zolder): de knop van die airco
    op het doel, zodat de regeling een handmatige stand ziet, en de airco zelf
    op verwarmen. Gekozen door de bewoner: anders gaat de zolder pas aan als er zon
    is.
  - een radiatorknop die niet in de regeling zit (zoals de Sonoff TRVZB in de
    keuken, besluit 126): zijn eigen doel, direct; daarna terug naar het doel
    van daarvoor, niet uit;
  - een stekker met een warmtebron die niet in de regeling zit, direct aan.
- **Een negende smalle deur** in de client (`allowHand`, `isHandCall`):
  alleen `climate.set_hvac_mode` (warm of uit), `climate.set_temperature`
  (5 tot 30°) en `climate.turn_off` op de twee airco's en de radiatorknoppen
  buiten de regeling, en `switch.turn_on`
  of `turn_off` op de stekkers met een warmtebron uit Indeling. Koelen of een
  andere stand komt er niet door, en de Nest zelf ook niet; een test bewijst
  dat. Alleen in de add-on, alleen als "Klimaat via je eigen regeling" aan
  staat bij Functies, of als er nog iets terug moet. De regeling van SunArc
  zelf schrijft nog steeds niets tot stap B.
- **Altijd met een eindtijd:** 1 uur, 2 uur, of het eind van het dagdeel
  (22:00, 's nachts twee uur). Dan gaat de knop terug naar zijn standaard en
  de airco of stekker uit, maar alleen als ze nog staan zoals de app ze zette:
  wie intussen zelf iets verzette, wint. Wat terug moet staat in
  `handbediening.json`. "Terug naar je regeling" doet het meteen.
- **Op Apparaten** een knop "Met de hand": een laag met links de apparaten en
  rechts het blad (het doel met min en plus, warm of koelen, hoe lang, de dag
  als balk, en eerlijk via welke knop het gaat en wat de regeling ermee doet).
  Wat met de hand staat, staat in zonkleur op de kaart. Op de telefoon eerst
  de lijst, dan het blad van onderen.
- **Met je stem:** gaat een kamer niet via de klimaatbrug, zoals de zolder,
  dan met de hand: "zet de zolder op 21" zet de airco op verwarmen tot 22:00.
- **Versie 0.104.0.** Bij stap B verdwijnt de omweg: dan regelt de app zelf.

*Aangevuld in 0.261.1 (29 november 2026): het eind van het dagdeel.* De
bewoner zette een taak klaar: de badkamer om 05:15 verwarmen tot het eind van
het dagdeel. Er stond tot 22:00, en niet tot voorverwarmen begon. Het eind was
vóór 22:00 altijd 22:00, en de twee uur voor de nacht golden alleen na 22:00.

- **Het eind van het dagdeel** komt nu uit `overrideEndMs`, net als bij de
  regeling, met de dagdelen uit de app (`dagdeelTot` in `klimaatbrug.ts`). Dat
  geldt voor het blad, taken en de assistent.
- **'s Nachts blijft het hooguit twee uur**, ook na middernacht. Dat geldt ook
  voor een kachel op een stekker. Om 05:15 is het dus 06:00, en om 01:00 is
  het 03:00. Ricardo koos dit op 29 november opnieuw.
- **Tot het doel** houdt zijn eigen uiterste tijd (`doelTot`): 22:00, en
  daarna twee uur. Met het eind van het dagdeel stopt hij te vroeg.
- **Zet de klimaatbrug de modus op dag**, dan blijft het twee uur: zo lang
  loopt de timer van het oude systeem.

---

## 236. Klaar om te delen: AppArmor, één ondertekend image, experimenteel, en een verzorgde repository

*Onderwerp: uitrol en beheer · Status: geldig*

1 november 2026, ronde 4 uit het rapport "SunArc polijsten", punt 7. Een
officiële lijst om SunArc aan te melden bestaat niet; een add-on vindt zijn
gebruikers via zijn eigen repository, een knop "Toevoegen aan Home Assistant"
en het forum. Wel stelt Home Assistant eisen aan een add-on die je met een
gerust hart deelt. De bewoner koos: de techniek, een verzorgde GitHub en de
beelden; de README in het Engels met het Nederlands ernaast; AppArmor eerst
een dag in de leerstand; experimenteel tot stap B.

*Besluit:*

- **Een eigen AppArmor-profiel** (`addon/apparmor.txt`): het beveiligingscijfer
  gaat van 7 naar 8, het hoogste. Het opstartscript mag ruim, zoals in het
  voorbeeld van Home Assistant; de dienst (node) draait in een eigen profiel
  dat alleen schrijft in de mappen uit config.yaml (`/config`, `/share`,
  `/data`, `/homeassistant`) en `/tmp`. Een test houdt die lijst vast.
  **Eerst in de leerstand** (`complain`): niets wordt tegengehouden, alles
  buiten het profiel komt in het logboek van de host. Na een dag op de Pi
  wordt het profiel aangevuld en gaat `complain` eraf, in een eigen versie.
- **Bouwen met de stappen van Home Assistant** (`home-assistant/builder`
  2026.09.0): per soort een image op een eigen machine, **ondertekend met
  Cosign** zonder sleutel, met de identiteit van de workflow, en daarna één
  naam voor beide soorten (`ghcr.io/ricardo-switch/hems-climate`). config.yaml
  wijst nog naar de namen per soort: het nieuwe pakket op GitHub is eerst
  privé, en moet één keer openbaar gezet worden voordat de Pi het kan ophalen.
  De soorten staan alleen nog in config.yaml; de workflow leest ze daar.
- **Een vaste basis:** `ghcr.io/home-assistant/base:3.24` in plaats van
  "latest", voor beide soorten één naam. Een nieuwere basis is een eigen stap.
- **Stadium experimenteel** tot stap B: Home Assistant zet er een label bij.
- **De uitleg van de add-on** (DOCS) zegt welke rechten hij vraagt en
  waarom, ook het schrijven in de configuratie van Home Assistant.
- **Het logo** bleek al sinds 0.94.1 leesbaar op licht en donker; Home
  Assistant kent geen apart donker logo voor een add-on.
- **De repository:**
  - de README in het Engels, `README.nl.md` ernaast, met de knop van My Home
    Assistant, labels (versie, experimenteel, soorten, licentie) en een stuk
    over veiligheid;
  - een release per versie, vanzelf bij de tag, met de tekst uit de
    changelog (`release.yml`); niet als "Latest", want HACS leest die voor
    de integratie;
  - sjablonen voor een fout en een idee, en `SECURITY.md` (melden via GitHub,
    privé);
  - de bovenste map opgeruimd: het oude YAML-systeem en de reparaties eraan
    naar `docs/oude-regeling/`, het ophaalscript naar `tools/`. De werkmap
    `ha-fixes/` blijft alleen lokaal;
  - een plaatje voor gedeelde links (`design/app2/Deelplaatje.html`,
    1280 × 640). Uploaden kan alleen de eigenaar.
- **De beelden** van de echte app en een korte film komen uit het
  voorbeeldhuis dat hierna komt: dat heeft gegevens, zonder de namen van dit
  huis.
- **De naam van de repository blijft** `hems-climate`: Home Assistant maakt
  het kenmerk van de add-on uit het adres.
- **Versie 0.105.0.**

---

## 237. Het voorbeeldhuis: de app op een nagemaakt Home Assistant, met een dag om door te spelen

*Onderwerp: configuratie en onboarding · Status: geldig*

1 november 2026, na ronde 4. De bewoner vroeg om een voorbeeldhuis bij
Inrichten "dat al data en functies heeft om uit te proberen", om "te spelen
met de knoppen in een virtueel huis". Gekozen na de schetsen
`Wand-Voorbeeldhuis` en `Tel-Voorbeeldhuis`: de ingang op het welkom en bij
Inrichten, een huis met alles erin, een dag om door te spelen, en elke knop
werkt, maar alleen in het voorbeeld.

*Besluit:*

- **Een eigen proces met een nagemaakt Home Assistant** (`voorbeeld/`):
  - `huis.ts`: een verzonnen huis met warmtepomp, twee airco's, badkamer,
    negen lampen, twee screens, droger, thuisbatterij, auto met laadpaal,
    P1-meter, omvormer en deurbel, en de configuratie van SunArc erbij. De
    bewoners heten Sam en Noa. De klimaatapparaten dragen de namen van het
    eerste huis, zodat klimaat met de hand (besluit 235) er ook werkt.
  - `dag.ts`: wat het huis op elk moment van 15 juli of 13 januari doet:
    zon, koelen, de droger op zon, de auto die laadt, de batterij die 's avonds
    het huis voedt, de warmtepomp in de winter. Meterstanden voor een heel jaar
    voor Opbrengst.
  - `nep-ha.ts`: hetzelfde websocket-protocol als Home Assistant voor wat de
    dienst gebruikt. Wat er bediend wordt, verandert alleen in het geheugen.
  - `start.ts`: de gewone dienst (main.ts) op dat nagemaakte huis, op
    127.0.0.1, in een tijdelijke map, met de klok op het moment van de
    dagschuif. De meters en klimaat met de hand staan al aan, via de eigen
    vragen van de dienst. Zo werken alle pagina's en de regeling echt.
- **Alleen op verzoek, en los van je huis** (`web/voorbeeld.ts`): het proces
  start als iemand `voorbeeld/` opent, en stopt na een half uur zonder bezoek
  of bij Terug; alles is dan weg. Het krijgt het adres en de sleutel van je
  eigen Home Assistant niet mee, en de Supervisor ook niet. De dienst kijkt
  eerst de inlog en de herkomst na, en geeft het verzoek dan door; een
  opdracht moet JSON zijn en van de eigen pagina komen, net als elders.
- **In de app** (`voorbeeld.js`, alleen onder `voorbeeld/`): een violette rand
  om het scherm, en onderaan een balk met de dag (schuif, afspelen, zomer of
  winter), Probeer dit (zes dingen die zich afvinken) en Terug naar mijn huis.
  De klok van de pagina loopt met die van het voorbeeld mee.
- **De ingang:** op het welkom en op het welkom van Inrichten een violette
  regel "Eerst rondkijken in een voorbeeldhuis". Daar staat nu ook het logo
  voluit (het teken, SunArc en Autonomous Residential Climate). De zon van de
  assistent komt pas later in Inrichten, bij de stem.
- **Nog niet:** een Vandaag met de uren van vóór het openen (het voorbeeld
  begint zijn logboek als je het opent), en de schermafdrukken en de film voor
  de README uit het voorbeeld (de volgende stap).
- **Versie 0.106.0.**

---

## 238. Eén blad per apparaat: klimaat tot het doel, en SunArc start de droger

*Onderwerp: weergave · Status: geldig*

1 november 2026, ronde 5, punt 2 tot en met 4. "Met de hand bedienen als los
onderdeel is niet goed": de bewoner wilde de bediening die je via het huis
krijgt en die van met de hand (besluit 235) samen, vanaf de kaart bij
Apparaten, met "tot het doel"; witgoed ook aanklikbaar met een uiterste
eindtijd; en beide terug bij Te doen. Gekozen na de schetsen
`Wand-Apparaat-Blad` en `Tel-Apparaat-Blad`.

*Besluit:*

- **Eén blad per apparaat** (`hand.js`): een klimaatapparaat krijgt de
  draaiknop met min en plus, warm of koelen, **hoe lang** (1 uur, 2 uur, tot
  het eind van het dagdeel, of **tot het doel**), de dag als balk en hoe het
  gaat. Hetzelfde blad op Apparaten (een tik op de kaart; op de wand rechts
  naast de kaarten, op de telefoon van onderen) en in het blad van een kamer.
  De knop Met de hand en de lijst zijn weg. Zonder met de hand (de brug staat
  uit bij Functies, of op de NAS) blijft het blad van meekijken.
- **Tot het doel, voor alle klimaatapparaten** (`hand.ts`): terug naar de
  regeling zodra het apparaat zijn doel haalt (zijn eigen temperatuur), en
  uiterlijk aan het eind van het dagdeel.
- **Witgoed aanklikbaar**: wacht het op zon, dan kies je in het blad hoe laat
  het uiterlijk klaar moet zijn (elk half uur dat nog te halen is, met hoe laat
  het dan uiterlijk begint), en **Nu starten**.
- **SunArc start de droger zelf** (`web/witgoed.ts`, gekozen door de
  bewoner): zodra de regeling zegt dat hij zou starten (zon over, of op tijd
  voor de eindtijd), drukt SunArc op de startknop. De eerste keer dat de
  regeling zelf iets aanzet, dus een **tiende smalle deur** (`isStartCall`):
  alleen `button.press` op de startknop van hetzelfde apparaat als de melder
  voor op afstand starten, alleen als die aan staat en het programma niet
  loopt, en nooit twee keer binnen twee uur (een tweede druk op start/pauze
  zet hem stil). Alleen in de add-on. De oude automatisering "Droger starten
  bij zonne-energie of uiterlijk 15:00" drukt op dezelfde knop: die zet de
  bewoner uit.
- **Te doen**: bovenaan korte regels voor wat nu met de hand of op zon loopt
  (met Terug of Aanpassen), en bij Vast en gepland een blok **Nu**.
- **Gevonden en hersteld:** sinds 0.104.0 liet de dienst een opdracht van met
  de hand niet door (`api/hand` stond niet bij de deuren die mogen schrijven,
  dus elke opdracht kreeg 405). De paginatest bootste de dienst na en zag het
  niet; een test in de dienst bewijst het nu.
- **Het voorbeeldhuis** krijgt de startknop erbij, en begint op de tijd van
  de dagschuif.
- **Versie 0.107.0.**

---

## 239. Wat de app zegt, klopt met wat er in huis gebeurt

*Onderwerp: weergave · Status: geldig*

1 november 2026, ronde 5. De bewoner zag om 20:10 "De woonkamer is fris" bij
20,2° en doel 20°, en bij Vandaag "Nest thermostaat verwarmde met de zon mee"
na zonsondergang, terwijl de Nest op de cv-ketel op gas werkt. "Dit soort
dingen mogen niet voorkomen": alles wat de app zegt, moet kloppen met de
werkelijkheid, en zodra een apparaat verwarmt of koelt, moet dat er staan.
Uitgezocht in het beslislogboek van de Pi.

*Wat er gebeurde:*

- Shira kwam om 19:33 thuis, Ricardo om 19:34. Met tien minuten rust bij
  thuiskomen telde eerst niemand (het comfort van de hoofdgebruiker, 20°), om
  19:43 alleen Shira (18°) en om 19:44 allebei (weer 20°). De Nest ging
  daardoor drie keer aan en uit.
- De tijdlijn noemde elke reeks van aan en uit "met de zon mee", ook zonder zon.
- SunArc verwarmt tot iets boven het doel (de marge tegen aan en uit). De
  Nest stond stil, dus de kop zei "zou verwarmen", in woorden "is fris".
- "Ging verwarmen" bij Vandaag was het besluit van SunArc, ook als het echte
  apparaat niets deed (de airco woonkamer om 19:38).

*Besluit:*

- **Thuiskomen telt meteen** (`context.ts`); weggaan houdt tien minuten rust.
  De stand "dag" ging bij thuiskomen al meteen aan.
- **Wat het apparaat zegt, gaat voor** (`hvac_action`). Verwarmt of koelt een
  apparaat van een kamer echt, dan zegt de kamer "Verwarmt" (oranje in het
  huis), ook als SunArc het anders zou doen; de assistent zegt het erbij. Een
  Nest in de stand verwarmen die stilstaat, gloeit niet in de tekening.
- **Boven het doel is op temperatuur**: zou SunArc nog even doorgaan, maar
  gebeurt er niets en is het doel gehaald, dan "Op temperatuur", niet "fris".
- **Vandaag**: "ging verwarmen" alleen als het apparaat het rond dat moment
  echt deed, anders "zou gaan verwarmen"; "met de zon mee" alleen als de
  strategie van de zon de reden was, anders "met tussenpozen". Het logboek
  schrijft daarvoor sinds deze versie op wat elk apparaat zegt dat het doet
  (`doet`), en de lijnen van wat er echt draaide lezen dat.
- **Altijd verwarm, verwarmt of verwarmen**, nooit het kale werkwoord, ook niet
  in de uitleg, op GitHub, in de schetsen of in de code. Een test houdt het
  tegen (`teksten.test.ts`).
- Verder in deze ronde: het voorbeeldhuis heeft prijzen, panelen, een
  aansluiting en een plek (dag en nacht kloppen), blijft staan als je de dag
  afspeelt, en de lijn van nu loopt mee; op de telefoon ligt het blad over de
  balk. De uitleg in Home Assistant is herschreven voor wie begint, met een
  korte Engelse versie. De assistent verstaat "zet melk op de
  boodschappenlijst".
- **Versie 0.108.0.**

---

## 240. Nieuw in Vast en gepland: zeg het, of kies het zelf in vier stappen

*Onderwerp: weergave · Status: geldig*

1 november 2026, ronde 5, punt 6. "De knop Nieuw bij Te doen brengt je nu naar
de assistent. Maak hiervoor een soort wizard, met keuze om het de assistent te
vragen of handmatig, apparaatkeuze en tijd en/of herhaling." Gekozen na de
schetsen `Wand-Gepland-Nieuw` en `Tel-Gepland-Nieuw`.

*Besluit:*

- **Eén blad over Vast en gepland** (`plannen.js`). Eerst twee wegen: **Zeg
  het** (typen, of inspreken op een scherm dat luistert) of **Kies het zelf**.
  Kies je zelf, dan vier stappen: **wat** (licht, scène, screens, klimaat,
  witgoed; dan het apparaat en hoe), **wanneer** (een tijd, of zonsopkomst of
  zonsondergang met minuten erbij), **hoe vaak** (een keer, elke dag,
  werkdagen, weekend of gekozen dagen, en overslaan als niemand thuis is) en
  **klaar**. Op de wand staan de stappen links met wat je koos, en groeit
  rechts de zin mee ("Elke dag, 10 min voor zonsondergang, alle screens
  dicht") met het moment op de boog van vandaag. Op de telefoon één stap per
  scherm, van onderen, de zin bovenaan en Verder onderaan; de boog bij Klaar.
- **Klaar laat de komende dagen zien**, zoals de dienst ze uitrekent
  (`api/te-doen` actie `voorproef`): bij de zon schuift het moment elke dag.
- **Zeg het blijft in het blad**: de assistent leest de zin als voorstel
  (`api/vraag` met `voorstel=1`) en bewaart niets; je ziet de zin, de boog en
  de komende dagen, en bewaart zelf.
- **Bewaren** gaat naar `api/te-doen` met actie `plan`: een naam, één tot zes
  stappen, wanneer en hoe vaak. De dienst kijkt elke stap na (`leesStap`) en
  rekent het eerste moment uit.
- **Klimaat met de hand en witgoed op een tijd**: een geplande opdracht mag
  sinds nu ook door de deuren van besluit 235 (klimaat met de hand, met hoe
  lang: een of twee uur, het dagdeel, of tot het doel) en 238 (witgoed
  starten). Er komt geen deur bij; de dienst kijkt op het moment zelf of het
  bij Functies aan staat (`gepland-uit.ts`). Via de assistent blijft het licht,
  scènes en schermen; voor klimaat en witgoed wijst hij naar Nieuw.
- **Versie 0.109.0.**

---

## 241. De integratie heet sunarc, en gaat naar de standaardlijst van HACS

*Onderwerp: uitrol en beheer · Status: geldig*

1 november 2026. De bewoner wil zo hoog mogelijk komen in de cijfers van
Home Assistant (analytics.home-assistant.io). Uitgezocht in de code van die
site en in de Brands-repository:

- Een add-on telt altijd mee, bij iedereen met basis-analytics aan.
- Een eigen integratie telt alleen als haar naam in Brands staat of in de
  standaardlijst van HACS. Brands neemt sinds Home Assistant 2026.3 geen eigen
  integraties meer aan; die brengen hun pictogrammen zelf mee.
- De naam `smart_climate` stond al in Brands, van een ander project. Wat
  SunArc daar zou tellen, liep door elkaar met dat project.

*Besluit:*

- **De integratie heet `sunarc`** (versie 2.0.0). De technische namen van de
  dienst blijven (besluit 222); alleen het domein van de integratie gaat om,
  omdat dat de naam is waaronder Home Assistant telt.
- **Een overstap zonder werk:** de add-on zet bij het starten zijn eigen oude
  map `smart_climate` over naar `sunarc`. Een oude map via HACS of met de hand
  blijft staan; de app zegt dan dat je hem in HACS bijwerkt. De knop "Zet de
  koppeling over" herstart Home Assistant, voegt SunArc toe onder de nieuwe
  naam, en haalt als vierde stap de oude koppeling weg: alleen de config
  entries van `smart_climate`, alleen na die tik (dezelfde deur als besluit
  202). De integratie ruimt haar oude zinnenbestand zelf op.
- **Naar de standaardlijst van HACS:** de controles die HACS eist draaien
  mee (`hacs/action` en `hassfest`). Na het samenvoegen een release van de
  integratie (2.0.0, als Latest), en dan het verzoek bij HACS. Dat verzoek is
  openbaar en gaat alleen met het akkoord van de bewoner.
- **Versie 0.110.0.**

*Aanvulling, 2 november 2026:* HACS kijkt níet naar welke release "Latest"
is, maar neemt de nieuwste release die geen voorversie is. Op 1 november
installeerde HACS zo de app-release v0.107.0 als integratie, met de oude
naam erin. Daarom:

- **De releases van de app zijn voorversies** (prerelease), ook de bestaande.
  HACS ziet dan alleen de releases van de integratie (2.0.0).
- **Een oude map van SunArc is een rest.** HACS kent de integratie sinds
  2.0.0 als `sunarc` en ruimt bij verwijderen die map op, niet de oude
  `smart_climate`. Een oude map waarvan het manifest SunArc als eigenaar
  noemt, haalt de add-on weg na de tik op de knop, en zet `sunarc` neer. Een
  map `smart_climate` van het andere project blijft staan. Met de add-on is
  HACS voor de integratie niet nodig.
- **Het adres en de sleutel zijn ingeklapt** onder "Geen add-on?": met de
  add-on heb je ze niet nodig.
- **Versie 0.110.1.**

---

## 242. Uit de leerstand, één image, en Vandaag van vóór het openen

*Onderwerp: uitrol en beheer · Status: geldig*

2 november 2026. Vier kleine punten die na besluit 236 en 237 openstonden.

- **AppArmor houdt echt tegen.** Het profiel stond sinds 0.105.0 in de
  leerstand. Het logboek van de Pi (anderhalve dag, zestien starts) liet één
  stap buiten het profiel zien: node leest zijn taalgegevens uit
  `/usr/share/icu`. Die staat er nu bij, en `complain` is eraf, voor het
  opstartscript en voor node. Node start alleen zichzelf (het voorbeeldhuis),
  en dat mocht al. Een test houdt de leerstand eruit.
- **Eén image voor beide soorten.** Het pakket
  `ghcr.io/ricardo-switch/hems-climate` is openbaar en heeft sinds 0.105.0 een
  manifest voor aarch64 en amd64. `config.yaml` wijst er nu naar in plaats van
  naar `{arch}-hems-climate`; Docker kiest zelf wat bij de machine past. De
  losse namen blijven bestaan.
- **Vandaag in het voorbeeldhuis begint om middernacht.** Het voorbeeld begon
  zijn logboek als je het opende, dus Vandaag was tot dat uur leeg. Nu rekent
  de gewone regeling de uren ervoor na (`voorbeeld/voorloop.ts`): een eigen
  ShadowRunner met de klok van het voorbeeld, om de drie minuten op de standen
  van dat moment, zonder verbinding en zonder iets te sturen. Alleen het
  beslislogboek gaat mee; de eigen stand van de dienst begint leeg, zoals
  altijd. Na een sprong vooruit met de dagschuif rekent hij het stuk ertussen
  na.
- **Het vak Samen op Hoe ver je huis is** heette `samen`, net als de rij
  bolletjes uit `basis.css`. Die maakte van elk getal een pil met een stip,
  en een getal van twee cijfers viel weg (de 11 bij Werkt helemaal). Het vak
  heet nu `tellers`.
- **Versie 0.111.0**, samen met besluit 243.

---

## 243. Weer in het voorbeeldhuis

*Onderwerp: configuratie en onboarding · Status: geldig*

2 november 2026. De bewoner wil dat het weer in het voorbeeldhuis wisselt
als je de tijd laat lopen, met regen en sneeuw. Zijn keuzes: vanzelf én zelf
kiezen, en alles doet mee (de panelen en de regeling, de tekening, de
buitentemperatuur en de verwachting, de screens).

*Besluit:*

- **Vanzelf een verloop per dag** (`weerOp` in `voorbeeld/dag.ts`): in de
  zomer zon, bewolkt vanaf twee uur en een bui van drie tot half vijf; in de
  winter sneeuw tot elf uur, dan bewolkt, opklaring tot vier uur, en weer
  bewolkt. In de balk een knop met het weer van nu, die een keuze opent:
  Vanzelf, Zon, Bewolkt, Regen of Sneeuw. De keuze reist mee met de klok
  (`{ minuut, seizoen, weer }`); de dienst neemt alleen die vijf aan. Op de
  tijdbaan een dunne strook: wolken grijs, regen blauw, sneeuw wit.
- **Het huis doet mee:** de panelen halen bij wolken een derde, bij regen een
  achtste en onder sneeuw bijna niets. Koelen en laden op zon alleen bij echte
  zon; de droger wacht als het om half twaalf regent. Een bui koelt de zomer
  vijf graden af, sneeuw zakt onder nul. Bij een bui gaan de screens omhoog,
  zoals met een regensensor, en bij regen of sneeuw gaan overdag de lampen
  eerder aan.
- **Home Assistant zegt het:** `weather.thuis` staat op sunny, cloudy, rainy
  of snowy, met bewolking en neerslag; de tekening van het huis kent regen en
  sneeuw al. De verwachting voor de komende dagen heeft een regendag in de
  zomer, sneeuw en een dooidag in de winter, en wordt opnieuw gestuurd als het
  seizoen of de keuze verandert.
- **Ook voor een echt huis:** het weerbericht bleef tien minuten bewaard.
  Verandert het weer van nu (een bui), dan rekent de dienst meteen opnieuw.
  Een klok die terugspringt (van juli naar januari in het voorbeeld) rekent
  het weerbericht en Vandaag ook opnieuw; eerst bleef dan de zomerdag staan.
- **Versie 0.111.0.**

---

## 244. Een taak als één zin, en + Nieuw op Te doen

*Onderwerp: weergave · Status: geldig*

2 november 2026. De bewoner: "Vast en gepland is nog wat lastig te vinden. Een
taak aanmaken voelt nog erg rommelig: lange lijsten ongesorteerd, geen
mogelijkheid om meerdere apparaten in één taak, en 'hoe vaak, wanneer, wat'
ziet er niet mooi uit en klinkt niet." Schets `design/app2/Wand-Nieuw-Taak.html`;
zijn vier keuzes waren steeds de aanbevolen.

*Besluit:*

- **Op Te doen één knop + Nieuw.** Die vraagt: een herinnering (iets voor
  jou) of een taak (iets dat het huis doet), en eronder zeg het, waarna SunArc
  zelf kiest. Vast en gepland is een eigen kolom geworden, met je dag als
  kleine boog en de taken die komen, elk met een schakelaar; eerst was het één
  regel onder de herinneringen.
- **De taak is één zin** (`plannen.js`, `taak.css`): "Elke werkdag om 07:00
  gaan de keukenlamp en de lamp hal aan, en gaat het screen open." Elk stuk is
  aan te tikken; eronder opent de keuze voor dat stuk. Wat nog niet gekozen
  is, staat grijs als vraag ("Op een moment doet het huis iets"), zodat de zin
  altijd leest. Wanneer en hoe vaak staan samen op één plek. Een voorstel van
  de assistent komt na een dubbele punt. Rechts je dag met het nieuwe moment
  en de komende keren; op de telefoon alles onder elkaar.
- **Apparaten per kamer, meerdere tegelijk:** per verdieping, zoals het huis
  is ingedeeld; "Hele kamer" kiest de lampen en screens van een kamer.
  Klimaat met de hand vindt zijn kamer op naam; wat geen kamer heeft, staat
  onder Overig.
- **Samen per soort:** de lampen samen aan of uit, de screens samen dicht,
  half of open, het klimaat samen naar één doel (binnen wat elk apparaat kan).
  Los aanpassen per lamp of screen kan als uitzondering. Kiest de taak alle
  lampen van een kamer en doen ze hetzelfde, dan wordt dat één stap voor de
  kamer.
- **Tot twaalf stappen per taak** in de dienst (was zes).
- **De boog en de namen van hoe vaak en de zon** staan nu in `plannen.js`;
  Vast en gepland en Te doen gebruiken ze daarvandaan.
- **In de tekening van het huis** staat het dak op een muurtje (knieschot)
  als de zolder kamers heeft, zodat de zolder hoger is (Ricardo, zelfde dag).
- **Versie 0.112.0.**

---

## 245. Te doen in drie kolommen, witgoed altijd aan te tikken

*Onderwerp: weergave · Status: geldig*

2 november 2026. De bewoner, na 0.112.0: vier kolommen zijn op de wand te
breed, en bovenaan is het druk. Witgoed was alleen aan te tikken als het al
klaarstond, dus wist je niet dat er iets mee kon. En Over deze app hoort ook
bij Bewoners en toegang. Zijn keuzes waren de aanbevolen.

*Besluit:*

- **Te doen in drie kolommen:** herinneringen met daaronder Boodschappen en
  To-do als twee tabbladen (één lijst tegelijk), Vast en gepland, en de agenda.
- **Rustig bovenaan:** alleen Te doen, de datum en + Nieuw. De tip over zeggen
  staat al onder + Nieuw. De agenda's met hun kleur zijn ingeklapt tot één
  regel ("3 agenda's ›") bovenaan de agendakolom; open staat er Agenda's
  kiezen bij. De kleur blijft als stip bij elke afspraak.
- **Witgoed altijd aan te tikken:** elk apparaat dat op de bewoner kan wachten
  (droger, wasmachine, vaatwasser). Staat hij klaar, dan het blad van besluit
  238; anders zegt de kaart "Hoe zet ik hem klaar? ›" en toont het blad de drie
  stappen, met Nu starten als dat kan. De kaart zei "Dan kies ik het moment";
  dat is nu "Dan kiest SunArc het moment" (geen ik-vorm).
- **Over deze app** staat als deel bij Bewoners en toegang, ook voor een gast.
- **Opgelost:** het blad van een apparaat op de telefoon had de klasse `tel`,
  en die is in kit.css het telefoonframe van de schetsen, 390 breed. Op een
  bredere telefoon bleef rechts een strook open. Het heet nu `op-tel`; de
  paginatest meet het op 430 breed.
- **Versie 0.113.0.**

## 246. Klaarzetten per niveau

*Onderwerp: configuratie en onboarding · Status: geldig*

2 november 2026. De bewoner: bij alle instellingen uitzoeken wat er nodig is,
en zien of het al gedaan is, zodat elke functie voor iedereen bereikbaar wordt.
De schets (Wand-Klaarzetten, Tel-Klaarzetten) keurde hij goed, met Klaarzetten
als laatste deel van Inrichten in plaats van een negende tegel.

Hij keurde ook goed dat SunArc Whisper, Piper en openWakeWord na een tik zelf
installeert en instelt via de Supervisor, als dat kan zonder dat het
beveiligingscijfer omlaag gaat. Dat moest eerst getoetst worden op de Pi. De
toets kon niet: Claude Code liet hem niet draaien, en in de Terminal-add-on
mag een add-on niet via de Supervisor bij Home Assistant. Hij koos: bouwen
zonder de toets.

*Besluit:*

- **Een pagina Klaarzetten** (`klaarzetten.html`), te openen vanuit Inrichten
  › Klaar en vanaf de tegel Inrichten. Drie niveaus: **voor iedereen** (het
  huis, klimaat, zon en energie, licht en schermen, witgoed op zon, het weer,
  de assistent in huis, de wand), **gevorderd** (een taalmodel, de assistent
  via de cloud met drie routes: Home Assistant Cloud, Google Cloud, OpenAI) en
  **expert** (de losse app via Tailscale, alleen in de add-on). Links de
  functies met een ring, rechts de stappen; op de telefoon in een blad.
- **Een stap vinkt zichzelf af** aan wat SunArc ziet (de punten van besluit
  179, de add-ons van besluit 203, de spraakassistenten, de eigen poort).
  Standen: klaar, open, kan erbij (niet nodig), en niet te zien. Alleen klaar
  en open tellen mee; een functie waar niets meetelt, heet "Kan erbij".
- **SunArc installeert niets zelf.** Een stap opent de juiste pagina in Home
  Assistant of in de app. Alleen de spraakassistent maken gaat met een tik,
  langs de deur van besluit 203. De schrijfgrens blijft zoals hij was.
- **Lezen bij de Supervisor:** hoe Whisper staat (het model) en of Tailscale
  draait, via `supervisor/api` GET `/addons/<slug>/info` over een eigen korte
  websocket, hooguit eens per vijf minuten. Lukt dat niet, dan zegt de stap
  wat je zelf kiest en telt hij niet mee. Zo laat de eerste versie in de add-on
  zien of de Supervisor dit toestaat.
- **De wand meldt zelf hoe Fully Kiosk staat** (`POST /api/wand`, voor wie
  ingelogd is): of de pagina in Fully draait, of de JavaScript-interface aan
  staat, en of de camera meekijkt. Alleen in het geheugen, hooguit eens per tien
  minuten, en niets naar Home Assistant.
- **Bij Functies** staat bij Praten, Stem en luisteren en Scherm uit hoeveel
  stappen er nog open zijn: op de wand rechts in de lijst (die is vol en scrolt
  nooit), op de telefoon de stappen zelf, met "Alles bij Klaarzetten".
  De tegel Inrichten noemt tot drie open stappen voor iedereen en "Nog n
  stappen"; wie Inrichten al doorliep, komt dan op Klaarzetten.
- In het Engels is het wekwoord "Hey house".
- **Versie 0.114.0.**

*Na 0.114.0 (de bewoner, dezelfde dag):*

- **Whisper was niet te lezen** in de add-on. Waarom, schrijft de add-on nu één
  keer per reden in zijn logboek.
- **Een apparaat zonder ruimte in Home Assistant is geen tekort** (ook bij Wat
  je huis kan, besluit 179): de app heeft een eigen indeling, en daar kies je
  de kamer. Etages en ruimtes is klaar als er etages en ruimtes zijn; de rest
  staat er als opmerking bij.
- **Terug uit Klaarzetten** gaat naar Instellingen, of naar Inrichten als je
  daarvandaan kwam. Eerst ging het altijd naar Inrichten, en daar kwam je op
  de wand bijna niet meer uit: Inrichten heeft op de wand nu ook een ×.
- **Opgelost:** op de telefoon ontbrak de boog bij Vast en gepland op Te doen.
  Te doen tekent hem op de wand en op de telefoon, met dezelfde naam voor het
  kleurverloop; de telefoon pakte dat uit het verborgen wanddeel. Elke boog
  heeft nu een eigen naam.
- **Opgelost:** met grote letters op de telefoon schoof het tandwiel op Thuis
  naar een tweede regel. De bewoner wil geen tweede regel: alles past op één.
  De knoppen houden hun maat; past het niet, dan wordt de klok kleiner (tot
  drie vijfde) en valt daarna het logootje naast de klok weg.
- **Versie 0.114.1.**

*Na 0.114.1:* het logboek zei "core_whisper niet te lezen bij de Supervisor
(unauthorized)". Via de Supervisor-proxy is de add-on voor Home Assistant geen
beheerder, dus `supervisor/api` mag niet: niet lezen, en dus ook niet
installeren. De bewoner koos **alleen lezen**:

- De add-on vraagt `hassio_api: true` met de **standaardrol**. Die rol mag de
  informatie van add-ons lezen (`/addons/<slug>/info`), en verder niets. Het
  beveiligingscijfer telt alleen de rollen manager en admin, dus het blijft 8.
  Een test faalt als er ooit een `hassio_role` bij komt.
- De dienst leest Whisper en Tailscale nu rechtstreeks bij de Supervisor.
- Installeren na een tik blijft af: dat vraagt de rol manager.
- **Versie 0.114.2.**

*Na 0.114.2:* op de telefoon zei Klaarzetten dat de wand nog niet was
ingesteld, terwijl hij dat wel was. De melding van de wand stond alleen in het
geheugen, en na de update telde "nog niet gemeld" als "niet ingesteld". De
bewoner: alleen melden als er een wand wordt gebruikt en er iets in te stellen
is.

- **Open is bij de wand alleen wat de wand zelf zegt dat mist:** de koppeling
  met de pagina (JavaScript Interface), of de camera als die de wand moet
  wekken en niet meekijkt. Nog niet gemeld, geen wekker, of het scherm aan
  laten is een keuze en telt niet als open.
- **De melding blijft bewaard** naast het logboek (`wand-melding.json`), ook
  na een herstart of update.
- **Versie 0.114.3.**

*Daarna, nog dezelfde dag:*

- **Een persoon zonder account is geen tekort** (ook bij Wat je huis kan,
  besluit 179): een kind of iemand die niet inlogt, heeft er geen nodig. "Een
  persoon per bewoner" is klaar zodra iemand een account heeft.
- **Elk beeld een eigen naam voor zijn kleurverloop.** Het tankje van de boiler
  op Thuis had op wand en telefoon dezelfde naam, net als de boog op Te doen
  (0.114.1). Een paginatest kijkt nu op tien pagina's dat geen kleurverloop,
  masker of patroon twee keer dezelfde naam heeft.
- **"Hé huis" als het scherm 's nachts uit is: niet.** Fully zet het scherm
  echt uit, en Android legt de pagina en de microfoon dan stil. Een zwart
  scherm op de laagste helderheid zou blijven luisteren, maar geeft een zwakke
  gloed en kost stroom. De bewoner koos: echt uit, en 's nachts niet luisteren.
- **Versie 0.114.4.**

## 247. Eén iconenset, duotoon

*Onderwerp: weergave · Status: geldig*

2 november 2026. De bewoner: de iconenset compleet opnieuw, premium en passend
bij de app, en pas daarna de beelden voor GitHub (anders verouderen die
meteen). Er waren 22 losse lijstjes met 235 iconen, zo'n 150 onderwerpen in
184 verschillende tekeningen, en nog 69 losse plaatjes in de code. Hetzelfde
onderwerp stond vaak een paar keer net anders getekend.

De schets Wand-Iconen toonde 24 nieuwe tekeningen in drie afwerkingen: lijn,
duotoon en tegel. Zijn keuzes waren de aanbevolen.

*Besluit:*

- **Duotoon:** een fijne lijn van 1,6 met een zacht vlak in de kleur van het
  onderwerp (zon, ijs, mint, violet, gloed, grijs). Raster van 24, 2 rand vrij,
  ronde uiteinden en hoeken, hoekstraal 2,5 tot 3.
- **Eén set** in `frontend/kit/iconen.js`: per icoon de lijn, het vlak en de
  kleur, met aliassen voor de oude namen. `iconen.svg(naam)` geeft het hele
  icoon; `iconen.binnen(naam)` alleen de binnenkant, voor een omhulsel dat een
  pagina al had. Elke pagina en elke schets laadt de set; de lijstjes van de
  pagina's wijzen er nu naar, met per pagina wat een naam betekent ("scherm" is
  de zonwering bij Gepland, en de wand bij Functies). De schets Wand-Iconenset
  toont de hele set uit dat bestand.
- **In het menu alleen de lijn;** waar je bent, krijgt het vlak voluit in zijn
  kleur.
- **Wat blijft:** het weer (gekleurde tekeningen), het infoteken bij
  Klaarzetten, en kleine knoppen als pijl, zoeken, afspelen en potlood.
- **Versie 0.115.0.**

*Daarna, de beelden op GitHub:* uit de echte app in het voorbeeldhuis, niet
meer uit de schetsen: Engels in README.md, Nederlands in README.nl.md
(`design/app2/screens/github/`). Het voorbeeldhuis kent daarvoor een Engelse
stand (`HEMS_VOORBEELD_TAAL=en`, alleen de namen), en
`design/app2/github-beelden.cjs` maakt de beelden opnieuw, met de klok van de
browser op die van het voorbeeld (15 juli, 12:45). De korte film volgt nog.

*Opgelost in 0.115.1:* bij Inrichten stonden meerdere iconen op één regel, en
het omzetten nam per regel alleen het eerste mee. Zeventien iconen vielen weg
en Inrichten tekende daar een huisje. Ze staan er weer, één per regel.

---

## 248. De netmeter en de omvormers kies je in de app

*Onderwerp: configuratie en onboarding · Status: geldig*

4 november 2026. De eerste betatesters (Facebookgroep Home Assistant Dutch)
liepen vast op de meting van nu. Nagelopen in de code:

- De netmeter werd alleen bij de eerste ontdekking gekozen, en alleen als de
  naam p1, grid, net of slimme meter zei en de sensor `device_class: power`
  had. DSMR (`electricity_meter_power_consumption`), een Homey-dongle en een
  template zonder device_class vielen weg, en daarna was hij nergens te kiezen.
- DSMR geeft afname en teruglevering als twee sensoren, allebei positief.
- Een meter of omvormer in kW werd als watt gelezen: 0,45 kW werd 0,45 W.
- Twee omvormers (2× SolarEdge) konden niet samen de opbrengst van nu zijn;
  Opbrengst telde ze wel op.

De fasebewaking zelf was goed: die leest de stroom per fase (A), en anders het
netvermogen. De kWh-meters van "Meters overnemen" doen daar niet aan mee; dat
dacht het rapport van de testers ten onrechte.

*Besluit:*

- **Twee nieuwe velden in de configuratie:** `power.gridExport` (teruglevering
  als aparte sensor; het netvermogen is dan afname min teruglevering, en
  onbekend als er een mist) en `solarExtra` (meer omvormers naast
  `solarProduction`; de som, en een omvormer die niets geeft telt niet mee).
- **kW wordt W**, voor het net en de omvormers, zoals al bij de buffers.
- **Kiezen in de app:** bij Energie › Meters "Vermogen van nu" (van het net, en
  naar het net als dat apart is), bij Energie › Panelen de omvormers, en in
  Inrichten een stap "Meter van nu" na de zekering (`vermogens.js`, voor
  allebei). De lijst is elke sensor in W of kW, met wat hij nu zegt; wat op het
  net, teruglevering of de panelen lijkt, staat voorop. De keuze staat in
  `aansluiting.json` (`netmeter`, `omvormers`) en gaat voor de configuratie,
  net als de zekering (besluit 117). Hij gaat in na de volgende start.
- **Wat de pagina niet meestuurt, blijft staan:** een pagina die alleen de
  zekering bewaart, wist de netmeter niet.
- **De ontdekking kijkt ruimer:** ook sensoren in W of kW zonder device_class,
  ook DSMR, HomeWizard en Homey, zonder meting per fase of teruglevering als
  netmeter; bij DSMR komt de teruglevering er als paar bij. Omvormers mogen in
  kW.
- **Vandaag en de ligging** tellen de omvormers op, en het net als afname min
  teruglevering.
- **Inrichten, zekering "Weet ik niet":** geen uitgeschakelde lijst meer, maar
  een zin waar het staat en dat het later kan.
- **Versie 0.116.0.**

---

## 249. Zoeken naar updates en opnieuw starten vanuit de app

*Onderwerp: uitrol en beheer · Status: geldig*

4 november 2026. De bewoner: bijwerken kan de app al (21 oktober), maar een
nieuwe versie verscheen pas als hij in Home Assistant bij Instellingen ›
Updates zelf ging zoeken. En een keuze bij Energie gaat pas in na een nieuwe
start ([248]), terwijl opnieuw starten alleen op de add-on-pagina kon.

Nagelopen: zelf de Supervisor vragen (`/store/reload`, `/refresh_updates`)
vraagt de rol manager, en dat verlaagt het beveiligingscijfer (besluit 246).
Maar een verversing van een update-entiteit die niet uit de eigen planning
komt, laat Home Assistant de add-on-winkel opnieuw lezen
(`HassioAddOnDataUpdateCoordinator`); dat gaat met de rechten van Home
Assistant zelf.

*Besluit:*

- **Een smalle schrijfdeur erbij:** `homeassistant.update_entity` op precies
  de eigen update-entiteit, zonder velden, naast `update.install` op dezelfde
  entiteit. Een andere entiteit, een veld of een andere dienst van
  `homeassistant` blijft werpen; een test bewijst het.
- **Zoeken:** vanzelf elke drie uur, en met de knop "Zoek naar updates" bij
  Instellingen › Bewoners en toegang › Versie, voor de beheerder. Daarna
  hetzelfde venster als bij de melding: Bijwerken, of "Je hebt de nieuwste
  versie". Alleen in de add-on.
- **Opnieuw starten:** de knop "Herstart SunArc" bij Versie, en bij "Wanneer
  het ingaat" op Energie, Regeling en in Inrichten. De dienst stopt zoals bij
  terugzetten (besluit 151), pas als het antwoord weg is; `run.sh` of Docker
  start hem weer. De app toont even geduld en laadt vanzelf als hij terug is.
  Voor de beheerder; ook op de server.
- **Versie 0.117.0.**

*Ook in 0.117.0, de etages (een tester zag er bij Inrichten maar twee):* het
voorstel uit Home Assistant maakte van elk niveau vanaf 2 de tweede
verdieping, en zette een etage zonder niveau op de begane grond. Nu krijgt elk
niveau een eigen etage (3 is `e3`, hoger `e4` en verder met een eigen
volgorde), en een etage zonder niveau een eigen id met zijn naam: bovenaan als
hij op een zolder lijkt, onderaan bij een kelder, anders boven de begane
grond. Namen alleen voor etages met kamers, anders is de indeling ongeldig
zodra er een volgorde komt. Bij Inrichten › Kamers staat "+ Etage": de vaste
etages die er nog niet zijn, of een eigen naam bovenaan; een etage zonder
kamers staat er dan met "nog geen kamers".

*Ook in 0.117.0, de integratie 2.0.1 (HACS nam haar 4 november op in de
standaardlijst; frenck gaf twee tips):* de README zegt welk bestand ze schrijft
(`custom_sentences/<taal>/sunarc.yaml`), dat ze het elke 30 minuten bijwerkt
en bij verwijderen weghaalt. Het opruimen van `smart_climate.yaml` is weg (een
algemene naam, misschien van een ander), en bij verwijderen gaat alleen een
`sunarc.yaml` met onze kopregel weg. De oude naam ging er meteen uit: de
intentie heet `SunArcVraag` (de klassen `SunArcApi`, `SunArcFout`,
`SunArcFlow`). De integratie stuurt haar versie mee naar `/api/assist`; alleen
vanaf 2.0.1 krijgt ze de zinnen onder de nieuwe naam, een oudere houdt
`SmartClimateVraag`, en 2.0.1 luistert naar allebei. Zo werkt Assist ook als de
add-on en de integratie niet tegelijk bijgewerkt zijn. Na het samenvoegen een
GitHub-release 2.0.1 voor HACS.

---

## 250. Meld een probleem, apparaatgegevens en warmtepompen

*Onderwerp: kwaliteitsbewaking · Status: geldig*

4 november 2026, stap 4 van de testerronde. Betatesters meldden via Facebook,
de bewoner zette het met Gemini in tickets, en het nalopen kostte veel: wat
precies, welke versie, welk apparaat. Twee testers hadden een warmtepomp die
niet goed werd begrepen (Luxtronik, Clivet/Midea).

*Besluit:*

- **Meld een probleem** staat in het menu (boven de bel), onderaan het blad
  Meldingen, bij Versie, bij Over deze app en op elk klimaatapparaat ("Klopt
  iets niet? Meld het"). Een klein blad (`melden.js`, pas geladen bij de eerste
  tik): wat voor melding, wat er gebeurde, en bij een apparaat zijn gegevens.
  "Verder op GitHub" opent het formulier `melding.yml` vooraf ingevuld, met de
  versie, de pagina en het scherm. Een GitHub-account is nodig; zijn de
  gegevens te lang voor de link, dan gaan ze via het klembord.
- **Een meldcode** (zoals SA-7F3K) per melding, alleen bewaard op het toestel
  (`sc-meldingen`) en in het issue. Bij een versie staat in `NIEUW` per code de
  uitkomst: opgelost, instelling (met een plek in de app), later, dubbel,
  afgewezen of geen reactie. Na een update zegt het venster "Wat is er nieuw"
  het tegen wie meldde, één keer. Er gaat niets het huis uit. Meer informatie
  vragen gebeurt op GitHub zelf.
- **Apparaatgegevens** (`api/apparaat-gegevens`, alleen lezen): de integratie,
  het merk en model, de stand en de eigenschappen, en de andere entiteiten van
  het apparaat naar soort en eenheid. Geen namen, entiteiten, adressen,
  serienummers of ruimtes; tekst alleen bij eigenschappen die een stand of
  eenheid noemen. De bewoner ziet eerst wat er meegaat.
- **Warmtepompen:** een doel van −5 tot +5 is een correctie op de stooklijn
  (Luxtronik zonder slimme kamerunit), een doel van 20 tot 45 of hoger is water
  (Midea-zones in watertemperatuur). Zo'n apparaat regelt geen kamer: de
  ontdekking slaat het over met de reden, Apparaten toont "Stooklijn +1" of
  "Water 35°", Inrichten vraagt niets over het bereik, en klimaat met de hand
  doet er niets mee.
- **Labels op GitHub:** melding, fout, idee, apparaat, en per uitkomst
  meer-info, instelling, later, dubbel, afgewezen, opgelost, geen-reactie.
- **Versie 0.118.0.**

---

## 251. Een prijs per uur: de kosten zoals Home Assistant ze telt

*Onderwerp: meten, data en analyse · Status: geldig*

4 november 2026, stap 5 van de testerronde. Een tester met Zonneplan zag
kosten die niet klopten. Nagelopen: "Meters overnemen" las een prijs uit een
entiteit één keer en bewaarde dat getal vast. Bij een dynamisch contract
(Zonneplan, Tibber, Frank, ENTSO-E) rekende Opbrengst daarna elk uur met de
prijs van dat ene moment. Zonneplan zelf geeft de prijs in euro per kWh, met
de uren en kwartieren erbij; daar lag het niet aan.

*Besluit:*

- **De kostentellers van Home Assistant.** Bij een meter met een prijs houdt
  Home Assistant zelf de kosten bij, met de prijs van elk uur: de eigen
  kostensensor uit het dashboard, of anders `<meter>_cost` en
  `<meter>_compensation`. Staat er bij het net een prijs uit een entiteit, dan
  bewaart het overnemen die tellers (`prijzen.dynamisch`), maar alleen als elke
  afnamemeter er een heeft. Opbrengst rekent de stroom en de teruglevering dan
  met die tellers, ook een uur met een negatieve prijs; gas en de vaste posten
  blijven zoals uitgerekend. Zonder rijen van de teller rekent hij zoals eerst.
- **De prijs van nu** staat bij Energie › Prijzen, live uit de entiteit. Wie de
  meters al eerder overnam, krijgt daar een melding met "Uurprijs overnemen";
  "Toch een vaste prijs" zet het weer uit.
- **Nog niet:** de vergelijking met eerdere periodes in de grafiek rekent nog
  met de vaste prijs, en Goedkope uren (de prijzen van morgen) is een eigen
  stap.
- **Versie 0.119.0.**

---

## 252. Terugzeggen na een opgeloste melding

*Onderwerp: kwaliteitsbewaking · Status: geldig*

4 november 2026. Issue 119 (meldcode SA-36UM) liet zien dat "opgelost" niet
altijd opgelost is: "Per uur" kiezen bewaarde alleen het soort contract. Wie
een melding deed, kon na de update niet zeggen of het nu werkte.

*Besluit:*

- **Werkt nu of Werkt nog niet** staat bij een melding met de uitkomst
  opgelost of instelling: in "Wat is er nieuw" na de update, en bij Versie in
  een lijst Je meldingen met de stand van elke melding (alleen op dit toestel,
  `sc-meldingen`).
- **Werkt nu** vinkt alleen in de app af; er gaat niets naar GitHub.
- **Werkt nog niet** opent een blad: wat er nog misgaat, en bij een apparaat
  verse apparaatgegevens. GitHub kan een reactie niet vooraf invullen, dus de
  tekst gaat naar het klembord en het issue zelf opent (`issue` bij de
  uitkomst in de versie, anders zoeken op de meldcode). Alles blijft in één
  draad; de beheerder heropent het issue.
- **Issue 119 zelf:** Per uur neemt de uurprijs van Home Assistant meteen
  over en Vaste prijs zet hem uit; kent Home Assistant hem nog niet, dan zegt
  Prijzen wat er mist en welke sensor de prijs al geeft. Een eigen
  kostensensor (zoals Tibber) telt ook, aanvulling op [251].
- **Versie 0.120.0**, met de reparaties van die dag (Inrichten schuift op de
  wand, overdag dag zonder zonnestand).

---

## 253. Het logboek delen bij een melding

*Onderwerp: kwaliteitsbewaking · Status: geldig*

4 november 2026. Een tester zag bij de eerste start alleen "De configuratie
is zo niet bruikbaar." De reden ging wel mee in het antwoord, maar kwam niet
in beeld en niet in het logboek, en een tester zoekt het logboek van een
add-on niet op.

*Besluit:*

- **SunArc houdt zelf een logboek bij:** de laatste honderd waarschuwingen en
  fouten (console.warn en console.error), ook op de NAS en zonder add-on.
  `api/logboek` geeft ze, alleen lezen. Wat de dienst afwijst en de
  gebruiker raakt, schrijft hij erin, zoals een mislukte eerste start.
- **Opgeschoond:** IP-adressen, tokens, wachtwoorden en e-mail gaan er altijd
  uit. Namen van entiteiten blijven staan, anders is een fout niet te vinden;
  daarom ziet de melder vooraf wat er meegaat en kan hij het uitvinken.
- **Delen:** bij Meld een probleem (en bij Werkt nog niet) een vinkje voor de
  laatste veertig regels, in het vak Logboek van het issueformulier of via
  het klembord als de link te lang wordt. Bij de fout van de eerste start
  een knop Meld dit, met de fout en de lijst al ingevuld. Bij Versie kun je
  het logboek zelf lezen.
- **Versie 0.121.0**, met de lijst onder "zo niet bruikbaar" (eerst 0.120.1).

---

## 254. Daken en panelen: elk dakvlak apart (ontwerp)

*Onderwerp: configuratie en onboarding · Status: geldig*

4 november 2026. Gemini-ticket 3.1 (meerdere losse dakvlakken) was bij het
stappenplan van de testerronde weggevallen; alleen het tussenstuk, meerdere
omvormers optellen ([248]), kwam erin. Idee #121 liet zien waarom het
nodig is: 48 panelen op een plat dak, de helft naar het oosten en de helft
naar het westen, op 10°. Dat is in de app niet in te voeren. De dienst rekent
al met elk aantal `solarPlanes`; de app kent alleen voorkant, achterkant,
beide of plat met één helling, garage, carport en tuinhuis tellen niet mee in
de berekening, en de meting vindt hooguit twee vlakken tegenover elkaar.

*Besluit (ontwerp; stap 1 gebouwd in 0.122.0, stap 2a in 0.123.0, stap 4 in 0.124.0, stap 5 in 0.125.0, stap 3 in 0.127.0, stap 2b in 0.134.0; wat kan bij jouw huis in 0.134.0, besluit 261):*

- **Elk dakvlak apart,** met een letter, een plek (hoofddak, dwarskap,
  uitbouw, garage, carport, tuinhuis of schuur, de grond, gevel of balkon), een
  opstelling (schuin, naar één kant op rekken, oost-west, plat liggend), een
  richting, een helling, het aantal panelen en de Wp per paneel. De eerste
  versie kan alles: een hoofddak met meer richtingen, een plat dak in elke
  opstelling, bijgebouwen en de grond, en meerdere omvormers, strings of
  micro-omvormers.
- **Energie › Daken en panelen** vervangt Zonnepanelen. De hoofdzaak is het
  huis **van boven**, het noorden boven, met elk vlak aan te tikken; de
  3D-tekening blijft voor Thuis en groeit mee waar hij kan.
- **De omtrek** komt als voorstel uit OpenStreetMap (zoals de gevels); klopt
  hij niet of ontbreekt hij, dan schuif je blokken (hoofdhuis, uitbouw,
  garage) zelf op hun plek. **De vlakken** volgen uit een dakvorm per gebouw
  (zadeldak, schilddak, lessenaar, plat, L); je tikt aan waar panelen liggen.
- **De meting stelt voor, de bewoner verbetert** per vlak. Meet één meter
  meer vlakken, dan verdeelt SunArc wat hij meet naar wat elk vlak bij heldere
  lucht zou leveren; een string of micro-omvormer per vlak maakt het precies.
- **Een vlak dat achterblijft** zegt de app (met wanneer: 's ochtends, de
  hele dag). Schaduw per uur leren komt later.
- **Inrichten** krijgt een korte stap: waar liggen panelen en hoeveel; na
  een paar zonnige dagen stelt SunArc de vlakken voor.
- **Thuis en Opbrengst** tonen per vlak wat het nu levert en wat een paneel
  per maand oplevert, zodat een achterblijvend vlak opvalt.
- **Volgorde, elk een eigen versie:** 1 het datamodel en Daken en panelen als
  lijst met kaartjes en meters (dan kan #121 al worden ingevoerd), 2 de
  tekening van boven met omtrek en dakvormen, 3 de korte stap in Inrichten, 4
  de meting met meer vlakken, 5 Thuis en Opbrengst per vlak, daarna schaduw.
- **Schetsen:** `design/app2/Wand-Daken.html` (`#vlak`, `#erbij`, `#meters`,
  `#klopt`, `#huis`), `Tel-Daken.html`, `Wand-Inrichten-Daken.html`,
  `Wand-Daken-Elders.html`; de tekening van boven staat in `daken.js`.

*Stap 1 gebouwd (0.122.0, 4 november 2026):*

- **Het datamodel** staat in `backend/src/web/daken.ts`: per vlak een
  letter, een plek, een opstelling (`schuin`, `rek`, `oostwest`, `plat`), de
  richting, de helling, het aantal (bij oost-west per kant), de Wp per
  paneel, de meter en de bron. Het staat bij de antwoorden als `daken`; een
  pagina die het niet meestuurt (Inrichten) laat het staan. Oost-west wordt
  voor de berekening twee vlakken tegenover elkaar.
- **Vanzelf vlakken:** zonder bewaarde daken volgen de vlakken uit wat er al
  was (`dakenNu`, `dakenUitOud`): het hoofddak uit de ligging die gold (twee
  bijna platte vlakken tegenover elkaar worden één vlak oost-west), en de
  garage, carport en het tuinhuis een eigen vlak, gericht als het zonnigste
  vlak, op een geschatte helling. Die tellen sindsdien mee. Komt de wattpiek
  van het hoofddak uit de meting, dan zat de garage daar al in: dat deel gaat
  eraf, zodat niets dubbel telt. Zonder andere daken blijft de ligging precies
  zoals hij was. De pagina en de berekening gebruiken dezelfde vlakken.
- **De pagina** (`frontend/src/dakvlakken.js`): de lijst met kaartjes, een
  vlak openen (opstelling, richting met kompas, helling, aantal, Wp, meter),
  erbij in twee stappen (wat voor dak, hoe liggen ze) en wat bij welke meter
  hoort, met de omvormers die SunArc optelt. Links het huis zoals het nu
  tekent, met de letters; wat het nog niet kan tekenen, staat eronder. Bij
  het hoofddak staat wat de meting zegt, met Neem over. Bewaren zet ook de
  oude antwoorden (`panelen`, `elders`) gelijk, voor Thuis en Inrichten.
- **De meter per vlak** (0.122.1, Ricardo 5 november 2026): alleen de
  omvormers die bij Omvormers en meters gekozen zijn, of Weet ik niet; elke
  sensor met een vermogen was te veel en onoverzichtelijk. Meer vlakken aan
  één omvormer kiezen allemaal die omvormer. Leest SunArc één omvormer, dan
  staat die bij elk nog niet bewaard vlak, en Hoort bij zet hem bij alle
  vlakken zonder meter.
- **Stap 2 in tweeën** (Ricardo, 5 november 2026): 2a de tekening van boven
  met de omtrek uit de kaart, een dakvorm per gebouw en vlakken aantikken;
  2b blokken zelf schuiven, draaien en toevoegen.

*Stap 2a gebouwd (0.123.0, 5 november 2026):*

- **De kaart en je plek.** Naar OpenStreetMap gaat een vak van een vast
  raster (0,004° bij 0,006°, ongeveer 450 bij 400 meter, met een rand), niet
  de plek van het huis; SunArc kiest daarna in huis het gebouw waar de plek
  in ligt (Ricardo: liever dit dan de plek zelf). De plek voor de zon is
  sinds besluit 93 afgerond op 0,1°; daarmee wees de kaart nooit het eigen
  huis aan, ook niet bij Op de kaart (21 oktober). Daarom vraagt SunArc de
  precieze plek pas na de tik aan Home Assistant en bewaart hem niet; bewaard
  worden alleen omtrekken in meters vanaf die plek. Op de kaart gebruikt nu
  hetzelfde.
- **De tekening** (`web/daken-tekening.ts`): de dakvlakken volgen uit de
  kleinste rechthoek om de omtrek en de dakvorm (zadel 2, schild 4,
  lessenaar en plat 1); de nok valt op de as van de rechthoek die het
  dichtst bij de keuze ligt. Zonder kaart een blok van 10 bij 9 meter langs
  de voorgevel, en voor een vlak op de uitbouw, garage, carport, het tuinhuis
  of de grond een blok op een gangbare plek. De dakvorm is een voorstel uit
  de vlakken (een schuin vlak: de nok haaks erop); de bewoner kiest.
- **Vanzelf, tik om te wisselen:** elk vlak ligt op het dakvlak van zijn
  gebouw dat dezelfde kant op kijkt; wijkt een schuin vlak meer dan 60° af,
  dan staat het er niet in en zegt de pagina dat. Met een vlak open verplaatst
  een tik het; een leeg dakvlak aantikken maakt een nieuw vlak. Gebouwen
  binnen 35 meter staan grijs; aantikken maakt er een garage, uitbouw,
  carport, schuur of ander gebouw van.
- **Blokken en panelen** (0.123.1, Ricardo 5 november): de kaart heeft huis
  en garage vaak als één gebouw. Is de omtrek geen rechthoek (minder dan 90%
  van de rechthoek eromheen), dan in rechthoeken langs de as; de grootste is
  het huis, de rest staat grijs ernaast om aan te tikken. Van boven staan
  zoveel panelen als er zijn, in rijen vanaf de nok, niet het hele dakvlak
  vol. Van de omgeving alleen wat binnen 12 meter staat, hooguit acht.
- **Van boven of het huis:** van boven is standaard, Het huis toont het
  3D-huis zoals in stap 1.
- De tekening verandert niets aan de berekening: die rekent met de richting
  en de helling per vlak.
*Stap 4 gebouwd (0.124.0, 5 november 2026), keuzes van Ricardo:*

- **De meting per dakvlak** (`web/meten-vlakken.ts`): per meter zijn eigen
  opbrengst (de tien dagen per omvormer, niet meer alleen de som). Hij begint
  bij de ingevulde vlakken en zoekt per vlak binnen 60° van de ingevulde
  richting de richting en de helling die het best bij de heldere momenten
  passen; de verhouding tussen de vlakken (aantal maal Wp) staat vast. Wat
  niet 1% beter past dan de invoer, blijft de invoer. Vlakken zonder meter
  horen bij de enige omvormer, of, als geen vlak een meter heeft, bij alle
  omvormers samen. De bovenkant en het beoordelen zijn dezelfde als bij de
  meting van besluit 157 (`bovenkant`, `beoordeel` in ligging.ts).
- **Gemeten volgt vanzelf:** een vlak dat gemeten of geschat is, neemt de
  meting over in de berekening en op de pagina (`metMeting`); wat de bewoner
  zelf instelde, blijft staan en krijgt het voorstel met Neem over. Daarnaast
  blijft het hele dak vrij gemeten, zodat een vlak aan de verkeerde kant
  opvalt.
- **De grens per omvormer:** een vlak met een meter hoort bij die omvormer
  (`SolarPlane.inverter`), met zijn eigen grens (`Geometry.inverters`): wat de
  bewoner invulde, anders uit het typenummer van het apparaat; met één
  omvormer ook de oude grens. De heldere lucht en het leren kappen per
  omvormer af (`web/omvormers.ts`).
- **Verdelen:** wat één meter op de laatste hele dag mat, per vlak naar wat
  elk vlak bij heldere lucht zou leveren; bij Omvormers en meters als
  grafiek, als de meter meer vlakken meet.
- **Nog niet:** alle vlakken weghalen valt nog terug op het
  instellingenbestand (NAS en Pi).

*Stap 5 gebouwd (0.125.0, 5 november 2026), keuzes van Ricardo:*

- **Thuis:** met meer dakvlakken zegt het label bij de panelen "2 daken · tik
  voor elk dak"; een tik geeft De zon op je daken: het huis van boven, per vlak
  wat het nu levert (wat zijn meter meet, verdeeld naar de heldere lucht per
  vlak) en een streepje voor wat het bij heldere lucht zou leveren.
- **Opbrengst:** een wissel Samen / Per dak; per vlak de kWh van de gekozen
  periode (per uur wat elke meter gemiddeld mat, uit de statistiek, verdeeld
  naar de heldere lucht) en per paneel, zodat daken van verschillende grootte
  te vergelijken zijn.
- **Achterblijven** (`achterblijven` in meten-vlakken.ts): met een eigen meter
  per vlak per paneel vergeleken met het beste (18% minder telt). Met één
  meter: blijft het dak op zonnige dagen in een deel van de dag (ochtend,
  middag, avond, naar de stand van de zon) een kwart of meer achter bij het
  beste deel, dan noemt SunArc het vlak dat dan de meeste zon heeft, met
  "waarschijnlijk", en zegt de kop niet welk vlak. Eerlijk: met één meter is
  per vlak niets te meten, alleen wanneer het dak minder geeft.
- **Waar:** bovenaan Daken en panelen met de lijn van de zonnige dagen (Ik
  kijk het na / Invoer aanpassen), onder Per dak bij Opbrengst, en in de bel
  zodra het op drie zonnige dagen te zien was.

*Stap 3 gebouwd (0.127.0, 5 november 2026), keuzes van Ricardo:*

- **Inrichten › Energie › Daken** (schets `Wand-Inrichten-Daken.html`): de
  plekken hoofddak, uitbouw, garage, op de grond, carport, tuinhuis en gevel,
  elk aan te tikken met een teller. Bij het hoofddak: hoeveel kanten met
  panelen (1, 2, 3 of meer, weet ik niet), en bij twee of meer **per kant een
  teller** (voorkant, achterkant, opzij). "Weet ik niet" is één teller; de
  meting zoekt de kanten.
- **Bewaard als dakvlakken**, geschat (`kortNaar` in dakvlakken.js): elke
  plek wordt meteen een vlak bij Daken en panelen, gericht als de zonnigste
  kant; de meting zet richting en helling daarna vanzelf goed (stap 4). Wat de
  bewoner bij Daken en panelen al instelde, blijft; alleen het aantal
  verandert. Inrichten en Energie tonen zo precies hetzelfde.
- **Links het huis dat meegroeit**, zoals de rest van Inrichten. De stap
  daarna, Hoe ze liggen, laat de vlakken zien met hun letter op het huis:
  "Je vlakken, nog geschat" tot de meting er één vindt, dan "Zo liggen ze,
  denken we" met Klopt. **Aanpassen opent Daken en panelen**; terug brengt je
  op dezelfde stap (besluit 227).
- **Alle vlakken weg is geen panelen**, ook als het instellingenbestand een
  dak heeft: eerst kwamen ze daaruit terug (Ricardo, 5 november). Geen
  zonnepanelen in Inrichten haalt ook de vlakken weg.
- **Hoe de panelen liggen** in Wat je huis kan en de zonnewaaier: zolang alle
  vlakken geschat zijn "leert" het huis; met meer vlakken staat er hoeveel,
  met hun vermogen samen.
- **Een eigen rondleiding** de eerste keer Daken en panelen opent: vijf stops
  op de pagina (van boven, elk vlak apart, van boven of het huis, een vlak
  erbij, omvormers en meters). `rondleiding.eigen` kan dat voor elke pagina;
  wat gezien is, onthoudt de browser per rondleiding.

*Nagekomen, versie 0.127.1* (Ricardo, dezelfde dag): een vraagteken bovenin
Daken en panelen laat de rondleiding opnieuw zien, zoals op Thuis; en een
stop bij het huis, waarvoor de rondleiding de wissel zelf omzet en daarna
terug.

*Stap 2b gebouwd (0.134.0, 6 november 2026), keuze van Ricardo: slepen met
de maten ernaast:*

- **Een gebouw aantikken** (zijn naam in de tekening) maakt het blok te
  slepen met de vinger of de muis, met een rondje op de hoek om te draaien.
  Tijdens het slepen schuiven de panelen en de letters mee; loslaten bewaart,
  en het blok staat meteen op zijn nieuwe plek (de pagina past de tekening
  zelf aan tot de dienst antwoordt). Loslaten is geen tik op een dakvlak.
- **Plek en maat** naast de tekening: de lengte en de breedte per halve
  meter, de draaiing per 5°. De nok draait mee, en de kant van een vlak dat
  de bewoner op dit blok legde ook; de richting van de vlakken zelf (voor de
  berekening) verandert niet.
- **Van wie het blok is:** een geschat blok is na verschuiven van de bewoner
  (`bron: 'bewoner'`, nieuw naast `kaart` en `schatting`), en blijft dan
  staan: kijken op de kaart of Zelf tekenen haalt het niet weg. Een blok uit
  de kaart blijft uit de kaart als het alleen schuift of draait; met een andere
  maat is het een rechthoek van de bewoner.
- **Een gebouw zonder panelen erbij** onder Dak of vlak erbij: uitbouw,
  garage, carport, tuinhuis of iets anders, naast het huis langs zijn lange
  kant; daarna sleep je het op zijn plek. Een eigen blok heeft Blok weghalen.
- De tekening geeft per gebouw zijn maat mee (`maat`: midden, lange as,
  lengte en breedte). Een fout gevonden bij het bouwen: de groep van elk
  gebouw sloot niet, zodat de gebouwen erna erin vielen (en mee oplichtten).
- De rondleiding heeft een stop bij Wat kan bij jouw huis (besluit 261).

---

## 255. Opbrengst: het stroombeeld vertelt meer, opgewekt uit de omvormer

*Onderwerp: weergave · Status: geldig*

5 november 2026. Na Daken en panelen vond Ricardo "Waar je stroom heen
ging" toe aan een nieuw ontwerp: het middelste vak was te groot en liet de
nieuwe dingen niet zien. Op zijn scherm klopten de getallen ook niet: "Je
panelen 3,8 kWh", terwijl 3,8 zelf gebruikt en 3,4 naar het net samen 7,2
is. De zonnemeter in kWh (`sensor.solaredge_produced_energy`) liep achter,
en zelf gebruikt kan per uur nooit meer zijn dan wat die meter zegt.

*Besluit (schets `design/app2/Wand-Opbrengst-Stromen.html` en
`Tel-Opbrengst-Stromen.html`, gebouwd in 0.126.0):*

- **Drie gelijke kolommen.** Links de cijfers als drie tegels, Je panelen
  (Samen of Per dak) en het sluipverbruik; in het midden het stroombeeld als
  één kaart; rechts Per apparaat en Per dag. Op de telefoon het stroombeeld
  meteen onder de cijfers.
- **Het stroombeeld** (`frontend/kit/stromen.js`): links de zon per dakvlak
  (naar hun aandeel uit Per dak) en het net met wat het kostte; rechts de
  apparaten met hun deel zon, de rest van het huis, **Altijd aan** en terug
  naar het net met wat het opbracht. Altijd aan is het gewone sluipverbruik
  's nachts (besluit 192) over de uren van de periode, hooguit 90% van de
  rest; ook bij Per apparaat staat het apart. Wat kleiner is dan 2% gaat samen
  onder Overig. Elke band loopt van de kleur van de bron naar die van de
  bestemming; de namen schuiven uit elkaar. Gas staat er apart onder, met m³
  en euro's: 11 m³ is ruim 100 kWh warmte en zou op dezelfde schaal alles
  wegdrukken. De accu en de auto komen erbij zodra de opbrengst ze kent.
- **Opgewekt uit de omvormer** (Ricardo): als er omvormers zijn, telt
  Opbrengst de opgewekte zon uit hun vermogen per uur (per dag in de
  vergelijking), uit de statistiek van Home Assistant (`EnergySource.opgewekt`).
  De zonnemeter in kWh telt alleen zonder omvormer. Zo zijn opgewekt, zelf
  gebruikt en terug weer samen één getal.
- Het sluipverbruik, Per dak en de rest van Opbrengst blijven zoals ze waren.
- **Uitrol:** samen met Daken en panelen (besluit 254) in één grote release;
  tot dan op beta.

*Nagekomen, versie 0.127.1* (Ricardo, 5 november, op beta): het stroombeeld
liet over het contractjaar 0% zon zien, en Per dak 212 kWh in plaats van ruim
3.700. Het vermogen van zijn omvormer (`sensor.solaredge_i1_ac_power`, via
Modbus) heeft in Home Assistant pas een statistiek sinds 1 oktober 2026. Nu
telt per uur (of dag) de omvormer waar hij er is, en anders de zonnemeter
(`opgewektPerVak` in yield.ts); Per dak vult de uren zonder omvormer aan uit de
zonnemeter in kWh (`aanvullenUitMeter`), als één meter alle vlakken meet. Ook
gezien: de zonnemeter van de cloudkoppeling (`sensor.solaredge_produced_energy`)
telt sinds 2 november niet meer; daar vangt de omvormer het nu op.

*Nagekomen, versie 0.129.0* (Ricardo, dezelfde avond): **Nu** naast dag,
week, maand en jaar, live. Links de zon, het huis en het net in kW, en per
dakvlak wat het nu levert met een streepje voor de heldere lucht. In het
midden het stroombeeld van nu: de zon per dakvlak en het net naar de
apparaten met een eigen meter die nu meer dan 30 W vragen (hooguit vijf), de
rest van het huis, Altijd aan en terug. Rechts Nu aan; Per dag valt weg. Elke
vijf tellen opnieuw (`api/state`, `api/huis`), de dakvlakken elke halve minuut
(`api/aansluiting`), alleen zolang de pagina in beeld is.

---

## 256. De kaart is experimenteel, met 3D BAG naast OpenStreetMap

*Onderwerp: configuratie en onboarding · Status: geldig*

5 november 2026. Ricardo wilde een melding voordat iemand de kaart gebruikt
(besluit 254, stap 2a): dat het experimenteel is, wat het doet, hoe de privacy
geregeld is, en dat je altijd terug kunt. En 3D BAG naast OpenStreetMap, als
dat kon. Een andere sessie ("Huisschets op basis van omtrek") zocht 3D BAG uit
en haalde het vak van zijn wijk op: de omtrek valt op een halve meter samen met
OpenStreetMap, het dak gaat naar 93° en 272° zoals zijn vlakken A en B, de
helling is 43 à 44° (de meting zegt 53°), de garage is in de BAG één gebouw
met het huis, en het tuinhuis staat er niet in.

*Besluit (schets `design/app2/Wand-Daken-Kaart.html` en `Tel-Daken-Kaart.html`, gebouwd in 0.128.0):*

- **Eerst een melding**, elke keer dat je "Omtrek uit de kaart" tikt: "Je huis
  uit de kaart", met Experimenteel. Wat het doet (de omtrek, het dak in 3D in
  Nederland, een voorstel, nog niet af), je privacy (de kaartdiensten zien
  alleen de wijk; je plek blijft in huis; één keer, alleen vormen in meters),
  en Altijd terug. Knoppen: Niet nu, en "Ik begrijp het, haal de kaart". Op de
  telefoon een blad van onderen.
- **3D BAG in Nederland** (`web/bag3d.ts`): SunArc rekent de plek uit Home
  Assistant om naar RD, en vraagt de kaartvakken van 3D BAG van fijn (ongeveer
  500 m) naar grof tot er één bestaat (0,5 tot 2 km, 0,3 tot 2 MB, CityJSON).
  Daarin zoekt hij zelf het gebouw waar de plek in ligt. Het huis en de buren
  komen uit LoD 0, het dak uit de dakvlakken in LoD 2.2: zadel, schild,
  lessenaar of plat, met de richting van de nok. Versie `v20250903`; de link
  naar de nieuwste versie werkt niet, dus die gaat met de hand mee.
- **OpenStreetMap ernaast**, zoals het was: daarbuiten alleen OpenStreetMap,
  en in Nederland vult het aan wat 3D BAG mist, zoals een tuinhuis. Een gebouw
  dat in allebei staat, telt één keer.
- **Op de tekening** onder het huis: Experimenteel, "Omtrek uit de kaart", de
  bronnen met hun link ("© 3DBAG by tudelft3d and 3DGI, vorm aangepast",
  "© OpenStreetMap-bijdragers"; CC BY 4.0 en ODbL vragen dat), en **Zonder
  kaart**. Dat vraagt het even, en zet dan de gebouwen en de omgeving weg: het
  huis is weer een rechthoek langs de voorgevel, de dakvlakken blijven.
- Elk gebouw onthoudt uit welke kaart het kwam (`kaart: 'bag3d' | 'osm'`).
- **Op de telefoon** (0.129.1, Ricardo): de uitleg en de balk van de kaart
  staan onder de tekening, niet eroverheen; de tekening houdt 250 px. Het
  vraagteken is klein en rustig, rechts naast de titel, zonder rand die na een
  tik blijft staan.

*Nagekomen, versie 0.134.0* (6 november 2026): **de helling uit 3D BAG naast
de meting.** Eerst nagegaan wat het scheelt: bij Ricardo's dak (oost 93°,
west 272°) geeft 44° in plaats van 53° bij heldere lucht 5,7% meer over het
jaar (zomer 6,8%, winter 2,1%). Te veel om te negeren, maar de meting kan
53° vinden om een reden (schaduw, hoe de panelen echt liggen), dus niets
gaat vanzelf:

- Kiest de bewoner de 3D-kaart, dan bewaart SunArc de dakvlakken van het
  hoofdhuis uit 3D BAG (`kaartDak`: richting, helling en oppervlak, geen plek).
  Met Zelf tekenen of de plattegrond gaan ze weer weg.
- Bij een schuin vlak op het hoofdhuis staat onder de meting wat de 3D-kaart
  zegt over het dakvlak dat het dichtst bij zijn richting ligt (binnen 45°),
  met Neem over; dan is het vlak zelf ingesteld. Klopt het al (5° en 3°), dan
  staat er "Klopt met de 3D-kaart".

*Nagekomen, versie 0.128.1* (Ricardo, dezelfde avond): "Hoofddak A en
hoofddak B" zegt niets, bijvoorbeeld bij Opbrengst, waar geen tekening is.

- **Een eigen naam per vlak** (`naam`, hooguit 30 tekens): de kop van een
  open vlak is zelf in te vullen, en Bewaar bewaart hem. Alleen een naam
  veranderen houdt het vlak gemeten of geschat.
- **Zonder eigen naam de richting erbij** als er meer vlakken op dezelfde plek
  liggen: "Hoofddak oost" en "Hoofddak west". Overal hetzelfde: Daken en
  panelen, Per dak en het stroombeeld bij Opbrengst, De zon op je daken op
  Thuis, en Inrichten.

---

## 257. Drie fouten van testers: het gevoel, Meten met, en een plat dak

*Onderwerp: weergave · Status: geldig*

5 november 2026, uit de meldingen van testers (issues 131, 133 en 134).

*Besluit (versie 0.129.2):*

- **Het gevoel (133):** "Niet gelukt" bij Hoe voelt het huis kwam doordat het
  logboek van het gevoel alleen de zones van het opstarten kende. Een kamer met
  een regeling die er via Inrichten bij kwam, was "onbekende zone" tot de
  volgende start. Nu kent het de zones van nu.
- **Meten met (134):** een lege keuze is "geen meter", en blijft bewaard;
  eerst viel hij terug op "automatisch", en dat pakte weer dezelfde sensor. De
  meter die de app zelf koos, staat in Meten met aan, zodat je hem kunt
  uitzetten; "Laat de app kiezen" zet het terug. Doet een kamer zonder eigen
  meter mee met een andere, dan toont hij de temperatuur van die regeling. En
  de app kiest zelf geen watertemperatuur als kamermeter: niets boven 35°, en
  niet de boiler, het tapwater of de aanvoer en retour van een warmtepomp.
- **Een plat dak (131):** het hoofdhuis op Thuis krijgt een plat dak als de
  bewoner dat opgaf (de dakvorm van het hoofdhuis bij Daken en panelen, anders
  de vlakken van het hoofddak, anders het oude antwoord "plat"): een plaat met
  een rand, en de panelen erop in rijen, zoals op de garage. Een tik erop opent
  De zon op je daken.

*Nagekomen, versie 0.133.1* (issues 141 en 143, dezelfde tester, 6 november):

- **Plat bleef geen plat (143):** bij elk bewaren ging de dakvorm van het
  geschatte hoofdhuis mee, en die bleef daarna staan. Wie eerst een schuin vlak
  had en later op rekken koos, hield een puntdak op Thuis. Nu onthoudt elk
  gebouw wie de dakvorm gaf (`dakBron`): de bewoner of 3D BAG blijft staan, een
  voorstel volgt de vlakken erop. Zonder vlakken op het hoofddak telt ook
  Plat dak bij Inrichten (`dak: 'geen'` in de indeling).
- **Geen helling bij plat (141):** Plat liggend heeft geen helling en geen
  richting; de tester zocht daar de helling van schuine panelen op een plat
  dak. Naar één kant heet nu **Op rekken**, en bij Plat liggend staat een zin
  met een knop naar Op rekken.

## 258. Wat er nieuw is: één overzicht per uitgave op main

*Onderwerp: uitrol en beheer · Status: geldig*

6 november 2026, op verzoek van de bewoner. Versies 0.122.0 tot en met
0.129.1 stonden alleen op beta en kwamen samen met 0.129.2 op main. Wie bijwerkte,
kreeg in Home Assistant en in de app een lange lijst, versie voor versie.

*Besluit (versie 0.129.3):*

- **De changelog per uitgave:** `addon/CHANGELOG.md` heeft per uitgave op main
  één stuk, onder de versie die naar main ging, met de datum en de reeks (zoals
  "0.122.0 – 0.129.2"). Wat er in de versies alleen op beta kwam, staat er
  samen onder Nieuw, Beter en Opgelost, dezelfde regel één keer. De release op
  GitHub neemt dat stuk over, dus ook daar staat het overzicht sinds de vorige
  uitgave.
- **Welke versies op main kwamen:** `OP_MAIN` in version.ts, de nieuwste eerst:
  de tags `v<versie>` en de versie van een open PR beta → main. Bij een PR naar
  main komt de bovenste versie erbij. Versies van vóór 0.115.0 staan elk apart.
- **In de app:** de melding dat er een versie klaarstaat geeft één overzicht van
  alles sinds de versie van nu. "Wat is er nieuw" na een update ook: alles sinds
  de versie die dit toestel eerder zag (van de tien die de app kent).
- **Vóór elke versie** gaan de nieuwe issues en ideeën op GitHub na, en wat
  nieuw is, komt in de prio-lijst. Lost een versie een melding uit de app op,
  dan krijgt die versie de uitkomst van de meldcode mee (besluit 250).

## 259. Auto en laadpaal: een eigen pagina, en met de hand laden (ontwerp)

*Onderwerp: weergave · Status: geldig*

6 november 2026. Auto en laadpaal is de functie waar testers het vaakst om
vragen (idee #123, melding #132), en stap 6 van de testerronde. Tot nu toe
herkent de app één auto en één laadpaal en toont hij ze op een kaart (182). De
bewoner koos in twee rondes, na de schetsen `Wand-Auto`, `Tel-Auto`,
`Wand-Energie-Auto` en `Thuis-Tel-Auto-Advies`. Het bouwplan, met de gegevens
die we willen, de rekenregels en de stappen, staat in
`docs/auto-en-laadpaal.md`.

*Besluit (ontwerp; nog niets gebouwd):*

- **Instellen bij Energie › Auto en laadpaal:** wat in Home Assistant
  gevonden is, met een schakelaar per apparaat; een ander apparaat kiezen; per
  auto de accu in kWh, aan welke laadpaal hij laadt en waar hij in de tekening
  staat (oprit, carport of garage, idee #123); per laadpaal of SunArc hem mag
  bedienen. **Meerdere** auto's en laadpalen.
- **Kijken en bedienen op een eigen pagina Auto,** zonder eigen tab: de
  Thuis-kaart en de auto bij Apparaten openen hem. **De auto zelf is de
  meter:** hij vult zich tot zijn lading, met een streep bij de laadgrens; de
  kabel van de laadpaal is amber als hij op zon laadt. Erbij: kW en A per fase,
  bereik, laadgrens, vol om, kabel, deze laadbeurt, en onderweg.
- **Met de hand laden,** zoals klimaat met de hand (235): de hoogste stroom in
  A en pauzeren, alleen als de laadpaal het kan, nooit boven de laadpaal of de
  ruimte op de zekering. Hoe lang: 1 uur, tot een tijd, tot een % (nooit boven
  de laadgrens van de auto) of tot de kabel eruit gaat; daarna weer de
  laadpaal, en wie intussen zelf iets verzette, wint. Met evcc zet SunArc de
  stand van evcc. Een nieuwe smalle deur in de schrijfgrens, die bij het bouwen
  een eigen besluit krijgt. Automatisch op zon blijft voor B (85).
- **Laadbeurten:** kWh, kosten (het deel van het net × de prijs van dat
  moment; eigen zon is gratis) en het deel eigen zon.
- **Advies, alleen als het iets zegt:** zon over ("met 8 A nog op eigen zon")
  en bij een prijs per uur de goedkoopste uren, met de ruimte op de zekering.
  Ook als **eigen kaart op Thuis**, met één tik "Laad met 8 A".
- **Meldingen:** auto vol, laden gestopt met een fout, kabel vergeten.
- **Het klimaat van een auto** telt niet als klimaat in huis (#132).
- **Volgorde, elk een eigen versie:** 1 kiezen en herkennen, 2 de pagina Auto,
  3 laadbeurten, 4 advies, 5 met de hand, 6 meldingen.

*Wat afviel:* een eigen tab in het menu, en een overzicht van thuis geladen
kWh voor de werkgever.

## 260. Je dag als eigen stap, en hoe warm per kamer

*Onderwerp: weergave · Status: geldig*

6 november 2026, op verzoek van de bewoner: "bij hoe warm wil je het kan je
niet veel instellen in de losse ruimtes eronder. ook de dagdelen zijn niet
compleet." Inrichten › Comfort had twee schuiven voor het hele huis, een
keuze voor de nacht (koeler, hetzelfde of uit), de dag van-tot, en een tabel
per kamer die je alleen kon lezen. Voorverwarmen stond er niet, en koelen
alleen overdag. Na de schets `Wand-Inrichten-Comfort` koos de bewoner de dag
als eigen stap vóór de temperaturen.

*Besluit (versie 0.130.0):*

- **Je dag** is een eigen stap bij Klimaat, tussen Meten met en Comfort;
  Klimaat heeft nu zes stappen. Een balk van 24 uur met een greep voor
  voorverwarmen, overdag en 's nachts, per heel uur te schuiven, en per grens
  een regel met − en +. Elke verandering gaat meteen naar de dienst. De lucht
  boven het huis volgt de grens die je het laatst bewoog, ook in de winter;
  bij voorverwarmen gloeien de kamers die meedoen.
- **Hoe warm wil je het** is één tabel: per kamer overdag en 's nachts, elk
  verwarmen en koelen, met de tijden uit Je dag in de kop. Elk getal is aan
  te tikken; één regel eronder past het gekozen getal aan, met Uit en Zoals
  het huis. Een kamer die iets niet kan, heeft daar een streepje.
- **Het hele huis** is de bovenste regel: per dagdeel en soort wat de meeste
  kamers hebben, ook als dat uit is. Een kamer volgt het huis zolang hij dat
  getal heeft; verander je het huis, dan gaan de kamers die volgen mee, elk
  binnen wat zijn apparaten kunnen en met een graad tussen verwarmen en
  koelen. Een kamer met een eigen getal krijgt een stip. Dit vervangt het
  eerdere "de kamers die de bewoner zelf anders zette, blijven zo" (158).
- **Volgende** bewaart wat er staat bij Je dag en Comfort, ook als je niets
  verzette, zodat de stap daarna als nagelopen telt.
- De dienst verandert niet: het blijven de doelen per kamer en de dagdelen
  van `api/comfort` (130). Op zon, nooit warmer dan en voorrang blijven bij
  Instellingen › Comfort.

*Wat afviel:* de dag bovenaan dezelfde stap (de eerste schets), en de
schuiven voor het hele huis.

---

## 261. Wat kan bij jouw huis: de kaarten nagaan, de bewoner kiest

*Onderwerp: configuratie en onboarding · Status: geldig*

6 november 2026, idee van de bewoner bij het afronden van Daken en panelen:
"iedereen heeft basis, detectie kijkt of de locatie aan staat in HA, checkt of
je wijk en huis in OpenStreetMap staat en als 3e of 3D BAG ondersteund is. De
keus blijft bij de gebruiker welke te gebruiken maar dan is het wel
transparant en meteen duidelijk wat er mogelijk is." Tot nu toe was er één
knop, Omtrek uit de kaart, die nam wat hij vond; wie niets kreeg, wist niet
waarom.

*Besluit (schets `design/app2/Wand-Daken-Watkan.html`, gebouwd in 0.134.0):*

- **Een kaart Wat kan bij jouw huis** bij Daken en panelen, onder de vlakken,
  met vier regels: **Zelf tekenen** (altijd: een blok langs de voorgevel),
  **Je plek** (uit Home Assistant), **Plattegrond** (OpenStreetMap) en
  **3D-kaart van Nederland** (3D BAG). Gewone woorden (de bewoner): de namen van
  de bronnen staan alleen klein onder de tekening, zoals hun licentie vraagt.
- **Wat in huis kan, meteen:** of de plek er is, en of het huis in Nederland
  ligt. Buiten Nederland staat bij de 3D-kaart "Niet hier", en SunArc vraagt
  3D BAG niets. Staat de plek uit, dan brengt **Stel in** je naar Instellingen ›
  Systeem › Algemeen in Home Assistant.
- **De kaarten pas na een tik:** Kijk wat kan, met de melding van besluit 256
  (de knop heet nu "Ik begrijp het, kijk wat kan"). Daarna per kaart: je huis
  staat erin (met de dakvorm en helling uit 3D BAG), je wijk wel maar je huis
  niet (je plek ligt in geen gebouw), hier staat niets in, of geen antwoord.
- **De bewoner kiest:** kijken neemt niets over. Kies bij een kaart tekent het
  huis daaruit; Kies bij Zelf tekenen is wat Zonder kaart was (met dezelfde
  vraag). Wat in gebruik is, staat omlijnd. Kies na het opnieuw openen van de
  pagina vraagt de kaart opnieuw, met de melding, en neemt hem dan meteen.
- **Wat bewaard blijft:** alleen wat de kaarten zeiden, als woord per kaart en
  de dag (`kaartStand` bij de daken), zodat de kaart het de volgende keer weet;
  geen plek en geen vormen die niet gekozen zijn. Opnieuw kijken staat in de
  kop, met de dag; zo past de kaart op de wand zonder te schuiven.
- **Inrichten:** de stap Hoe ze liggen zegt in één regel wat kan ("Bij jouw
  huis kan: 3D-kaart van Nederland"), of "Kijk wat kan bij jouw huis", met een
  link naar Daken en panelen.
- **De dienst** (`api/daken-kaart`) geeft per kaart de stand in `bronnen`, en
  bovenaan nog de beste zoals eerst (3D BAG met wat OpenStreetMap erbij heeft,
  anders OpenStreetMap). 3D BAG geeft ook de dakvlakken mee, voor de helling
  per vlak (besluit 256, nagekomen).
- **De rondleiding** van Daken en panelen heeft er een stop bij: Wat kan bij
  jouw huis, de kaarten en zelf blokken schuiven.

---

## 262. Laden met de hand: een smalle deur naar de laadpaal

*Onderwerp: visie en principes · Status: geldig*

7 november 2026, stap 5 van [259]. Het ontwerp koos laden met de hand, zoals
klimaat met de hand (235), en zei dat de schrijfgrens er een eigen besluit
voor krijgt. Tot nu toe schreef de app niets naar een auto of laadpaal.

*Besluit:*

- **Wat er door de deur mag** (`isLaadCall` in `client.ts`): `number.set_value`
  op het getal voor de hoogste laadstroom, binnen het bereik van dat getal;
  `switch.turn_on` of `turn_off` op de laadschakelaar; `button.press` op een
  pauze- of hervatknop. Precies die velden, op één entiteit. Verder niets: geen
  klimaat, geen laadgrens, geen klep, geen schema van de auto.
- **Alleen als de bewoner het toeliet:** bij Energie › Auto en laadpaal staat
  bij het apparaat dat het kan "SunArc mag … bedienen". Weg is nee. Is evcc er,
  dan regelt evcc het laden en bedient SunArc de laadpaal niet.
- **Alleen in de add-on** (en het voorbeeldhuis), zoals de andere deuren; de
  NAS kijkt mee en laat het blad zonder knoppen zien.
- **Grenzen:** nooit buiten het bereik van de laadpaal, en nooit boven wat er
  op de zekering past: de stroom die de auto nu neemt plus de ruimte op de
  drukste fase, en nooit boven de zekering min de marge. Zonder meting per fase
  de zekering min de marge.
- **Altijd met een eind:** een uur, tot een tijd, tot een % (nooit boven de
  laadgrens van de auto) of tot de kabel eruit gaat; hooguit twee dagen. Dan
  terug naar de stroom van daarvoor en weer laden, maar alleen als het nog
  staat zoals de app het zette: wie intussen zelf iets verzette, wint. Wat
  terug moet staat in `laadhand.json`; wat terug moet, mag ook door de deur als
  het bedienen intussen uit ging.
- **De stroom gaat met de hand niet vanzelf omlaag** bij een wolk. Automatisch
  op zon blijft voor B (85).
- **Waar:** het blad Laden op de pagina Auto (op de wand een rij in de kaart
  van de laadpaal, op de telefoon een regel onder het advies), en "Laad met
  8 A" op de advieskaart, tot de kabel eruit gaat.
- **Versie 0.136.0.**

*Nog niet:* de eigen dienst van Easee (`easee.set_charger_dynamic_limit`), de
stand van evcc, en de assistent die laden met de hand doet.

---

## 263. Meldingen van de auto, en kabel vergeten om een vaste tijd

*Onderwerp: weergave · Status: geldig*

7 november 2026, stap 6 van [259], de laatste. Het ontwerp noemde drie
meldingen: auto vol, laden gestopt met een fout, en kabel vergeten; voor de
laatste was eerst de vraag waar de vertrektijd vandaan komt. De bewoner koos:

*Besluit:*

- **Kabel vergeten zonder vertrektijd:** een vaste avondcheck. Vanaf de tijd
  die je kiest (weg is 21:00) tot zes uur 's ochtends: staat de auto thuis,
  zonder kabel en onder het % dat je koos (weg is 50%; 30, 50 of 70%, of
  uit), dan een melding. Per auto, bij Energie › Auto en laadpaal. Werkt bij
  elk merk; geen vertrektijd uit de auto of de agenda.
- **Vier meldingen bij de bel,** soort `auto`: vol (de kabel erin en op de
  laadgrens, weg als de kabel eruit gaat), laden gestopt met een fout (de
  laadpaal meldt error, fault, fout of storing), kabel vergeten, en laden met
  de hand dat klaar is op de tijd of het % (een half uur; een kabel die eruit
  gaat, hoeft geen melding). Elk met een eigen id per laadbeurt of per avond,
  zodat de volgende keer weer een melding is.
- **Op de telefoon:** een eigen keuze "De auto" bij Jij › Meldingen op de
  telefoon, standaard aan, buiten de nachtrust. Wie al keuzes had, krijgt hem
  ook aan.
- **Versie 0.137.0.** Daarmee zijn de zes stappen van [259] gebouwd.

---

## 264. Een slimme stekker als apparaat op zon

*Onderwerp: kern en regeling · Status: geldig*

7 november 2026, issue 136 (een idee van een tester met SONOFF-stekkers).
De bewoner koos: stekkers zelf vinden, een melding als er een gevonden is en
een om zijn meter toe te voegen, de naam uit Home Assistant met een vast
stekkericoon als soort, en voorlopig meekijken op zon zoals de rest. Getest
met de stekker voor de verwarming van het tuinhuis.

*Besluit:*

- **Een stekker is een soort warmte bewaren** (`kind: 'stekker'` bij
  [186]): aan zolang er zon over is, uit als die wegvalt, met de volgorde op
  zon, de hoofdzekering en de stabilisatie van de boiler. Maar zonder graden:
  geen ondergrens, geen klaar om, en **nooit van het net**, ook niet in de
  goedkoopste uren. Staat hij aan en trekt hij niets, dan "vraagt hij niets".
- **Vinden** (`findPlugs` in `buffers-vinden.ts`): per apparaat in Home
  Assistant één schakelaar die geen instelling is, op een apparaat dat een
  stekker heet (naam of model) of zijn eigen vermogen meet, en verder niets
  anders is: geen airco, lamp, laadpaal, accu, boiler of witgoed. Alleen
  `outlet` is te weinig: Tuya noemt elk relais zo (de spiegel in de badkamer).
  Wat de regeling al bedient, slaat hij over. De naam is die van het
  apparaat; de soort is het vaste icoon.
- **Het vermogen:** meet hij het zelf, dan onthoudt de dienst wat hij de
  laatste keer trok toen hij aan was (`warmtebuffers.json`), en vraagt hij
  dat bij een start. Zonder meter vult de bewoner het in bij Regeling › Op
  zon (50 tot 3.680 W); weg is 1.000 W.
- **De marge:** eenmaal aan mag hij een vijfde van wat hij trekt van het net
  halen voordat hij uit zou gaan (`PLUG_MARGIN`), bovenop de tolerantie van
  een draaiend apparaat (51). Zo gaat hij bij een wolkje niet meteen uit.
- **Twee meldingen bij de bel** (soort `stekker`, niet op de telefoon):
  *Stekker gevonden*, tot hij op zon staat (dan stil weg); en *Meter van …
  toevoegen* als hij een kWh-meter heeft die niet bij Energie › Meters staat,
  met "staat erbij" onder Eerder. Zolang de registers er na een start nog
  niet zijn, blijft staan wat er stond.
- **Bij Energie › Meters** telt een meter van gisteren, een week of een maand
  als een teller die opnieuw begint, niet als apparaat, en krijgen twee meters
  met dezelfde naam hun id erachter: een stekker geeft de stand, vandaag,
  gisteren en de maand allemaal dezelfde naam.
- **Er gaat niets naar Home Assistant.** SunArc zegt alleen wat hij zou doen;
  schakelen komt in een eigen besluit.
- **Versie 0.138.0.**

*Nog niet:* met de hand met een eind, vaste tijden bij Vast en gepland, en op
zon met een minimum per dag. De bewoner koos alle drie, met toestemming per
stekker zoals bij de laadpaal (262).

---

## 265. Een slimme stekker met de hand: een smalle deur per stekker

*Onderwerp: visie en principes · Status: aangevuld door 267*

7 november 2026, het vervolg op [264]. De bewoner wilde de kaart van een
stekker aanklikbaar, met functies van een slimme tijdschakelaar: met de hand
met een eind, vaste tijden en op zon met een minimum. Dit besluit is de eerste
van de drie, en de schrijfdeur die de andere twee straks ook gebruiken.

*Besluit:*

- **Wat er door de deur mag:** `switch.turn_on` en `turn_off`, zonder velden,
  op de schakelaar van een stekker die de bewoner toeliet. Het gaat door de
  bestaande deur van met de hand (`isHandCall`, de lijst `schakelaars`), maar
  los van de klimaatbrug: de stekkers staan er altijd in als ze toegelaten
  zijn, of als er nog iets terug moet.
- **Per stekker toelaten**, zoals de laadpaal (262): bij Regeling › Op zon
  staat onder elke stekker "SunArc mag hem aan- en uitzetten". Weg is nee.
  Bewaard bij de antwoorden van de aansluiting (`bedienen`).
- **Alleen in de add-on** (en het voorbeeldhuis); de NAS laat het blad zien
  met "kan alleen in de add-on".
- **Altijd met een eind,** hooguit een dag: 30 minuten, een of twee uur, of
  tot een tijd. De pagina stuurt de keuze (minuten of een klok); de dienst
  rekent het eind zelf uit, in de tijdzone van het huis, zodat een telefoon
  met een andere klok niets uitmaakt.
- **Daarna terug zoals hij was**, maar alleen als hij nog staat zoals de app
  hem zette: wie intussen zelf schakelde, wint. Wat terug moet staat in
  `stekkerhand.json`. Terug kan ook meteen, in het blad en bij Te doen.
- **De regeling schakelt nog niets:** op zon blijft meekijken (264). Sinds
  [267] schakelt SunArc een toegelaten stekker op zon wel echt.
- **Het voorbeeldhuis** krijgt een ontvochtiger op een slimme stekker, op zon
  en toegelaten, om het te proberen.
- **Versie 0.139.0.**

*Nog niet:* vaste tijden bij Vast en gepland, en op zon met een minimum per
dag.

---

## 266. Een slimme stekker op vaste tijden, bij Vast en gepland

*Onderwerp: weergave · Status: geldig*

7 november 2026, de tweede tijdschakelaar-functie na [265]. De bewoner vroeg of
vaste tijden niet beter bij Vast en gepland passen: ja. Daar staan de licht-,
scherm- en klimaattaken al, met elke dag, werkdagen, gekozen dagen en de zon.

*Besluit:*

- **Bij Nieuw in Vast en gepland** ([240]) staat een slimme stekker die SunArc
  mag schakelen onder Overig, met het stekkericoon, als soort "Slimme
  stekkers". Bij Hoe: aan of uit, en hoe lang (30 minuten, 1, 2 of 4 uur).
  De zin zegt het: "Elke dag om 07:00 gaat de ontvochtiger aan voor vier uur."
- **De stap** is `api/stekker` met `{ id, aan, duurMin }` of `{ id, aan, klok }`
  (`LATER_MAG`, nagekeken in `leesStap`). Op zijn moment gaat hij door de deur
  van met de hand (265): alleen in de add-on, alleen als de bewoner hem
  toeliet, en daarna weer zoals hij was. Er komt geen deur bij.
- **Een warmtebron op een stekker** uit Indeling (235) blijft zoals hij was;
  staat dezelfde stekker er ook als slimme stekker, dan één keer.
- **Versie 0.140.0.**

*Nog niet:* op zon met een minimum per dag.

---

## 267. Een slimme stekker op zon met een minimum, en SunArc schakelt hem echt

*Onderwerp: visie en principes · Status: geldig*

7 november 2026, de derde tijdschakelaar-functie na [265] en [266]. Gevraagd
of SunArc een stekker op zon, met een minimum, ook echt mag schakelen, koos de
bewoner: ja, echt schakelen. Daarmee is dit, na de droger ([238]), de tweede
keer dat de regeling zelf iets aanzet.

*Besluit:*

- **Wie:** een stekker die op zon staat ([264]) én die de bewoner toeliet
  ([265], "SunArc mag hem aan- en uitzetten", nu "met de hand, op tijden en op
  zon"). Zonder toestemming blijft op zon meekijken. Alleen in de add-on (en
  het voorbeeldhuis); de NAS kijkt mee.
- **Dezelfde deur** als met de hand: `switch.turn_on` en `turn_off` op die ene
  schakelaar (`isHandCall`, de lijst `schakelaars`). Er komt geen deur bij; wat
  SunArc op zon aanzette, staat er ook in, zodat het weer uit kan als de
  bewoner de toestemming intussen weghaalt.
- **Aan:** zodra de regeling zegt dat hij aan zou gaan en hij uit staat.
  **Uit:** alleen wat SunArc zelf aanzette, zodra de regeling zegt dat hij
  wacht (te weinig zon, failsafe, handmatig). Wat de bewoner zelf aanzette,
  blijft aan; de kaart zegt dat erbij. Aan zonder iets te trekken ("vraagt
  niets") blijft aan.
- **Wie zelf schakelt, wint:** zet iemand een stekker uit die SunArc aanzette,
  dan laat SunArc hem tot middernacht met rust. Met de hand of op een vaste
  tijd gaat voor: zolang dat loopt, doet SunArc niets.
- **Niet steeds aan en uit:** per stekker hooguit eens per tien minuten, met de
  marge van een vijfde uit [264] en de rust na een start van de regeling.
- **Een minimum per dag**, bij Regeling › Op zon onder de stekker: minstens een
  half uur tot acht uur, en **uiterlijk om** (standaard 22:00). Het telt in de
  24 uur voor die tijd hoe lang hij echt aan was (de dienst onthoudt het in
  `warmtebuffers.json`). Eerst op zon; haalt de zon het niet, dan gaat hij op
  het laatste moment van het net aan, met een half uur ruimte, en blijft hij
  aan tot hij het heeft. Geen goedkope uren: die zouden de zon voor zijn.
- **Wat de app zegt:** de kaart zegt "Gaat nu aan" in plaats van "zou", "Aan
  voor zijn minimum" (oranje) als het van het net komt, en bij het wachten
  "Komt die niet, dan gaat hij om 19:30 aan: zo staat hij vóór 22:00 toch 2
  uur aan". Het blad zegt dat SunArc hem op zon schakelt en hoe ver hij is.
- **Bewaard** in `stekkerzon.json`: wat SunArc aanzette en welke stekkers rust
  hebben, zodat een herstart het niet vergeet.
- **Gevonden en hersteld:** na 22:00 rekende de dienst "de eerstvolgende keer
  22:00" twee dagen vooruit in plaats van één (`nextLocalTime`). Dat raakte ook
  "tot een tijd" in het blad van een stekker en de eindtijd van de droger.
- **Versie 0.141.0.**

---

## 268. Het stekkerblad zegt wat je wilt, herhalen kan erin, en scènes horen bij de lampen

*Onderwerp: weergave · Status: geldig*

7 november 2026, na 0.141.0 op de NAS bekeken. De bewoner vond het blad van een
stekker nog onduidelijk: bij Wat stond Aan gekozen, en dat leek de stand van de
stekker, terwijl hij uit stond. Bij Nieuwe taak kon hij de stekker op de NAS
niet kiezen, en de scènes stonden los tussen de lampen. Gekozen uit drie vragen
met opties, steeds de aanbevolen.

*Besluit:*

- **De stand apart bovenaan** in het blad, met een stip: "Staat nu uit · 0 W".
  De vraag heet **Wat wil je?** met **Zet aan** en **Zet uit**.
- **Op de NAS geen knoppen**, alleen de stand en "Hier kijk je mee. Schakelen
  kan in SunArc in Home Assistant." Nog niet toegelaten: alleen de uitleg en
  Naar Regeling. Een stekker bij Nieuwe taak staat er daarom ook alleen in de
  add-on.
- **Wanneer in het blad:** Nu, Elke dag, Werkdagen of Weekend, met **Om** een
  tijd. Nu werkt zoals het was (met "tot een tijd"); vast kent 30 minuten tot 4
  uur en bewaart een taak bij Vast en gepland, dezelfde als die van Nieuw
  ([266]). Het blad laat de vaste taken van die stekker zien, met een kruisje
  om er een weg te halen.
- **Scènes niet meer bij Wat** in Nieuwe taak. Bij **Wat doen ze** krijgen de
  lampen naast Aan en Uit een keuze **Of een scène**, met de scènes van hun
  kamers. Kies je er een, dan start die scène in plaats van dat de lampen los
  aangaan: "Elke dag om 07:00 start de scène Avond". Los per lamp kent alleen
  aan en uit.
- **Op een smal blad** lopen vier keuzes door naar een tweede regel, in plaats
  van buiten beeld te vallen.
- **Versie 0.142.0.**

---

## 269. Buiten heeft echte plekken voor apparaten, ook zonder gebied in Home Assistant

*Onderwerp: weergave · Status: geldig*

7 november 2026, versie 0.143.0, issues 152 en 153; schets `design/app2/Wand-Indeling-Buiten.html`.

**Waarom.** Een tester kon zijn buitenlampen en camera's nergens kwijt: de tuin,
de voordeur en de oprit zijn geen kamer, en een deel rond het huis kreeg alleen
apparaten als Home Assistant er een gebied voor had. Bij een apparaat koos je
alleen uit kamers.

**Wat.**

- Elk deel rond het huis dat aan staat, is een plek voor apparaten. Een plek is
  een ruimte op de etage Buiten met een soort; heeft Home Assistant er geen
  gebied voor, dan maakt de app hem aan (`haGebied: null`) zodra je hem opent of
  er een apparaat heen zet. Er komt geen gebied in Home Assistant bij.
- De voordeur is er altijd, als vaste plek bovenaan bij Rond het huis, zonder
  schakelaar. `voordeur` is een nieuwe soort buiten (`OUTSIDE_KINDS`); een
  gebied dat Voordeur heet, gaat vanzelf naar Buiten.
- Bij een apparaat staan binnen en buiten apart in de keuzelijst; een plek die
  er nog niet was, staat er ook in en komt erbij als je bewaart.
- Op Thuis en in de indeling is de voordeur aan te tikken: aan de gevel rond de
  deur en de bel. Op Thuis opent hij het blad buiten, zoals de garage.

**Bewust niet (nog).** Het aantal per plek staat in het lijstje, niet als label
in de tekening: buiten het eiland van Thuis liggen de plekken niet vast genoeg
om er labels aan te hangen. Een slot staat niet in het blad: SunArc leest
sloten nog niet. De thuisaccu in de garage (issue 123) volgt in een eigen
versie: aan de gevel, in de garage, of binnen in een gekozen kamer.

## 270. De thuisaccu staat in de tekening, op de plek die de bewoner kiest

*Onderwerp: weergave · Status: geldig*

7 november 2026, versie 0.144.0, idee 123; schets `design/app2/Wand-Indeling-Buiten.html#garage`.

**Waarom.** Een tester wil zijn thuisbatterij in de garage zien staan. De app
tekende de thuisaccu tot nu toe nergens in het huis, alleen als kaart.

**Wat.**

- De plek staat in de indeling (`accu`): aan de gevel (zonder keuze), in de
  garage, of binnen met de kamer erbij. Binnen neemt de dienst alleen een kamer
  aan die bestaat en binnen ligt. Het is alleen voor de tekening en de bladen;
  de regeling leest het niet.
- Je kiest het bij Kamers en indeling › Buiten, onderaan, als er een
  thuisaccu is. In de garage kan alleen als de garage aan staat.
- De tekening zet hem aan de gevel zoals huis 3.0 al kon, plat tegen de
  voorgevel van de garage naast de kanteldeur, of als witte kast tegen de
  achterwand van de kamer. De strook zegt hoe vol hij is.
- In de garage staat hij op Thuis ook in het blad van de garage, met de auto
  als die in de garage staat.

**Bewust niet (nog).** De stromen van en naar de accu in de tekening; die
tekent de app nog nergens. Een accu die uit losse sensoren bestaat (issue 145)
volgt apart.

## 271. Een thuisaccu zelf kiezen bij Energie, ook uit losse sensoren

*Onderwerp: weergave · Status: geldig*

7 november 2026, versie 0.145.0, issue 145; schets `design/app2/Wand-Energie-Accu.html`,
onderzoek `docs/thuisaccu-onderzoek.md`.

**Waarom.** Een tester heeft drie Marstek-accu's die Homey stuurt. Ze komen in
Home Assistant binnen als één apparaat "Laadplan Controller" met losse
sensoren, en SunArc herkende ze niet: geen klasse `energy_storage`, geen
koppeling uit de lijst, geen naam die op een accu lijkt. Er was nergens een
plek om een accu zelf aan te wijzen. Ricardo koos na het onderzoek de hele
volgorde: zelf kiezen, de accu in de cijfers, de stromen tekenen, de regeling
laat hem meekijken, meer accu's met hun maat, en meldingen; elk een versie.

**Wat (stap 1).**

- Een eigen deel **Energie › Thuisaccu**, naast Auto en laadpaal en net zo
  opgebouwd. Links wat de app vond, elk met een schakelaar, en zelf een
  apparaat kiezen. Te kiezen zijn apparaten die een vermogen of energie meten,
  met een lading in % of allebei; geen knopje met een batterij, geen auto,
  laadpaal of evcc.
- Rechts per accu **welke sensor wat is**: hoe vol (%), het vermogen van nu,
  totaal geladen en totaal geleverd (kWh). De sensoren van het apparaat staan
  eerst, daarna de andere van dezelfde soort. "Laat SunArc kiezen" is wat de
  app zelf vindt.
- **Wat plus betekent** bij het vermogen: laden (zoals de meeste) of leveren
  (zoals een Powerwall). Eronder wat de accu nu doet, met die keuze
  toegepast, zodat je ziet of het klopt. Met aparte sensoren voor laden en
  ontladen doet het teken er niet toe.
- Bewaard in `aansluiting.json` als `accu`: `aan` per apparaat, `zelf` voor wat
  de bewoner koos, en per accu de `instelling`. Een gekozen accu is geen auto
  of laadpaal meer, en staat niet meer als kandidaat bij Auto en laadpaal.
- De kaart op Thuis, bij Apparaten, in de tekening en "Waar staat je accu?"
  nemen de eerste accu die aan staat, met de gekozen sensoren.
- SunArc kijkt alleen; hij stuurt de accu niet (besluit 85, 182).

**Bewust niet (nog).** De maat in kWh en meer accu's samen op één kaart komen
in stap 5; de cijfers in Opbrengst in stap 2.

## 272. De thuisaccu telt mee in de cijfers

*Onderwerp: meten, data en analyse · Status: geldig*

7 november 2026, versie 0.146.0, stap 2 van de thuisaccu-ronde (besluit 271).

**Waarom.** SunArc rekende het verbruik als zon plus net, en zelf gebruikt als
opgewekt min terug. Met een accu telde laden dan als verbruik, en wat hij 's
avonds leverde telde nergens: overdag te veel, 's avonds te weinig, en de zon
per apparaat klopte niet. Wat het net kostte klopte wel.

**Wat.**

- **Nu:** het verbruik is zon plus net min wat de accu's samen laden (plus is
  laden, min is leveren). Het staat als `accuKw` bij de stromen van nu.
- **Opbrengst, per uur:** wat de accu laadt, komt eerst uit de zon die niet
  terugging, de rest van het net; wat hij levert, gebruikt het huis. Het
  verbruik is van het net plus de zon plus uit de accu, min wat erin ging. Het
  deel zon in wat eruit komt, is het deel zon in wat erin ging, over de periode.
  Eigen zon is direct van het dak plus dat deel van de accu. "Zelf gebruikt"
  bij de panelen blijft opgewekt min terug: ook wat de accu in ging, is van jou.
- **De tellers:** eerst de accu in het Energie-dashboard van Home Assistant
  (`stat_energy_to` is geladen, `stat_energy_from` geleverd), anders de
  sensoren voor totaal geladen en geleverd bij Energie › Thuisaccu. Ze worden
  niet bewaard, maar voor elke som opgehaald.
- **Op de pagina:** onder de panelen een regel met wat de accu laadde, waarvan
  uit de zon, en wat hij leverde; in Waar je stroom heen ging een bron Uit de
  accu en een bestemming Naar de accu, in ijsblauw.
- Zonder slimme meter rekent de accu niet mee: dan is niet te zeggen wat er
  terugging. Het net en de kosten veranderen niet.

**Bewust niet (nog).** De accu in de tekening van Thuis en in Opbrengst › Nu
volgt in stap 3; de regeling in stap 4. Het sluipverbruik met een accu
(besluit 192) blijft zoals het was.

## 273. De stromen van en naar de thuisaccu in de tekening en bij Nu

*Onderwerp: weergave · Status: geldig*

7 november 2026, versie 0.147.0, stap 3 van de thuisaccu-ronde (besluit 271).

**Waarom.** De tekening kon al lijnen van en naar de accu trekken (huis 3.0),
maar niemand gaf ze door. Besluit 270 liet ze bewust weg; nu het verbruik van
nu de accu kent (besluit 272), kunnen ze er eerlijk bij.

**Wat.**

- **Op Thuis:** laadt de accu, dan een lijn naar de accu, van de zon als die er
  is en anders van het net, in de kleur van die bron. Levert hij, dan een
  ijsblauwe lijn uit de accu naar het huis, of naar de kamer die op zon koelt.
  Een label bij de accu zegt hoeveel kW, met "de accu laadt" of "uit de accu".
- **Binnen in een kamer** komt de lijn uit de kast tegen de achterwand, over de
  vloer naar de voorgevel en langs de gevel naar beneden.
- **Opbrengst › Nu:** wat de accu laadt komt eerst uit de zon, de rest van het
  net, en staat rechts als Naar de accu; wat hij levert staat links als Uit de
  accu en verdeelt zich over de apparaten zoals de zon en het net.
- De dikte volgt het vermogen, zoals bij de andere stromen.

**Bewust niet (nog).** Een lijn tussen de accu en de auto: of de accu de auto
laadt, meet SunArc niet apart.

## 274. De regeling kijkt in de schaduw mee met de thuisaccu

*Onderwerp: kern en regeling · Status: geldig*

7 november 2026, versie 0.148.0, stap 4 van de thuisaccu-ronde (besluit 271).

**Waarom.** Laadt de accu met zon, dan ziet de netmeter niets terug en denkt
de regeling dat er geen zon over is. In de praktijk gaat de accu zo vóór
koelen en verwarmen op zon, terwijl besluit 85 eerst comfort en dan de accu
zegt. Ricardo koos: wat de accu met zon laadt, telt als zon over voor comfort,
maar eerst in de schaduw. De stekkers op zon schakelen echt op wat de regeling
zegt (besluit 267); dat echte besluit mag nog niet veranderen.

**Wat.**

- **Met zon:** de adapter rekent wat de accu's samen met zon laden: wat ze
  laden min wat er van het net komt, nooit meer dan de zon. Zonder zonmeting
  telt het niet (`withAccu`, `power.accuZonW`). De kern leest de zon zelf niet.
- **De schaduw:** vanaf 100 W rekent de kern het besluit nog eens met dat
  vermogen als zon over (het net zoveel lager), en zet in de uitleg wat hij dan
  anders zou doen: welke apparaten zouden koelen of verwarmen of aan blijven, en
  welke apparaten op zon zouden starten of stoken (`explanation.accu`). Het
  echte besluit, het budget en de commando's blijven precies zoals ze waren.
- **Zichtbaar** bij Apparaten, op de kaart van de accu: "Laadt 1,5 kW met zon.
  Telde dat als zon over, dan zette SunArc nu ook aan: …", of dat het niets
  uitmaakt. De uitleg gaat mee in het logboek, zodat later te zien is hoe vaak
  het iets had uitgemaakt.

**Bewust niet (nog).** Het echt laten tellen: dat is een keuze na een tijd in de
schaduw, net als stap B (besluit 64). Doorgeven aan de accu hoeveel er over is
(besluit 85): SunArc stuurt de accu niet.

## 275. Meer thuisaccu's samen, met hun maat en wat ze leverden

*Onderwerp: weergave · Status: geldig*

7 november 2026, versie 0.149.0, stap 5 van de thuisaccu-ronde (besluit 271).

**Waarom.** Het huis kende één accu: de eerste die paste. Een tweede viel weg.
En zonder de maat in kWh kon de app niet zeggen hoeveel erin zit of hoe lang hij
nog kan; weinig koppelingen geven die maat.

**Wat.**

- **Meer accu's:** elke accu die aan staat telt. Op Thuis en bij Apparaten één
  kaart samen ("2 batterijen"), met bij Apparaten per accu een regel met hoe vol
  hij is, wat hij doet en met hoeveel. Samen is het vermogen opgeteld, en de
  lading naar hun maat als elke maat bekend is, anders het gemiddelde
  (`opslag.batterij` samen, `opslag.batterijen` elk apart). Het verbruik van nu
  en Opbrengst telden ze al allemaal (besluit 272).
- **De maat:** bij Energie › Thuisaccu per accu, 1 tot 200 kWh, zoals bij de
  auto. Daarmee: hoeveel kWh erin zit, hoe laat hij vol is als hij laadt (bij
  dit vermogen, hooguit een dag vooruit), en hoe lang hij het huis nog voedt als
  hij levert (hooguit twee dagen). Het zinnetje bij Energie zegt de maat samen.
- **Wat hij leverde:** bij Wat je huis kan wat de accu deze maand aan het huis
  leverde, uit Opbrengst; met een stroomprijs ook wat het deel uit eigen zon
  vanaf 2027 ongeveer waard is, met de prijs van na het salderen zoals bij
  besluit 230. Tot 2027 levert een accu met salderen weinig op; dat zegt de app
  niet anders.

**Bewust niet (nog).** Een eigen pagina per accu, zoals de auto. De plek in de
tekening (besluit 270) geldt voor alle accu's samen.

## 276. Meldingen over de thuisaccu

*Onderwerp: weergave · Status: geldig*

7 november 2026, versie 0.150.0, stap 6 van de thuisaccu-ronde (besluit 271).

**Waarom.** De accu had geen enkele melding: niet als hij niets meer zei, niet
bij een fout, en niet als hij vol was terwijl de zon toch naar het net ging.
Die drie stonden in het onderzoek, en Ricardo koos alle voorstellen.

**Wat.**

- **Zegt niets meer:** de lading en het vermogen zeggen al een half uur niets;
  elke keer een eigen melding, weg zodra de lading weer binnenkomt.
- **Een fout:** een stand van de accu met error, fault, fout, storing of alarm
  (niet "no fault" of "ok"); weg als de fout weg is.
- **Vol met zon over:** op 99% of meer terwijl er minstens 500 W naar het net
  gaat, hooguit één keer per dag, zonder rode stip: een goed moment voor de
  wasmachine of de vaatwasser, met een tik naar Op zon.
- **Op de telefoon** horen ze bij Onderhoud: overdag, en alleen als de bewoner
  dat koos bij Jij. Bij de bel altijd.
- Een accu die even niets zegt, blijft herkend: de herkenning kijkt naar een
  sensor met de klasse batterij, ook zonder getal. Eerst viel hij dan weg, en
  kon er geen melding komen.

## 277. Easee met de hand, via de eigen dienst van Easee

*Onderwerp: visie en principes · Status: geldig*

8 november 2026, versie 0.151.0, de rest van stap 5 van [259]. Besluit 262
liet de eigen dienst van Easee open. De koppeling van Easee (HACS,
`nordicopen/easee_hass`) heeft geen getal om te zetten: de stroom staat in
sensoren die Home Assistant standaard uit zet, en zetten gaat via een dienst op
het apparaat. Ricardo koos pauzeren erbij en de levensduur van Easee als
vangnet.

*Besluit:*

- **Wat er door de deur mag** (`isLaadCall` in `client.ts`, zonder target, op
  één apparaat uit de lijst): `easee.set_charger_dynamic_limit` met precies
  `device_id`, `current` binnen het bereik en `time_to_live` van 0 tot 1080
  minuten; en `easee.action_command` met precies `device_id` en `pause` of
  `resume`. Verder niets: geen grens van de laadpaal of de groep, geen schema,
  geen herstart, geen toegang.
- **Alleen als de bewoner het toeliet**, zoals bij 262: de schakelaar "SunArc
  mag … bedienen" bij Energie, alleen in de add-on, niet met evcc in huis. Een
  Equalizer is geen laadpaal om te bedienen.
- **Het bereik:** 6 A tot de grens van de laadpaal uit de sensor
  `max_charger_limit`, en zonder die sensor tot 32 A (zo ver gaat de dienst);
  nooit boven wat er op de zekering past.
- **Het vangnet:** elke stroom gaat met een levensduur tot het eind, hooguit 18
  uur. Valt SunArc stil, dan gaat Easee zelf terug. Duurt het met de hand langer,
  dan zet SunArc hem een half uur voor het eind van de levensduur opnieuw, maar
  alleen als hij nog staat zoals de app hem zette.
- **Terug:** naar de stroom van daarvoor, zonder levensduur. Zegt Easee niet
  waar hij op stond (de sensor staat uit), dan stond hij op zijn grens, en dan
  gaat hij daarheen terug. Wie intussen zelf iets verzette, wint, maar dat ziet
  SunArc alleen met de sensor aan.
- **Pauzeren** gaat met `pause` en `resume`; of hij stilstaat zegt de auto,
  zoals bij een paar knoppen.
- **Versie 0.151.0.**

*Nog niet:* de stand van evcc, de balk van de dag in het blad, en de assistent.

---

## 278. De stand van evcc met de hand

*Onderwerp: visie en principes · Status: geldig*

8 november 2026, versie 0.152.0. Besluit 259 koos: met evcc in huis zet SunArc
de stand van evcc, niet de laadpaal zelf, zodat ze elkaar niet tegenwerken.
Besluit 262 liet dat open. Ricardo koos alle vier de standen.

*Besluit:*

- **Welke stand:** de keuzelijst van een laadpunt van evcc (HACS,
  `evcc_intg`) met de standen die evcc kent: `off`, `pv`, `minpv` en `now`
  (Uit, Zon, Min + zon, Snel), of `off`, `smart` en `now` als evcc een slimme
  stand heeft. Een andere keuzelijst van evcc (zoals de fasen) telt niet.
- **Welke auto:** is er één laadpunt, dan hoort hij bij elke auto; zijn het er
  meer, dan het laadpunt met de naam van de auto of de laadpaal erin. Anders
  geen, en dan blijft het in evcc zelf.
- **Wat er door de deur mag** (`isLaadCall` in `client.ts`):
  `select.select_option` op die keuzelijst, met precies `option` en alleen een
  stand die evcc kent. Een laadstroom of pauze gaat met evcc nog altijd niet
  door de deur.
- **Alleen als de bewoner het toeliet:** bij Energie › Auto en laadpaal per
  laadpunt "SunArc mag de stand van … zetten"; weg is nee. Alleen in de add-on.
- **Altijd met een eind**, zoals 262: een uur, tot een tijd, tot een % of tot de
  kabel eruit gaat, hooguit twee dagen. Daarna terug naar de stand van
  daarvoor, maar alleen als hij nog staat zoals de app hem zette: wie intussen
  in evcc zelf een stand koos, wint.
- **Het blad Laden** op de pagina Auto toont met evcc de stand in plaats van de
  stroom, met hoe lang en wat er daarna gebeurt.
- **Versie 0.152.0.**

*Nog niet:* de balk van de dag in het blad, en de assistent.

---

## 279. De balk van de dag in het blad Laden

*Onderwerp: weergave · Status: geldig*

8 november 2026, versie 0.153.0, de rest van stap 5 van [259] (schets Tel-Auto
`#dag` en `#dag-avond`, door Ricardo goedgekeurd).

*Besluit:*

- **Wat:** bij Hoe lang in het blad Laden de komende 24 uur per uur: boven de
  lijn de zon die naar verwachting over is voor de auto, onder de lijn de prijs
  per uur met de goedkoopste uren uit het advies in ijs, wit omrand de tijd met
  de hand tot het eind, en een vinkje waar de auto op zijn laadgrens is. Een
  tik op de balk kiest Tot het hele uur het dichtst bij de tik. Ook in het blad
  met de stand van evcc.
- **De zon is een schatting** (`laaddag.ts`): wat de panelen bij een heldere
  lucht leveren (`clearSkyW`, zonder het geleerde deel), maal het deel van de
  heldere lucht op de grond dat Open-Meteo dat uur verwacht, min het huis zonder
  de auto: ruwweg twee keer het sluipverbruik, minstens 300 W. Omgerekend naar
  ampère per fase. Daarom staat er "verwacht" bij.
- **Wat er niet is, staat er niet:** zonder ligging of verwachting geen zon,
  zonder prijs per uur geen prijzen, zonder allebei geen balk.
- **Op de wand** breder en lager getekend, met een kleiner getal en lagere
  knoppen, zodat het blad niet scrolt (besluit 104).
- **Versie 0.153.0.**

*Nog niet:* de assistent die laden met de hand doet.

---

## 280. Laden met de hand met een zin

*Onderwerp: visie en principes · Status: geldig*

8 november 2026, versie 0.154.0, het laatste stuk van stap 5 van [259].
Ricardo koos: alles wat het blad Laden kan, ook met een zin.

*Besluit:*

- **Wat de assistent verstaat** (`laadzin.ts`): een stroom ("laad de auto met
  10 ampère"), snel (de hoogste stroom die past), pauzeren, weer laden na een
  pauze met de hand, en terug naar de laadpaal of evcc; met evcc de stand
  (snel, op zon, min + zon, slim, laden uit). Met een eind: tot een tijd, tot
  een %, een uur, over een tijd, of anders tot de kabel eruit gaat. In het
  Nederlands en het Engels.
- **Door dezelfde deur:** de assistent maakt een stap voor `/api/laden`, en de
  pagina stuurt hem, met dezelfde inlog en dezelfde regels als het blad. Er
  komt geen nieuwe deur naar Home Assistant bij.
- **Alleen wat toegelaten is:** een auto waarvan de bewoner bij Energie toeliet
  dat SunArc de laadpaal of de stand van evcc mag bedienen; anders zegt het
  huis waar je dat aanzet. Alleen in de add-on, niet via Assist van Home
  Assistant (zoals bij licht en schermen).
- **Eerlijk:** buiten het bereik van de laadpaal of boven de zekering zegt het
  huis wat kan; op zon laden zonder evcc kiest de laadpaal zelf; met evcc gaat
  een stroom niet; bij meer auto's vraagt het welke. Een vraag ("hoe laat is de
  auto vol?") is geen opdracht.
- **"Doe maar terug"** zet het laden terug naar de laadpaal of evcc.
- **Versie 0.154.0.**

---

## 281. De airco springt niet bij tijdens voorverwarmen

*Onderwerp: kern en regeling · Status: geldig*

8 november 2026, versie 0.154.1. Gevonden bij het nalopen van de schaduw op de
NAS.

*Waarom:* in de week van 2 tot 8 november was de schaduw het voor 96,5% eens met
het oude systeem over de airco in de woonkamer. Bijna al het verschil zat elke
ochtend tussen 06:05 en ongeveer 06:40: heat-assist wilde de airco laten
bijspringen, op ongeveer 1 kW van het net, en het oude systeem liet hem uit. De
YAML-versie stopt de assist bewust buiten de dagstand (`hard_stop` als
`effectieve_modus != 'dag'`). Ricardo (8 november): de airco's hebben een piepje
dat niet uit kan, en daar wil hij om zes uur niet wakker van worden.

*Besluit:*

- **Voorverwarmen telt voor heat-assist als een rustige stand,** net als nacht,
  afwezig en vakantie. De ketel doet dan het voorverwarmen alleen; vanaf de
  dagstand springt de airco weer bij als de zone achterloopt.
- **Geen instelling.** Het oude systeem deed het zo, en een airco die in de
  ochtend aanslaat maakt in elk huis geluid in slaaptijd. Wie het anders wil,
  vraagt erom; dan komt er een schakelaar.
- **Pv-surplus blijft zoals het was:** op zon mag een airco ook tijdens
  voorverwarmen draaien, maar om zes uur is er geen zon.
- **Versie 0.154.1.**

*Nog niet:* in de app is voorverwarmen even warm als de dag (20°, "voorverwarmen
volgt de dag"), in het oude systeem 19°. Vanaf 9 november houdt het oude systeem
weer 19° aan, nadat de sync in Home Assistant de oude stand van de Nest niet
meer overneemt. Daardoor zal de Nest in de schaduw tijdens voorverwarmen een
graad verschillen. Of voorverwarmen een eigen temperatuur in de app krijgt, is
nog niet gekozen. *Achteraf:* dat kreeg het dezelfde dag, in besluit 282.

---

## 282. Voorverwarmen krijgt een eigen temperatuur, bij Dagdelen

*Onderwerp: weergave · Status: geldig*

8 november 2026, versie 0.155.0. Volgt op besluit 281; Ricardo: "ja doe maar".

*Waarom:* in de app volgde voorverwarmen de dag (besluit 130): de kamer werd
's ochtends al net zo warm als overdag. Het oude systeem heeft een eigen
temperatuur voor voorverwarmen, in dit huis 19° tegen 20° overdag. Zonder die
keuze in de app verschilt de schaduw daar elke ochtend, en na stap B zou de
Nest om zes uur een graad hoger gaan.

*Besluit:*

- **Een eigen dagdeel in comfort:** `voorverwarmen` naast dag, nacht, afwezig
  en vakantie, alleen verwarmen. Koelen tijdens voorverwarmen weigert de dienst.
- **Zonder eigen getal volgt het de dag,** zoals voorheen. Een `comfort.json`
  van voor deze versie verandert dus niet. Het eigen comfort van een bewoner
  (besluit 147) zet voorverwarmen niet zelf en volgt altijd zijn dag.
- **Bij Dagdelen, niet in de kamer.** Een derde balk in het kamervak paste op de
  wand niet (94 pixels te veel, en de wand scrolt nooit, besluit 104). Bij
  Dagdelen staat de tijd van voorverwarmen al, en daar was ruimte: onder de
  balk van de dag per kamer die kan verwarmen een − en + en Niet.
- **De standaard** (besluit 204) is 19° bij voorverwarmen, zoals
  `STANDAARD_WARM` al zei; terug naar standaard zet het ook zo.
- **Versie 0.155.0.**

---

## 283. Bijspringen per kamer, bij Regeling › Klimaat

*Onderwerp: kern en regeling · Status: geldig*

8 november 2026, versie 0.156.0. Ricardo: de knop voor de airco-assist "zit
volgens mij nog niet in de app", het laatste wat ontbrak; gekozen: bij Regeling
per kamer.

*Waarom:* heat-assist stond altijd aan, met vaste drempels in de code (5
minuten stoken, 0,5° te koud). Het oude systeem had er een schakelaar voor
(`input_boolean.airco_toestaan`) en eigen getallen
(`input_number.airco_assist_start_na_min` 5, `airco_assist_delta_min` 0,3). In
de app was het niet te zien en niet te kiezen, en de schaduw sprong later bij
dan het oude systeem.

*Besluit:*

- **Per zone in de configuratie:** `heatAssist` met `enabled`,
  `startDelayMinutes` en `minShortfallC`. Weg is aan, met de standaard van
  heat-assist (5 minuten, 0,5°, besluit 204). Heat-assist leest het per zone.
- **In de app bij Regeling › Klimaat,** onder een kamer met een hoofdverwarming
  en een airco die kan verwarmen: "Bijspringen als de verwarming het niet
  bijhoudt", met een schakelaar, en als die aan staat na hoeveel minuten stoken
  (1 tot 30) en vanaf hoeveel graden te koud (0,1 tot 2, in tienden). Niet bij
  Comfort in de kamer: daar is op de wand geen ruimte (besluit 282).
- **Bewaard in `comfort.json`** als `bijspringen` per zone, van het huis.
  Bewaren bij Comfort laat het staan, en een kamer wordt er geen comfort uit de
  app door: de helpers van het oude systeem blijven voor die kamer gelden.
- **Wie mag:** de beheerder, net als de rest van Regeling (`/api/bijspringen`).
- **Versie 0.156.0.**

*Voor dit huis:* op de NAS staat de woonkamer op aan, 5 minuten en 0,3°, zoals
het oude systeem.

---

## 284. Het stroombeeld noemt elk apparaat; bij Jaar hele euro's

*Onderwerp: weergave · Status: geldig*

8 november 2026, versie 0.156.1. Ricardo: de airco's en slimme stekkers stonden
bij Opbrengst alleen bij Jaar, niet bij Nu, Dag, Week en Maand; en bij Jaar
viel het bedrag buiten zijn vak.

*Waarom:* het stroombeeld (besluit 255) zette alles onder de 2% samen onder
Overig. Over een jaar haalde de airco in de woonkamer 11%, deze maand 0,6 van
106 kWh: dan stond hij er niet met zijn naam. De dienst gaf de apparaten wel
mee; alleen het beeld liet ze weg. Bij Nu is het anders: daar staan de
apparaten die op dat moment minstens 30 W vragen, en dat blijft zo.

*Besluit:*

- **Elk apparaat met een eigen meter met zijn naam,** hoe klein ook. Pas boven
  de zes gaan de kleinste samen onder Overig (de vijf grootste blijven), zodat
  het beeld op de wand leesbaar blijft.
- **Bij Jaar hele euro's,** overal op de pagina: € 1.735 in plaats van
  € 1.734,56. Bij de kortere periodes blijven de centen.
- **De paginatests van de thuisaccu** krijgen geen live updates meer: die
  brachten de echte stand en overschreven wat de test nabootste, waardoor de
  controle in CI sinds 0.155.0 telkens op een andere accutest viel.
- **Versie 0.156.1.**

---

## 285. Een geplande scène noemt zijn kamer en lampen

*Onderwerp: weergave · Status: geldig*

8 november 2026, versie 0.156.2. Ricardo: bij een scène in een vaste taak zie
je niet meer om welke lamp het gaat.

*Waarom:* een taak bewaart alleen zijn naam, "Scène Nachtlampje". Hue haalt de
naam van de groep van de scène af (besluit 100), dus de kamer staat er niet in.
Bij Hoe koos je de scène bij de lampen van een kamer; daarna was dat weg.

*Besluit:*

- **De dienst zoekt het op bij het lezen,** niet bij het bewaren: bij elke
  geplande taak met een scène geeft `/api/te-doen` de kamer en de lampen mee
  (`scenes`). Zo hebben ook taken van voor deze versie het, en een hernoemde
  lamp klopt meteen. Het huis wordt alleen gelezen als er een scène gepland
  staat.
- **De lampen zijn die van zijn Hue-groep,** waar ze ook staan. Een scène van
  Home Assistant zelf noemt zijn lampen niet in het huis; die krijgt alleen
  zijn kamer.
- **In de lijst** bij Vast en gepland en Te doen de kamer achter de naam
  ("Scène Nachtlampje · Slaapkamer"), niet als de kamer al in de naam staat.
  Op de telefoon mag de naam dan over twee regels.
- **In Aanpassen** onder Wat de kamer met de lampen: "Slaapkamer: Nachtkastje
  links en Nachtkastje rechts", boven de vier lampen het aantal.
- **De stand op Thuis** zei "Automatisch" als Home Assistant voorverwarmen had
  gekozen; nu zegt hij Voorverwarmen.
- **Versie 0.156.2.**

---

## 286. De stand van het huis zegt wat er meespeelt

*Onderwerp: weergave · Status: geldig*

8 november 2026, versie 0.157.0. Ricardo: "zoek uit voor de dagdelen en
standen wat thuis allemaal kan melden"; daarna de schetsen Wand-Thuis-Stand en
Tel-Thuis-Stand, met zijn keuzes.

*Waarom:* Thuis zei alleen "Automatisch", of de stand die in Home Assistant
gekozen was. Wat de regeling verder wist, stond nergens: dat de airco
bijspringt, dat iets met de hand gaat, dat het huis vanzelf op Afwezig ging, of
dat het na 22:00 nog Dag is omdat er licht brandt. Op de telefoon stond de stand
er alleen als hij afweek, dus daar was het blad meestal niet te openen.

*Besluit:*

- **De dienst zegt het** (`stand-nu.ts`, in `api/state` als `bewoner.stand`):
  de stand, wat er meespeelt in een korte en een lange vorm, het blad, en de
  dag als balk. Nederlands en Engels, met tests. De pagina tekent alleen.
- **Vier meldingen, één tegelijk in de knop, het belangrijkste eerst:** met de
  hand (uit de app, of een apparaat dat iemand zelf bediende, zoals de Nest met
  zijn timer), bijspringen (de regel heat-assist zet een airco aan), vakantie
  en afwezig (vanzelf: niemand thuis; of gekozen), en nog Dag door licht. Het
  blad noemt ze allemaal, met tot of sinds wanneer.
- **Op de wand de knop rechtsboven** met de melding erin: "Dag · de airco
  springt bij", met een stip in de kleur ervan. **Op de telefoon een regel naast
  de begroeting**, altijd: zonder melding "Dag tot 22:00".
- **Het blad:** links de stand van nu met de dag als balk (de dagdelen met de
  graden van de kamer waar het om gaat, nu als streep, afwezig en vakantie de
  hele dag hetzelfde, een verlengde dag gestreept) en wat er meespeelt; rechts
  de standen zoals eerst. Op de telefoon onder elkaar.
- **In de schaduw "zou bijspringen"**, tenzij de airco echt al verwarmt
  (besluit 124).
- **"Sinds" alleen als de dienst het begin zag.** Speelde iets al toen de dienst
  begon te kijken (na een herstart), dan staat er geen tijd.
- **Versie 0.157.0.**

*Nog niet:* "Handmatig koelen" in Home Assistant heet nog gewoon Handmatig, en
vakantie heeft geen einddatum (Home Assistant kent er geen). *Achteraf:* allebei
dezelfde dag, in besluit 287.

---

## 287. Handmatig koelen en vakantie bij de stand

*Onderwerp: weergave · Status: geldig*

8 november 2026, versie 0.157.1. Volgt op besluit 286; Ricardo: "kunnen we die
laatste 2 punten die je noemt nog toevoegen?"

*Waarom:* zette "Handmatig koelen" bij de koelstrategie in Home Assistant het
huis op Handmatig, dan zei Thuis alleen "Handmatig, gekozen in Home Assistant",
alsof iemand de stand zelf koos. En bij vakantie stond niet tot of sinds wanneer.

*Besluit:*

- **Handmatig door een knop** (`mode.handsOffWhen`): de stand zegt welke knop
  het is en sinds wanneer, uit Home Assistant. Bij koelen "Handmatig · koelen
  met de hand", in het blad "In Home Assistant staat "Koel strategie" op
  "Handmatig koelen". Zolang regelt het huis niets." Een andere knop met zijn
  eigen stand. Gewoon Handmatig gekozen blijft "gekozen in Home Assistant".
- **Vakantie zegt sinds wanneer:** "Vakantie · sinds di 3 nov", of vandaag de
  klok. Home Assistant kent geen einddatum (dit huis heeft er geen datumveld
  voor). Een eind kiezen in SunArc kan pas als SunArc de stand mag zetten
  (stap B).
- **Hoe:** de dienst leest de stand, de naam en sinds wanneer van een entiteit
  uit de toestanden die hij al bijhoudt (`toestand`). Alleen lezen. Dit "sinds"
  komt uit Home Assistant, dus het klopt ook na een herstart.
- **Versie 0.157.1.**

---

## 288. Je huis op maat: vorm, etages, kamers als vakken en de plek van apparaten

*Onderwerp: weergave · Status: geldig*

8 november 2026, stap 1 (nog geen versie). Ricardo: "we gaan je huis beter
ontwerpen, ook ter voorbereiding om straks hetzelfde principe om de kaart
omtrek of 3d BAG op het huisontwerp toe te passen"; daarna de schets
Wand-Huis-Ontwerp (standen vorm, zonder, etages, kamers, lijnen, hal,
apparaten) en zijn keuzes: "laten we het zo bouwen".

*Waarom:* een kamer had in de app geen vorm en geen plek, alleen een etage en
een volgorde; het poppenhuis zet de kamers daarom op een rij. De gebouwen bij
Daken en panelen hebben wel een omtrek in meters. Zonder vorm per kamer kan het
huis op Thuis nooit op echte maat getekend worden.

*Besluit:*

- **Kamers en indeling wordt de groep Je huis**, met vier delen die op elkaar
  bouwen: Huisontwerp (de gebouwen van boven), Etages (het huis opzij, met
  hoogtes), Kamers (per etage van boven) en Apparaten indelen (op de
  plattegrond, met een plek). Buiten en Verborgen blijven. De etages zijn
  geen losse delen meer: bij Kamers kies je de etage, en een tik op een kamer
  opent het bekende blad met Kamer en Verwarmen en koelen.
- **Eén set gebouwen voor Daken en panelen en Huisontwerp.** Wat je op de ene
  plek vindt of verschuift, staat meteen op de andere. De plattegrond en de
  3D-kaart vullen elkaar aan: de omtrek uit de ene, hoogte en dak uit de
  andere. Zonder kaart: woningtype, dakvorm en maten als geschat blok, de
  helling uit de meting van de panelen. Zelf tekenen kan altijd, met blokken.
- **Kamers zijn vakken.** Elk vak deel je met één lijn in tweeën, dwars of
  overlangs, dus de kamers sluiten altijd op elkaar aan. Vakken met dezelfde
  kamer zijn één ruimte, zonder muur ertussen: een woonkamer kan als een L of U
  om een hal heen lopen ("Ruimte erin"). Een vak mag een eigen naam hebben
  zonder kamer in Home Assistant (toilet, overloop). Je begint met een
  indeling die past bij je kamers, of zet de lijnen zelf.
- **Zones zijn een lijn in een kamer,** te verschuiven; geen muur, de kamer
  houdt één temperatuur.
- **Een apparaat krijgt een plek in zijn kamer.** Zonder plek kiest de
  tekening er een.
- **Stap 1, de opslag** (`huisvorm.ts`): in de indeling `plattegrond` (per
  etage, per gebouw een boom van vakken, in meters langs de assen van het
  gebouw: u langs de voorgevel, v naar achter), `etageMaten` (hoogte en op
  welke gebouwen), per kamer `zoneAs` en `zoneGrenzen`, per apparaat `plek`;
  bij een gebouw `hoogteGoot`, `hoogteNok` en `lagen`. Een kamer die
  verdwijnt of verhuist laat zijn vak leeg, zonder het bewaren te blokkeren.
- **Bouwvolgorde:** 1 opslag, 2 de groep Je huis, 3 Huisontwerp, 4 Etages,
  5 Kamers, 6 Apparaten met hun plek. Elke stap een versie op beta; samen naar
  main als Je huis af is. Het huis op Thuis op echte maat is daarna een eigen
  ronde.
- **Stap 2, versie 0.158.0:** de groep heet Je huis, met Kamers (de etages
  als balk bovenin, met + Etage), Apparaten indelen, en rond het huis Buiten
  en Verborgen. Oude adressen met een kamer of etage openen Kamers op die
  etage. Een apparaat slepen naar een etage bovenin opent die etage.
- **Stap 3, versie 0.159.0:** Huisontwerp bovenaan Je huis: de tekening van
  boven en de gebouwen van Daken en panelen (`dakvlakken.vorm` met `huis`),
  met wat kan bij jouw huis, het woningtype, en per gebouw dak, maat en hoogte
  (goot, nok, bouwlagen; geschat tot de bewoner of de 3D-kaart het zegt). 3D
  BAG geeft de hoogte uit `b3_h_dak_min`, `b3_h_dak_max`, `b3_h_maaiveld` en
  `b3_bouwlagen`. Bewaren gaat langs de nieuwe deur `api/huisvorm`, die alleen
  de daken bewaart: de panelen, zekering en prijzen blijven staan. Het slepen,
  de kaart en het venster staan in `dakbediening.js`, de opmaak in `daken.css`
  (eerst in energie.html); Energie gebruikt de bediening nog uit eigen code.
- **Stap 4, versie 0.160.0:** Etages na Huisontwerp: het huis opzij
  (`frontend/kit/huisvorm.js`, `doorsnede`), met de etages op hun hoogte, de
  etage onder het schuine dak tot de nok met het deel onder 1,5 meter
  gearceerd, een kelder onder de grond en de uitbouw achter. Goot en nok komen
  van het hoofdhuis als ze niet geschat zijn, anders uit de etages; een etage
  is 2,8 meter (een kelder 2,4) tot de bewoner het verandert. Een laag tik je
  aan in de tekening of de lijst; daar de naam, de hoogte, het schuine dak, op
  welke gebouwen hij ligt (de begane grond standaard op huis en uitbouw), en
  hoger, lager en + Etage. Zijn de bouwlagen niet geschat, dan zegt een regel
  of ze kloppen met het aantal etages boven de grond.
- **Stap 5, versie 0.161.0:** Kamers toont de etage van boven, op de maat
  van de gebouwen (`huisvorm.plattegrond` in de kit, de gebouwen in de assen
  van het hoofdhuis), met de kamers als vakken. Zolang er niets bewaard is,
  staat er een voorstel uit de kamers; Kies een indeling geeft naast elkaar,
  voor en achter, hal opzij en gang in het midden (de keuken in de uitbouw,
  een garage in de garage). Een vak tik je aan: kamer, eigen naam of leeg,
  dwars of overlangs delen, de lijn ervoor schuiven (ook slepen in de
  tekening, per 10 cm), een ruimte erin tegen een muur (2,4 bij 2,6 meter,
  de rest blijft de kamer eromheen), samenvoegen met een leeg of los buurvak.
  Kamers zonder plek staan bovenaan om in een vak te zetten. Zones zet je in
  de tekening; elke lijn schuift. Een apparaat sleep je naar een vak met een
  kamer. Zonder tekening van boven blijft het poppenhuis.
- **Stap 6, versie 0.162.0:** Apparaten indelen toont de plattegrond met de
  etagebalk, en elk apparaat als rondje met zijn icoon: op zijn bewaarde plek,
  of anders langs de achterwand van het grootste vak van zijn kamer. Een
  rondje of een apparaat uit de lijst sleep je naar een vak met een kamer:
  dan bewaart de pagina de kamer én de plek (`plek` in meters in het
  gebouw), en als de kamer zones in de tekening heeft ook de zone die daar
  ligt. Naar een andere kamer zonder plek valt de oude plek weg. Tik op een
  rondje opent het apparaat. Zonder tekening van boven blijft de lijst.
  Hiermee is Je huis af (stap 1 tot 6); het huis op Thuis op echte maat is de
  volgende ronde.
- **Het huis op Thuis op echte maat, gepauzeerd (8 november 2026).** Plan met
  Ricardo's keuzes: opengewerkt met lage binnenmuren, vanaf de straat schuin
  van rechtsvoor, in huis.js (het eiland en de rest blijven), eerst een
  schets. Gedaan: de rekenkern en tekenmotor `frontend/kit/huis3d.js` met
  tests, en de schets Wand-Huis-Maat (het voorbeeldhuis, `#jouw`, `#avond`).
  De app gebruikt het nog niet. Open bij de schets: de vloeren erboven dekken
  de kamers achterin, de namen van boven zweven in de zolder, de panelen en
  het eiland ontbreken. Ricardo: "voorlopig wil ik dit allemaal even
  pauzeren". Verder bij stap 3 (het huis op maat in huis.js) als hij het zegt.
- **Teruggedraaid op beta, versie 0.163.0 (9 november 2026).** Ricardo wil Je
  huis nog niet mee naar main. Beta is één lijn, dus alles van Je huis (stap 1
  tot 6 en het huis in 3D) staat op de branch `je-huis` (tot en met 697f36a)
  en is op beta teruggedraaid met één commit: Kamers en indeling werkt weer
  zoals in 0.157.1. De schets Wand-Huis-Ontwerp en dit besluit blijven op
  beta. Wat op de NAS in Je huis was ingevuld (vakken, etagehoogtes, de
  hoogte van gebouwen) valt bij de volgende keer bewaren weg. Terugzetten:
  de branch `je-huis` samenvoegen met beta, of de terugdraai-commit zelf
  terugdraaien, en dan de versie ophogen.

---

## 289. Helpen bij de cv: los van de kamer, en de airco draait door tot zijn kamer warm is

*Onderwerp: kern en regeling · Status: geldig*

8 november 2026, nog geen versie: gekozen, nog niet geschetst of gebouwd.
Ricardo: "de verwarmings assistant ben ik nog niet tevreden over. dit staat nu
bij woonkamer maar zolder niet", en later: "uiteindelijk moet de regeling kunnen
bepalen of het efficienter is om de airco mee te laten draaien", "we hoeven niet
perse het oude systeem te kopieren, het mag ook beter als dat kan". Zijn keuzes
staan hieronder.

*Waarom:*

- **Zolder kan nooit helpen.** Bijspringen (besluit 283) werkt per zone, en
  alleen in een zone met een hoofdverwarming én een airco. Zolder heeft alleen
  `ac-zolder`, dus de instelling staat er niet en de regeling slaat zolder over.
  In de schaduw stond zolder op 7 november om zes uur op 17,7° bij een doel van
  19,5°, en er gebeurde niets. Het oude systeem liet de zolder-airco wél
  meedoen zolang de assist liep, met een eigen grens (aan onder 18°, uit boven
  18,5°). De app is dat bij de overstap kwijtgeraakt.
- **Elke beurt is te kort.** In het schaduwlogboek van 1 tot 8 november sprong
  de woonkamer-airco 1 tot 3 keer per dag bij, steeds 15 tot 22 minuten, meestal
  precies de kortste beurt (`minRunMinutes` 15). Elke beurt eindigde omdat de
  ketel stopte, terwijl de kamer nog 0,4 tot 0,9° onder het doel van 20° zat. Na
  de beurt staat de airco 5 minuten op standby en gaat dan uit, tot de ketel
  weer aanslaat. Het aantal starts valt mee, maar een warmtepomp die steeds
  zijn kortste beurt maakt, verliest bij elke start. Op 8 november schoot de
  kamer juist door, naar 20,9°. De echte airco's stonden die week uit, dus hoe
  vaak ze zelf aan en uit gaan (de compressor) is nog niet gemeten.
- **Met deze prijzen is de airco bijna altijd goedkoper dan gas.** Gas kost
  € 1,37 per m³, en een ketel haalt ongeveer 8,8 kWh warmte uit een m³: zo'n
  16 ct per kWh warmte. Stroom kost € 0,27. Een airco geeft ongeveer 3,5 kWh
  warmte per kWh stroom bij 7° buiten (8 ct), 2,8 bij 0° (10 ct) en 2,2 bij −7°
  (12 ct). Gelijk is het pas bij 1,75, ongeveer −15° buiten. Zon maakt het tot
  2027 niet goedkoper, want met salderen is een kWh van de panelen evenveel
  waard als een kWh van het net. De winst zit dus vooral in het vermijden van
  korte beurten, niet in het kiezen van het uur.
- **De airco in de kamer van de Nest werkt op de ketel terug.** Verwarmt hij de
  woonkamer, dan stopt de Nest eerder, en krijgen de radiatoren in de andere
  kamers minder. Daarom blijft de ketel de basis (zie hieronder) en is "de
  airco eerst" een latere stap.
- **Wat er al is en goed is.** Op zon is er dezelfde stabilisatie als in het
  oude systeem: starten vanaf 1.000 W over, doordraaien vanaf 600 W, stoppen
  boven 50 W van het net, en 5 minuten rust na elke schakeling, zodat nooit twee
  airco's tegelijk starten (`power.stabilisationMinutes`). Bijspringen valt daar
  ook onder. De piep (besluit 281) geldt al voor elke airco: bijspringen start
  niets in nacht, afwezig, vakantie en voorverwarmen, dus ook niet op zolder.

*Besluit:*

- **Een eigen blok "Helpen bij de cv" bij Regeling › Klimaat,** met elke airco
  die kan verwarmen, per airco aan of uit. Het blok onder de woonkamer vervalt.
  Een helper hoort niet meer bij de zone van de cv-thermostaat: hij helpt de
  hoofdverwarming van het huis.
- **De ketel blijft de basis; de airco helpt, slimmer.** Starten zoals nu: de
  ketel stookt al een paar minuten en de kamer van die airco is te koud. Daarbij
  komt dat de airco goedkoper moet zijn dan de ketel, op dat moment, met de prijs
  van stroom en gas en de buitentemperatuur.
- **Elke airco kijkt naar zijn eigen kamer.** De zolder-airco naar zolder, de
  woonkamer-airco naar de woonkamer.
- **Stoppen als zijn eigen kamer warm is,** niet als de ketel stopt.
- **De pomp sparen: minstens 30 minuten aan, daarna minstens 15 minuten uit**
  (nu 15 en 5).
- **Rekenen: eerst een tabel per buitentemperatuur, later leren.** Het
  thermisch model meet al hoe snel een airco zijn kamer verwarmt (woonkamer
  ongeveer 1° per uur, besluit 231). Met de stroommeter van de airco
  (`sensor.air_conditioning_*_energy_current`) wordt dat later de warmte per kWh
  van dit huis in plaats van de tabel.
- **Zichtbaar op twee plekken.** Bij de instelling een regel per airco: hoe
  vaak en hoe lang hij vandaag hielp, en wat warmte van de airco kost tegen de
  ketel ("Airco 9 ct per kWh warmte, ketel 16 ct"). Alleen oranje als hij
  pendelt. Bij het apparaat een dagbalk met wanneer de ketel stookte en wanneer
  de airco hielp. Geen melding op de telefoon.

*Nog uit te werken in de schets:* de ingestelde temperatuur van de airco
bijsturen met het verschil tussen zijn eigen meter en die in de kamer, zodat hij
rustig doordraait en zichzelf niet steeds uitzet. Met de stroommeter is te zien
of dat lukt. Verder: hoe het blok eruitziet op wand en telefoon, en wat er
gebeurt met de drempels per kamer uit `comfort.json` (`bijspringen`, besluit
283). De airco's echt sturen kan pas in stap B (de schrijfgrens); tot dan is
het alleen in de schaduw te zien.

---

## 290. Een stekker op zon met één schakelaar, en op zon gaat meteen in

*Onderwerp: visie en principes · Status: geldig*

10 november 2026, na 0.157.1 op de Pi bekeken. De bewoner zag twee dingen bij de
stekker van het tuinhuis. De kaart zei "Wacht op zon" terwijl beide schakelaars
bij Regeling › Op zon uit stonden. En onder de stekker stonden twee
schakelaars voor zon ("op zon" en "SunArc mag hem aan- en uitzetten"), wat
dubbel leek. Gekozen uit twee vragen met opties, steeds de aanbevolen.

*Besluit:*

- **Op zon gaat meteen in.** Na het bewaren bij Regeling › Op zon rekent de
  regeling met wat er nu op zon staat, zonder herstart: de antwoorden waarmee
  de dienst draait krijgen het op zon van nu (`metOpZonVanNu`), en de regeling
  neemt de configuratie over zoals bij comfort en meten met ([138]). De
  zekering, de stroommeters, de netmeter en de omvormers blijven wachten op
  een herstart. Neemt de regeling het niet over, dan blijft het zoals het was
  en zegt de pagina "Na de volgende start van SunArc".
- **Waarom het "Wacht op zon" zei:** een stekker die je van zon haalde, stond
  tot de volgende start nog in de configuratie. Dat is hiermee weg.
- **Van zon gehaald, dan gaat uit wat SunArc aanzette**, ook nu hij niet meer
  in het besluit staat ([267] keek alleen naar wat het besluit noemde).
- **Eén schakelaar per stekker** bij Regeling › Op zon. Op zon is zelf de
  toestemming: SunArc zet hem dan echt aan en uit, met de hand en op tijden
  mag dan ook. De aparte schakelaar "SunArc mag hem aan- en uitzetten" ([265])
  is weg; meekijken zonder schakelen bestaat voor een stekker niet meer.
- **Met de hand toestaan in het blad van de stekker**, met **Toestaan** in
  plaats van "Naar Regeling", en zonder op zon kan het daar ook weer weg. Het
  is dezelfde toestemming (`bedienen` bij de aansluiting); Regeling stuurt
  hem niet meer mee, zodat een open pagina hem niet terugzet. De deur naar
  Home Assistant blijft dezelfde ([265], [267]): `switch.turn_on` en
  `turn_off` op een stekker die mag.
- **De opslag van klaar voor en klaar om** bestaat nu altijd als er een
  logmap is, en volgt de configuratie van nu, zodat een apparaat dat er
  zonder herstart bij komt ze ook heeft.
- **Een komma in kW:** Node in de add-on (Alpine) kent alleen Engelse
  getallen, en gaf "0.8 kW". De stekker, de boiler en de panelen zetten de
  komma nu zelf.
- **Versie 0.164.0.**

---

## 291. Een radiatorknop of een gasketel helpt niet op zon

*Onderwerp: kern en regeling · Status: geldig*

11 november 2026, versie 0.165.0. Ricardo: "kijk ook naar de radiatoren met
een slimme knop op cv met gas. deze kunnen niet helpen met de zon".

*Besluit:*

- **Bij Inrichten › Klimaat, bij Wat kan elk apparaat en bij Indeling** staat
  bij een radiatorknop geen "op zon" meer, en ook niet bij de thermostaat van
  de cv-ketel, behalve bij een warmtepomp. Een radiatorknop zet alleen een klep
  open; de warmte komt van de ketel, dus van gas. Een airco en een elektrische
  verwarming houden de keuze (`huismodel.kanOpZon`).
- **Stond het er al,** dan blijft de keuze zichtbaar, zodat je hem kunt
  terugzetten. De dienst sloeg "op zon" zonder vermogen al over ([138]).
- **Helpen bij de cv** ([292]) telt alleen airco's: een radiatorknop helpt de
  ketel niet.

---

## 292. Helpen bij de cv gebouwd: elke airco voor zijn eigen kamer

*Onderwerp: kern en regeling · Status: geldig*

11 november 2026, versie 0.165.0: [289] gebouwd, met de schets Wand-Helpen-Cv.
Ricardo: "ga hierna verder met helpen met cv".

*Besluit:*

- **In de configuratie `cvHelp`,** voor het hele huis: de thermostaten van de
  ketel (`boilerIds`), na hoeveel minuten stoken, vanaf hoeveel graden te koud,
  minstens 30 minuten aan en 15 uit, welke airco's niet helpen (`off`), en de
  prijzen van gas en stroom. De app zet het erin (`withCvHelp` in
  `web/helpen.ts`) zodra er een ketel is en een airco die kan verwarmen. Zonder
  `cvHelp` blijft bijspringen per zone ([283]) zoals het was.
- **De ketel** is de thermostaat die bij Energie › Verwarming gekozen is, en
  anders de hoofdverwarming in een kamer waar een airco helpt (de Nest). Een
  thermostaat in de badkamer telt dus niet.
- **De regel (heat-assist):** elke airco met de rol assist die kan verwarmen,
  kijkt naar zijn eigen zone. Hij begint als de ketel al zo lang stookt, zijn
  kamer zoveel te koud is en hij goedkoper is dan de ketel. Hij gaat door tot
  zijn kamer op temperatuur is, ook als de ketel al stopte, en eenmaal aan
  minstens 30 minuten; daarna rust hij 15 minuten. Niet in nacht, afwezig,
  vakantie en voorverwarmen ([281]). De zolder-airco helpt dus nu ook.
- **Goedkoper:** gas ÷ 8,8 kWh warmte per m³ tegen stroom ÷ wat een airco per
  kWh geeft, uit een tabel per buitentemperatuur (−15° 1,75; −7° 2,2; 0° 2,8;
  7° 3,5; 15° 4,2, met rechte lijnen ertussen). Zonder prijzen of
  buitentemperatuur vergelijkt hij niet en helpt hij zoals eerder. Bij een
  warmtepomp of stadsverwarming vergelijkt hij niet met gas. Een prijs per uur
  telt met de prijs van nu. Dat de regel de buitentemperatuur leest, is nieuw
  voor de kern ([30]).
- **Bij Regeling een eigen deel "Helpen bij de cv",** tussen Klimaat en
  Apparaten op zon: wat warmte van de airco en van de ketel kost, met wat nu
  goedkoper is en bij welke buitentemperatuur ze gelijk zijn; per airco zijn
  eigen kamer met de temperatuur en het doel, aan of uit, wat hij nu doet en
  hoe vaak en hoe lang hij vandaag hielp; en "Zo gaat het" met de stappers
  voor de minuten en de graden. Waarvoor is dit? geeft de rekensom. Bewaard in
  `comfort.json` als `helpen` (`/api/helpen`, de beheerder). Wat bij
  bijspringen per kamer stond, neemt het over.
- **Bij Klimaat** vervalt het blok onder de woonkamer; er komt een rij naar
  Helpen bij de cv.
- **Meteen in:** andere prijzen bij Energie of een andere thermostaat van de
  ketel gaan zonder herstart mee, net als bij het starten.
- **Vandaag** telt de dienst in het geheugen, per besluit; na een herstart
  begint de dag opnieuw.
- **Nog niet:** de ingestelde temperatuur van de airco bijsturen met het
  verschil tussen zijn eigen meter en de kamer (doordraaien), de dagbalk in het
  blad van de airco, en leren met de stroommeter van de airco. De airco's echt
  sturen blijft stap B: tot dan is het de schaduw.

---

## 293. Apparaten in soorten, een eigen scherm Toevoegen, en schakelaars

*Onderwerp: weergave · Status: geldig*

11 november 2026, schets Wand-Apparaten-Soorten en Wand-Apparaat-Toevoegen
(met de telefoon), na de meldingen 157 (Shelly 1 mini), 160 (NexBlue via
Modbus) en 161 (klik-aan-klik-uit via RFXCOM). Ricardo: "het gaat vooral om
apparaat ondersteuning", "ik wil meer overzicht in de zin van categorieën",
"om schakelaars te ondersteunen is een heel nieuw apparaattype". Zijn keuzes
staan hieronder.

*Waarom:*

- **Waarom ze ontbreken.** Een schakelaar telt nu alleen als stekker als hij zo
  heet of zelf meet (`findPlugs`): een Shelly 1 mini en een klik-aan-klik-uit
  (RFXCOM maakt van een gewone ontvanger een `switch.`, zonder ruimte, zonder
  meter, met een naam als "AC 0x01a2b3c4:1") vallen af. Een apparaat met meer
  schakelaars ook, zoals een IR-afstandsbediening (HOBEIAN ZG-IR01, zes
  knoppen). Een laadpaal via Modbus heeft in Home Assistant geen apparaat,
  alleen losse sensoren, en SunArc zoekt per apparaat.
- **Niet alles is een apparaat.** In het eigen huis staan 48 schakelaars zonder
  vaste rol: de meeste zijn instellingen of software (Adaptive Lighting,
  AdGuard, de NAS, de router, het kinderslot van de droger).

*Besluit:*

- **Apparaten in soorten:** Klimaat, Licht, Warm water en bad, Witgoed, Auto
  en laden, Thuisaccu, Stekkers en Schakelaars. Een rij bovenaan springt naar
  een soort. Kleine soorten delen een rij. Deze pagina mag op de wand scrollen
  (een uitzondering op [104]): anders past het alleen met een pagina per soort.
- **Licht op Apparaten:** alle lampen, per kamer, om snel te bedienen. Een lamp
  achter een Shelly of klik-aan-klik-uit is daar gewoon één lamp, met "via".
  Lampen zonder kamer staan samen onder "Zonder kamer". Een knop zoals een Hue
  dimmer is geen apparaat en staat nergens.
- **Stekkers en Schakelaars** zijn eigen soorten. Een schakelaar is een relais
  in de muur: je kiest wat hij aanzet. Een lamp komt bij Licht, een kachel of
  ventilator bij Klimaat, de rest bij Schakelaars.
- **Een eigen scherm Toevoegen** in de tab Apparaten, in plaats van Regeling ›
  Op zon: links wat nieuw gevonden is (met "Dit is geen apparaat"), rechts zelf
  kiezen per soort of zoeken. Daarna: wat het is, de naam, waar, en wat SunArc
  mag (alleen kijken, met de hand).
- **Losse sensoren aanwijzen** als iets geen apparaat is in Home Assistant,
  zoals een laadpaal via Modbus: SunArc stelt ze voor, eerst alleen kijken.
- **Een apparaat uit meer delen:** een IR-afstandsbediening met de knoppen die
  een code hebben, een stekker die meet en de temperatuur worden samen één
  kachel. IR en klik-aan-klik-uit zeggen niet terug of iets aan staat: de app
  toont wat het laatst gestuurd is.
- **Alleen echte meters,** behalve bij klimaat: daar mag je het vermogen
  invullen (vloerverwarming, infraroodpaneel, een kachel zonder meter). Het
  ingevulde vermogen van een stekker ([264]) gaat weg. Zonder meter kan iets
  niet op zon.
- **Kinderslot in het blad:** bij een thermostaat of droger met een kinderslot
  staat onderaan het blad "Op de thermostaat" (of "Op de droger") met een
  schakelaar die meteen gaat.
- **Bedienen vraagt eigen deuren:** een lamp achter een schakelaar, een
  schakelaar, IR-knoppen en een kinderslot schakelen een `switch.` die nu niet
  mag. Elke deur krijgt bij het bouwen zijn eigen besluit en test ([97], [265]).
- **Bouwen in stappen,** elk een versie: de soorten op Apparaten; het scherm
  Toevoegen; schakelaars, IR en losse sensoren; het kinderslot en het
  vermogen.

---

## 294. Apparaten in soorten gebouwd, met alle lampen per kamer

*Onderwerp: weergave · Status: geldig*

11 november 2026, versie 0.166.0: de eerste stap van [293], met de schets
Wand-Apparaten-Soorten. Ricardo: "1, en dan bouwen".

*Besluit:*

- **Apparaten in soorten:** Klimaat, Licht, Warm water en bad (boiler,
  jacuzzi), Witgoed, Auto en laden, Thuisaccu en Stekkers. Een soort zonder
  apparaten staat er niet. Wat SunArc vond maar nog niet op zon staat, komt bij
  zijn soort (een stekker bij Stekkers, een boiler bij Warm water). Per soort
  eerst wat nu iets doet ([140]).
- **De kop van een soort** zegt in een paar woorden wat er gebeurt: "1 bezig ·
  2 wacht op zon", of "alles rustig"; bij Licht "1 van 9 aan".
- **Bovenaan een rij met de soorten,** met hoeveel er zijn. Een tik springt
  naar de soort; Alles gaat terug naar boven. Op de telefoon blijft de rij
  bovenaan staan en schuift hij opzij.
- **Licht:** alle lampen per kamer, in de volgorde van het huis, elk met een
  schakelaar. Schakelen gaat door dezelfde deur als in een kamer
  (`api/licht`, [97]); staat licht bedienen uit, dan zijn de schakelaars
  grijs. Lampen zonder kamer staan onder "Zonder kamer", met "Kies een kamer"
  naar Indeling; daarvoor geeft `api/huis` bij een lamp zonder kamer nu ook of
  hij aan staat.
- **Op de wand drie kolommen,** en een soort is zo breed als hij kaarten heeft:
  kleine soorten delen een rij. Deze pagina scrolt op de wand ([293]); waar je
  stond, blijft staan als de pagina ververst.
- **Het zonblok bovenaan** zegt hoeveel zon er over is, met eronder een strook
  van waar de stroom heen gaat (de airco's, de rest van het huis, terug naar
  het net). De balk onderaan is weg. Ernaast de knop Toevoegen; op de
  telefoon een ronde plus. Hij gaat nog naar Regeling › Op zon, tot het eigen
  scherm Toevoegen er is (de volgende stap).

---

## 295. Apparaat toevoegen, een eigen scherm

*Onderwerp: weergave · Status: geldig*

11 november 2026, versie 0.167.0: de tweede stap van [293], met de schets
Wand-Apparaat-Toevoegen.

*Besluit:*

- **Een eigen scherm** `toevoegen.html`, in de tab Apparaten. De knop Toevoegen
  op Apparaten gaat erheen, met een oranje bolletje met hoeveel er nieuw
  gevonden is.
- **Links: nieuw gevonden** in Home Assistant en nog niet ingedeeld: zonder
  kamer (naar Indeling), gevonden maar nog niet op zon (naar Regeling › Op
  zon), en een auto, laadpaal of accu die bij Energie uit staat. Staat alles,
  dan zegt het "Alles is ingedeeld."
- **Rechts: zelf kiezen per soort.** Elke soort gaat naar de plek waar hij nu
  al ingesteld wordt: Klimaat naar Inrichten › Klimaat, Licht naar Indeling,
  Warm water, Witgoed en Stekkers naar Regeling › Op zon, Auto en laden en
  Thuisaccu naar Energie.
- **Nog niet:** schakelaars (een Shelly, klik-aan-klik-uit, een
  IR-afstandsbediening), losse sensoren en zoeken. Die komen in de volgende
  stap, met het kiezen in dit scherm zelf; het scherm zegt dat eronder.

---

## 296. De soorten op Apparaten filteren in plaats van springen

*Onderwerp: weergave · Status: geldig*

11 november 2026, versie 0.167.1, na 0.167.0 op de telefoon bekeken. Ricardo:
"per categorie is het nu nog steeds een lange lijst die naar de juiste plek
springt", en gekozen: filteren.

*Besluit:*

- **Een tik op een soort toont alleen die soort** ([294] sprong naar zijn plek
  in één lange pagina). Alles toont weer alles. De gekozen soort staat over de
  hele breedte, en de lijst begint bovenaan.
- **De keuze blijft staan** als je terugkomt, op dat toestel (in de browser,
  niet in de dienst). Bestaat de soort niet meer, dan geldt Alles.
- **Bij een slimme stekker op de NAS of elders zonder deuren** zegt het blad
  nu: alleen meekijken, met de hand schakelen kan in de add-on, met Toestaan in
  dit blad ([290]). Het is geen instelling: de NAS schrijft nooit naar Home
  Assistant ([152]).
- **Nieuw gevonden telt een apparaat uit de configuratie niet,** zoals een
  droger uit het bestand: dat staat bij Regeling › Op zon al aan (of bewust
  uit). Toevoegen noemde hem "nog niet op zon" ([295]).
- **Elk apparaat is aan te tikken,** zoals een klimaatkaart: de naam van een
  lamp opent hem in zijn kamer (zonder kamer: Indeling), de boiler en de
  jacuzzi openen hun kamer als het huis ze daar kent, en de thuisaccu opent
  Energie › Thuisaccu. Ricardo: "zorg dat alle apparaten aanklikbaar zijn net
  als klimaat die je dan naar de locatie brengt in huis". Wat al een eigen
  blad of pagina heeft (een airco of thermostaat met de hand, witgoed, een
  stekker, de auto), houdt dat: daar bedien je het al.

---

## 297. Schakelaars: vinden, instellen bij Toevoegen, en met de hand schakelen

*Onderwerp: weergave · Status: geldig*

11 november 2026, versie 0.168.0: de derde stap van [293], voor de meldingen
157 (Shelly 1 mini), 161 (klik-aan-klik-uit via RFXCOM) en de
IR-afstandsbediening in het tuinhuis.

*Besluit:*

- **Vinden** (`web/schakelaars.ts`): een apparaat in Home Assistant met een
  `switch.` zonder vaste rol, van een koppeling die echte schakelaars levert
  (Shelly, RFXCOM, Zigbee2MQTT, ZHA, Tuya, Tasmota, ESPHome en zo). Niet:
  software (Adaptive Lighting, AdGuard, de NAS, de router), instellingen (een
  kinderslot, een lampje, de jetstand), een brug of coördinator, een apparaat
  dat iets anders is (klimaat, een lamp, een scherm), en wat het huis al kent
  (de regeling, een boiler, een stekker). Bij een IR-afstandsbediening alleen
  de knoppen met een geleerde code. Klik-aan-klik-uit en IR zeggen niet terug
  of iets aan staat: de app zegt dan "laatst gestuurd".
- **Instellen bij Apparaat toevoegen:** een schakelaar staat bij Nieuw
  gevonden, en onder de soort Schakelaars. Je kiest wat hij aanzet (lamp,
  kachel, ventilator, pomp, boiler, fietslader, anders), de naam (bij meer
  knoppen per knop), de kamer (of zoals in Home Assistant), en alleen kijken
  of met de hand. "Dit is geen apparaat" haalt hem uit de lijst. Bewaard in
  een eigen bestand `schakelaars.json` (`/api/schakelaars`, de beheerder).
- **Een lamp** wordt een gewone lamp in zijn kamer: op Thuis, in de kamer en
  bij Apparaten › Licht, met "via" en het model. Hij gaat aan en uit door de
  deur van het licht (`/api/licht`, [97]); de dienst zet dan `switch.turn_on`
  of `turn_off` op die schakelaar. Het huis volgt daarom ook `switch.`.
- **Iets anders** staat bij Apparaten › Schakelaars, met per knop of hij aan
  staat en een schakelaar (`/api/schakelaar`, de bewoner).
- **De deur naar Home Assistant** is die van een stekker met de hand ([265]):
  `switch.turn_on` en `turn_off` zonder velden, alleen op een schakelaar die
  de bewoner met de hand toeliet, alleen in de add-on. Op de NAS kijkt de app
  mee.
- **Een lamp zonder kamer** bij Apparaten › Licht schakelde niet (de deur
  zocht alleen in kamers); nu wel.
- **Nog niet:** het vermogen invullen bij een schakelaar zonder meter, de
  bladen per apparaat, het kinderslot, de IR-afstandsbediening samen met de
  stekker en de temperatuur als één kachel, en losse sensoren. Dat is stap 4.

---

## 298. Een blad voor elk apparaat, en het vermogen invullen bij een schakelaar

*Onderwerp: weergave · Status: geldig*

11 november 2026, versie 0.169.0: stap 4 van [293], de eerste twee delen.
Ricardo, na de Pi bekeken: "de losse vensters in apparaten werken sneller dan
naar de locatie. Doe dit voor alle apparaten ipv naar de locatie te gaan", en
over het vermogen: "dan geef je de gebruiker toch de mogelijkheid om meer
inzicht te geven bij opbrengst".

*Besluit:*

- **Een tik opent het blad van het apparaat,** bij elk apparaat op Apparaten:
  een lamp (de naam), de boiler of jacuzzi, de thuisaccu en een schakelaar.
  Het blad komt van rechts op de wand en van onderen op de telefoon, zoals het
  blad van een airco, stekker of witgoed ([238], [265]). Dit vervangt de weg
  naar de kamer uit [296]; in het blad staat de kamer als tweede weg.
- **Het blad van een lamp:** aan of uit, en de helderheid als hij dimt, door
  de deur van het licht ([97]). Een lamp zonder kamer heeft "Kies een kamer".
- **De boiler of jacuzzi:** wat hij doet, de temperatuur en het vermogen nu,
  met Instellen naar Regeling › Op zon. **De thuisaccu:** lading, vermogen,
  wat erin zit en wat SunArc ermee zou doen, met Instellen naar Energie.
  **Een schakelaar:** per knop aan of uit (als het mag), het vermogen, met
  Instellen naar Apparaat toevoegen.
- **Het vermogen invullen** ([293] zei: alleen echte meters; dat is
  teruggedraaid): bij een schakelaar zonder eigen meter vul je in wat hij
  vraagt als hij aan staat, in W, niet verplicht. Staat een knop aan, dan telt
  dat mee bij Opbrengst › Nu en staat het op de kaart als "kW, ingevuld". Een
  schakelaar met een eigen meter gebruikt de meter. Het ingevulde vermogen van
  een stekker ([264]) blijft.
- **In `hand.js` een vrij blad** (`openVrij`), dat de pagina zelf vult; het
  ververst met de pagina mee.

---

## 299. Het kinderslot in het blad van een thermostaat of witgoed

*Onderwerp: weergave · Status: geldig*

11 november 2026, versie 0.170.0: stap 4 van [293], derde deel. Ricardo: "bij
een slimme thermostaat knop wil ik kinderslot wel kunnen bedienen", en ook bij
de droger.

*Besluit:*

- **Vinden:** een `switch.` met kinderslot of child lock in de naam, op
  hetzelfde apparaat in Home Assistant als de thermostaat (zijn `climate.`) of
  het witgoed (de knop voor op afstand starten), ook als hij onder de
  instellingen staat. Bij Ricardo: `switch.thermostaat_badkamer_kinderslot`
  (Tuya), `switch.sonoff_thermostaat_child_lock` (Zigbee2MQTT) en
  `switch.droger_kinderslot` (Home Connect). `/api/kinderslot` geeft ze per
  apparaat.
- **In het blad,** onderaan: "Op de …" met de naam van het apparaat, Kinderslot
  en een schakelaar die meteen gaat, los van "Zet op". Bij een airco,
  thermostaat, radiatorknop en witgoed, waar het blad ook geopend wordt (bij
  Apparaten en in de kamer).
- **De deur naar Home Assistant** is die van een stekker ([265], [297]):
  `switch.turn_on` en `turn_off` zonder velden, alleen op een kinderslot dat
  het huis zo vond, alleen in de add-on, voor wie in huis woont. Op de NAS
  kijkt het blad mee.

---

## 300. Een kachel uit meer delen: IR-knoppen, de stekker en de temperatuur

*Onderwerp: weergave · Status: geldig*

11 november 2026, versie 0.171.0: stap 4 van [293], vierde deel. Ricardo koos
dat de kachel in het tuinhuis één apparaat wordt ("zet het erbij"): een
IR-afstandsbediening (HOBEIAN ZG-IR01) met twee geleerde knoppen en een
temperatuur, en een slimme stekker (Sonoff S60) die de stroom geeft en meet.

*Besluit:*

- **Bij Apparaat toevoegen,** bij alles behalve een lamp: "Hoort erbij" met de
  slimme stekker die de stroom geeft. SunArc stelt de stekker voor die een
  woord uit de naam of het gebied deelt ("tuinhuis"). Heeft het apparaat zelf
  een temperatuur, dan staat die erbij. Met een stekker meet de stekker; het
  vermogen invullen ([298]) is dan niet nodig.
- **Een kachel of ventilator** staat bij Apparaten › Klimaat, niet bij
  Schakelaars, met "Het is er 6,3°" van het apparaat zelf, de knoppen met hun
  naam, en "Stroom via …" met de stekker; een tik daarop opent het blad van
  de stekker ([265]). Wat hij trekt komt van de meter van de stekker.
- **De stekker staat niet nog eens los** bij Stekkers of bij Nieuw gevonden,
  en telt niet dubbel bij Opbrengst.
- **De regeling** doet er nog niets mee: een kachel achter IR is nog geen
  klimaatapparaat dat de regeling stuurt. De stekker op zon blijft zoals hij
  was ([290]).

---

## 301. Een laadpaal uit losse sensoren

*Onderwerp: weergave · Status: geldig*

11 november 2026, versie 0.172.0: het laatste deel van stap 4 van [293], voor
melding 160 (een NexBlue Edge Max via Modbus, niet te vinden).

*Waarom:* SunArc herkent een laadpaal per apparaat in Home Assistant ([259]).
Een laadpaal via Modbus heeft geen apparaat, alleen losse sensoren.

*Besluit:*

- **Bij Apparaat toevoegen › Losse sensoren** (alleen als er sensoren zonder
  apparaat zijn): een naam, een zoekveld, en de sensoren zonder apparaat per
  soort (vermogen, stroom per fase, totaal geladen, stand), met wat ze nu
  zeggen. Je vinkt aan wat bij de laadpaal hoort, hooguit acht.
- **Een apparaat van SunArc zelf:** de keuze (`schakelaars.json`,
  `laadpalen`, `/api/losse-laadpaal` voor de beheerder) wordt in de registers
  een apparaat met een kopie van die sensoren, alleen voor laden en de
  thuisaccu (`metLosseLaadpalen`). Zo herkent Energie › Auto en laadpaal hem
  als laadpaal, met vermogen, stroom en stand, en werken de kaart, de pagina
  Auto en de laadbeurten zoals bij elke laadpaal.
- **Eerst alleen kijken:** bedienen via Modbus (een stroom zetten, pauzeren)
  kan nog niet.
- **De melding SA-EXA6** (issue 160) krijgt het antwoord in de app.

---

## 302. De fasekaart: hoe vol elke fase is

*Onderwerp: weergave · Status: geldig*

11 november 2026, versie 0.173.0: stap 7 van de testerronde, na de schetsen
Wand-Fasekaart en Tel-Fasekaart.

*Waarom:* SunArc houdt elke fase onder de zekering min een marge ([78]), maar
de bewoner zag nergens hoe vol een fase is. Met een laadpaal, een warmtepomp
of een oven op één fase is dat de vraag "kan dit er nog bij?". Het huis
krijgt eind 2026 zelf 3 × 25 A.

*Besluit:*

- **Een kaart om te kiezen** bij Thuis aanpassen, zoals de auto en de
  batterij ([182]), niet standaard: per fase een balk tot de zekering, met een
  streep waar SunArc onder blijft, de stroom nu, en een zin met de fase die het
  krapst is. Op de smalle tegel van de wand het hoogste nu en drie staafjes.
  Kleur: groen, geel vanaf twee derde, oranje vanaf 88% van de zekering.
- **Een tik opent een blad** (op Thuis zelf, zoals bij Apparaten, [298]): de
  fasen nu, de dag per kwartier met alle fasen in één grafiek (de zekering en
  de grens erin), het hoogste van vandaag per fase met de tijd, en wat SunArc
  doet als het krap wordt.
- **Geen melding** op de telefoon als een fase bijna vol is: SunArc zet dan
  zelf niets bij aan. De kaart zegt het wel ("Bijna vol op L2") binnen 1 A van
  de grens.
- **Waar het vandaan komt:** de stroom nu uit het laatste besluit (dezelfde
  fasen als de arbiter); de dag uit de historie van Home Assistant van de
  stroommeters per fase, hooguit elke vijf minuten opgehaald
  (`/api/fasen`, alleen lezen).
- **Zonder stroommeter per fase** staat het totaal tegen wat de aansluiting
  samen kan (uit de zekering bij Energie), met "Meter per fase mist" en de weg
  naar Energie › Aansluiting. Zonder zekering biedt Kaart toevoegen hem niet aan.

---

## 303. Helpen bij de cv: doordraaien en de dag in het blad van de airco

*Onderwerp: kern en regeling · Status: geldig*

11 november 2026, versie 0.174.0: de twee open stukken van [292], na de schets
Wand-Helpen-Cv (#apparaat en #apparaat-pendelt). Ricardo: "ja doe maar".

*Waarom:* in het schaduwlogboek van 1 tot 8 november stopte de airco in de
woonkamer elke keer terwijl de kamer nog 0,4 tot 0,9° te koud was. Een airco
meet zijn eigen temperatuur hoog aan de wand, waar het eerder warm is. Op het
doel van de kamer stopt hij te vroeg en slaat hij even later weer aan
(pendelen), en dat zag de bewoner nergens.

*Besluit:*

- **Doordraaien:** een airco die helpt, krijgt het doel van zijn kamer plus
  het verschil tussen zijn eigen meter (`current_temperature`, nieuw in de
  toestand als `ownTemperatureC`) en de kamer, in halve graden, hooguit 2°.
  Meet hij de kamer zelf, dan is het verschil nul. Zolang hij helpt zakt die
  stand niet, anders wisselt hij bij elke halve graad. Wanneer hij stopt,
  blijft de kamer bepalen: tot zijn kamer op temperatuur is.
- **De dag in het blad van de airco** (Apparaten en het blad van een kamer):
  "Helpen bij de cv vandaag" van 06:00 tot 24:00 met twee banen, wanneer de
  ketel stookte en wanneer de airco hielp, de stille uren (nacht en
  voorverwarmen) gearceerd, en een oranje streepje waar hij zelf kort uitging
  terwijl hij hielp. Daaronder: hoe vaak en hoe lang, hoeveel daarvan na de
  ketel, hoe vaak kort uit (oranje), en hoeveel hoger hij staat. Met een regel
  naar Helpen bij de cv.
- **Waar het vandaan komt:** dezelfde telling in het geheugen als in [292]
  (`HelpenDag`), nu ook de ketel (`hvac_action` heating van de thermostaten
  van de ketel), de stille uren uit de stand, en kort uit als de airco zelf van
  heating naar iets anders gaat terwijl de regel hem laat helpen. In
  `/api/helpen` per airco `balk` en `bijC`.
- **Nog steeds de schaduw:** de airco's echt sturen blijft stap B. Leren met
  de stroommeter van de airco blijft open.

---

## 304. Een schakelaar met een ingevuld vermogen kan op zon

*Onderwerp: kern en regeling · Status: geldig*

11 november 2026, versie 0.175.0: een open vraag van [298]. Gevraagd of een
schakelaar zonder meter, waarvan de bewoner het vermogen invulde, ook op zon
mag zoals een slimme stekker, koos Ricardo: ja, met toestemming. Ook gevraagd:
een laadpaal uit losse sensoren ([301]) bedienen via Modbus. Gekozen: nog
niet, eerst een tester met zo'n laadpaal.

*Besluit:*

- **Wie:** een schakelaar ([297]) met één knop, geen lamp, geen
  IR-afstandsbediening, zonder eigen meter, zonder stekker erbij ([300]; die
  stekker kan zelf op zon) en met een ingevuld vermogen ([298]).
- **Als een slimme stekker** ([264]): hij staat bij Regeling › Apparaten op zon
  met het stekkericoon, en daar is op zon zelf de toestemming ([290]). Dan zet
  SunArc hem echt aan en uit door dezelfde deur ([267]: `switch.turn_on` en
  `turn_off` op die ene schakelaar), met de marge, de rust en het minimum per
  dag van een stekker. Hij vraagt het ingevulde vermogen (50 tot 3.680 W).
- **Het id** is `relais-` met het apparaat in Home Assistant, niet de naam: een
  andere naam haalt hem niet van zon.
- **Niet dubbel:** op Apparaten blijft hij een schakelaar, niet ook een stekker.
  De kaart zegt wat hij op zon doet ("Aan op zon"); het blad zegt het ook, of
  dat het kan, met een regel naar Apparaten op zon. Er komt geen melding
  "Stekker gevonden": hij is ingesteld, niet gevonden.
- **Zonder meter** ziet SunArc niet of hij echt trekt: "aan" telt als het
  ingevulde vermogen, zoals bij Opbrengst › Nu ([298]).

---

## 305. De laadpaal in de tekening, met de stromen en een blad

*Onderwerp: weergave · Status: geldig*

12 november 2026, versie 0.176.0: melding 164 en idee 135, na de schets
Wand-Laadpaal. Arno voegde zijn NexBlue toe uit losse sensoren ([301]) en
verwachtte hem in de tekening op de oprit, met de stromen van het net en de
zon naar de laadpaal en van de laadpaal naar de auto. Ricardo zag dat een
laadpaal geen plek kon kiezen zodra er een auto was. Hij koos: bouwen zoals de
schets.

*Besluit:*

- **De laadpaal staat altijd in de tekening** zodra er een is, ook uit losse
  sensoren, op zijn eigen plek: oprit, carport of garage. Niets gekozen: op de
  oprit. Zit de auto aan de kabel, dan staat hij bij de paal en laadt hij
  daar; is hij weg, dan staat er alleen de paal. Anders staat de auto op zijn
  eigen plek, en zonder die bij de paal.
- **De plek van de laadpaal** kies je bij Energie › Auto en laadpaal, nu ook als
  er een auto is (`paalPlek` bij de auto in het huis). De plek van de auto
  zegt waar hij staat als hij niet aan de laadpaal zit.
- **De stromen:** van de zon en het net naar de paal, naar rato van waar de
  stroom van het huis nu vandaan komt; de kabel van paal naar auto beweegt in
  de kleur van wat het meest is. Levert de auto (in twee richtingen laden),
  dan loopt de stroom van de auto naar het huis.
- **Een label bij de paal:** "Laadt 3,7 kW", hoeveel van de zon of van het net,
  en de lading van de auto.
- **Een tik op de paal, de auto of het label** opent een blad op Thuis: wat hij
  nu laadt met zon en net, de auto met zijn lading en wanneer hij vol is, de
  stroom per fase, wat hij vandaag laadde (uit de laadbeurten), en Naar Auto.
  Alleen kijken. Dit is het begin van idee 135: de andere stromen krijgen later
  hetzelfde.

---

## 306. Een zone apart regelen, en de radiatorknop per zone met de hand

*Onderwerp: kern en regeling · Status: geldig*

12 november 2026, versie 0.177.0, na de schets Wand-Zones. Ricardo heeft in één
ruimte een keuken en een woonkamer, elk met een radiator waar slimme
radiatorknoppen op komen; de app regelde alleen kamers, geen zones. Gekozen:
een eigen regeling per zone, en de knop per zone met de hand. Met de hand raakt
de meting voor stap B niet: het is een ingreep van een bewoner, net als aan de
knop draaien in Home Assistant ([210]).

*Besluit:*

- **Per zone een eigen regeling** bij Kamers en indeling › een kamer ›
  Verwarmen en koelen, onder Zones: "Met de kamer" of "Eigen regeling". Een
  eigen regeling neemt de klimaatapparaten in die zone (zoals de radiatorknop
  die je in de zone zette) en houdt ze op temperatuur; wat de kamer er al mee
  deed, blijft.
- **In de indeling** krijgt de zone `rollen`, `meten` en `regelzone`, net als
  een kamer ([138], [123]). Een zone die voor het eerst meedoet, krijgt een
  regelgebied met het id van de kamer en de zone (`woonkamer-keuken`).
- **Voor de regeling is de zone een eigen kamer** (`regelKamers`):
  "Woonkamer · Keuken", met haar apparaten, haar meten en haar regelgebied;
  die apparaten tellen niet meer bij de kamer zelf. Zonder eigen keuze meet de
  zone met haar eerste apparaat (de knop zelf). Comfort heeft daarmee een regel
  per zone, met de standaarden van een nieuw huis ([204]).
- **In de app:** het blad van de kamer heeft per zone een kop met haar
  temperatuur en doel, met haar knoppen eronder; in de tekening staat de
  temperatuur bij elke zone. Het huis geeft per zone `regeling` mee.
- **De knop per zone met de hand,** door dezelfde deur als een radiatorknop
  buiten de regeling ([235]): een doel tot een tijd, daarna terug naar het doel
  van daarvoor. Een radiatorknop in de regeling heet ook een radiatorknop.
  Tot stap B zet de regeling de knop niet zelf; in stap B herkent de regeling
  een ingreep met de hand ([74]).
- **Gevonden en hersteld:** twee knoppen van hetzelfde type in dezelfde kamer
  telden als één apparaat via twee koppelingen ([127]), en zodra één in de
  regeling kwam, verdween de andere. Hetzelfde type telt nu alleen als
  hetzelfde apparaat als ze via verschillende koppelingen binnenkomen.

## 307. Stroom nu op Thuis, en wat er hangt bij de plekken buiten

*Onderwerp: weergave · Status: geldig*

12 november 2026, versie 0.178.0: de rest van idee 135, en wat van [269] nog
openstond. Een tester vroeg om de stroom van nu op het huis, met de details per
apparaat bij een tik. Opbrengst › Nu had die details al ([254], [298]); de
laadpaal kreeg als eerste een blad ([305]).

*Besluit:*

- **Stroom nu, een blad op Thuis.** Een tik op de zon, het net of de
  thuisaccu opent het: op hun lijn in de tekening, op hun label, of op een
  vakje onder het huis op de telefoon. Vier tabbladen: Zon, Huis, Net en Accu
  (Accu alleen met een thuisaccu). Per bron het getal van nu, waar het heen
  gaat of vandaan komt als balk, en per apparaat wat het nu van die bron
  gebruikt. Bij de zon ook per dakvlak, met de weg naar De zon op je daken.
  Elke vijf tellen opnieuw zolang het open is; alleen kijken.
- **Eén rekensom** (`stroomnu.js`) voor Opbrengst › Nu en het blad, zodat ze
  hetzelfde zeggen. De auto aan de laadpaal telt als apparaat onder zijn eigen
  naam; de laadpaal dan niet nog eens.
- **De panelen zelf** openen nog steeds De zon op je daken; het label bij de
  panelen opent nu Stroom nu.
- **"Alles live in Opbrengst"** opent Opbrengst meteen op Nu (`#nu`).
- **Bij Kamers en indeling › Buiten** staat bij elke plek in de tekening een
  kaartje met hoeveel apparaten er hangen ("Oprit · 3 apparaten"); een tik
  opent de plek. Botsen kaartjes, dan schuiven ze uit elkaar (`wijk`); is er
  nergens plek, dan valt er een weg, want de lijst eronder zegt hetzelfde. Op
  de telefoon één regel per plek ("Tuin · 2").
- **Architecture.en.md**: een Engelse vertaling van Architecture.md, waar de
  Engelse README naar wijst. De Nederlandse blijft leidend.
- **Eigen regeling zonder klimaatapparaat in de zone** (0.178.1, Ricardo op de
  NAS): de knop stond als `disabled`, maar zag er in de segmentbalk niet zo
  uit en deed niets. Nu is hij gedempt en geeft een tik onder de zone de
  uitleg: er moet eerst een radiatorknop of ander klimaatapparaat in, te
  kiezen bij het apparaat onder Zone ([306]).

*Aangevuld in 0.263.3 (30 november 2026): elke meter telt echt mee.* Een
terrasverwarmer aan een stekker vroeg 1.750 W, maar stond niet bij Nu. De
rekensom had twee fouten:

- **Het verkeerde veld.** De dienst geeft het vermogen onder `klimaat` of
  `warmte`, niet op het apparaat zelf. Daardoor kwam sinds 0.129.0 geen enkel
  apparaat uit de kamers bij Nu, ook geen airco met een meter. De paginatest
  had geen apparaat met een vermogen. De nieuwe test gebruikt het type van de
  dienst.
- **Stekkers ontbraken.** Een stekker die niet op zon staat, heeft in het huis
  geen vermogen, en een verborgen stekker staat er niet in. Nu leest ook
  `api/stekker`. Verbergen geldt voor de kamers, niet voor wat er stroom
  gebruikt.

*Grenzen:*

- **Elk apparaat telt één keer.** De eigen meting van de stekker gaat voor.
- **Een meter die al ergens bij hoort, telt niet nog eens.** Dat kan de meter
  zijn van een apparaat van de regeling, het net, de panelen, een fase of een
  laadpaal uit losse sensoren. De dienst zegt dan `elders` (`metersInGebruik`).
- **Een meter in kW** wordt omgerekend naar W.
- **Alleen weergave:** de regeling, de besluiten en de logboeken zijn niet
  veranderd.

---

## 308. Je huis tekenen: één tekentafel op ruitjes, en het huis in 3D uit de tekening

*Onderwerp: weergave · Status: geldig*

12 november 2026, nog geen versie. Vervangt de opzet van [288] (Je huis op
maat, 0.158.0–0.162.0, teruggedraaid in 0.163.0). Ricardo: "lijnen tekenen was
lastig en ook de apparaten indelen door te slepen werkte niet goed", daarna
de schetsen Wand-Huis-Tekenen en Tel-Huis-Tekenen in vier rondes, en: "nu het
idee er is, kunnen we dit vastleggen en bouwen".

*Waarom:* 0.162.0 is nagemeten met het voorbeeldhuis en een nagebootste vinger.

- Op een aanraakscherm brak het slepen van een lijn en van een apparaat na een
  paar millimeter af: de browser pakte het gebaar af (geen `touch-action: none`
  op de lijn, op een SVG-groep werkt het niet, niets hield de vinger vast, en de
  tekening werd onder de vinger opnieuw getekend). Met de muis ging het wel, en
  de tests klikten alleen.
- De kamers waren een boom van lijnen, elke lijn met zijn maat vanaf de vorige.
  Een muur schuiven verschoof daardoor een andere muur mee: de hal werd twee
  keer zo groot toen de muur tussen woonkamer en keuken schoof.
- Een lijn zetten ging in drie stappen (vak, knop, onzichtbare streep van 16
  px), de maat zag je pas na het loslaten, het blad schoof op de wand, de
  rondjes van de apparaten waren 26 px en vielen over de naam van de kamer.
- Vier pagina's na elkaar voor één huis, zonder dat je er iets voor terugzag.
- Ricardo's eigen begane grond (één open ruimte met keuken en woonkamer als
  zones, en in het midden een kern met hal, meterkast, toilet en trap) was er
  niet in te maken.

*Besluit:*

- **Eén tekentafel.** Je huis is één scherm: de plattegrond vult het, de
  etages staan links als het huis opzij (op de telefoon een balk), en bovenin
  kies je Vorm, Kamers, Apparaten of Huis. Het blad ernaast bestaat uit
  regels, geen wolk van knoppen, en schuift op de wand nooit.
- **Een etage is ruitjespapier van 10 cm.** Elk ruitje hoort bij één ruimte
  of ligt buiten. Er is dus nooit een gat of een overlap, een ruimte mag elke
  rechte vorm hebben (een L, een U om een kern heen), en een muur schuiven
  verandert alleen de twee ruimtes ernaast. Bewaard wordt per ruimte een lijst
  rechthoeken in meters; de boom van lijnen uit [288] vervalt.
- **Eén manier van tekenen.** Trek een vak: een nieuwe ruimte, de rest blijft
  wat het was. Pak een muur: schuiven, per 10 cm, met de maten aan weerszijden
  en vastklikken aan muren in de buurt en aan die van de etage eronder. Tik:
  zeggen wat het is, een kamer uit Home Assistant, of een eigen naam zonder
  kamer (hal, toilet, trap, meterkast, zelf getypt). Een gekozen ruimte
  verplaats je in zijn geheel met de greep in het midden, en haal je weg met
  Weghalen: hij wordt weer deel van de ruimte waar hij het meest aan grenst.
  Een maat typen kan ook. Stap terug en vooruit staan altijd bovenin.
- **Een begin hoeft niet zelf.** Per etage een paar indelingen uit de kamers
  van Home Assistant, of de muren van de etage eronder.
- **Zones zijn een stippellijn in één kamer,** geen muur: te slepen, hij stopt
  vanzelf bij wat in de kamer staat. De kamer heet in de tekening naar zijn
  zones, ook bij Apparaten, en een apparaat staat in de zone aan zijn kant van
  de lijn.
- **Een apparaat hoeft geen plek.** Zonder plek staat het waar het meestal
  hangt (airco aan de achterwand, screen aan de gevel, lamp in het midden,
  meter aan een muur). Verzetten kan, en bij een muur klikt het vast; de rest
  verspringt dan niet. Tik een kamer aan en hij komt dichtbij. Wat nog geen
  kamer heeft staat in een strook: slepen naar een kamer, of aantikken en dan
  de kamer. Na het neerzetten springt er niets open.
- **Bij Vorm staat wat elke bron van het huis vindt, en kies je.** De
  3D-kaart van Nederland (omtrek, hoogte en dak), OpenStreetMap (alleen de
  omtrek) en het basishuis uit het woningtype, elk met een plaatje, wat
  gevonden is en of het gemeten of geschat is. Het is dezelfde zoekactie en
  dezelfde set gebouwen als Wat kan bij jouw huis bij Daken en panelen
  ([261]); kiezen kan op allebei de plekken. De kamers blijven staan waar ze
  nog passen. Een buitenmuur trek je recht met hetzelfde gebaar.
- **Huis tekent het huis in 3D uit de tekening.** De buitenkant van de
  gekozen bron (goot, nok, dakvorm; de nok hoeft niet in het midden te
  liggen), de binnenkant uit de ruitjes: één etage open met lage binnenmuren,
  de zones en de apparaten, of dicht met het dak. Te draaien. Dit is het
  begin van het huis op Thuis op echte maat ([288], gepauzeerd): dat blijft
  een eigen ronde.
- **Alles wat je sleept wordt met een nagebootste vinger getest,** op de maat
  van de wand en van de telefoon, in de paginatest: alleen `pointerdown` en
  `pointerup`, geen `pointercancel`. De hele tekening houdt de vinger vast
  (`touch-action: none` op het svg-element, `setPointerCapture`), wat je raakt
  rekent de motor uit de meters, en onder de vinger wordt niets opnieuw
  getekend dat hem vasthoudt.
- **Bouwen naast de oude pagina.** Kamers en indeling blijft zoals hij is tot
  Ricardo zegt dat de nieuwe goed is; pas dan gaat de oude eruit en gaat het
  naar main. De volgorde, elke stap een versie op beta:
  1. de tekenmotor naar `frontend/kit` met de vingerproef als paginatest, en
     de opslag (ruitjes als rechthoeken per ruimte, zones, plek);
  2. Kamers, met de echte kamers uit Home Assistant;
  3. Apparaten;
  4. Vorm, met de gebouwen en bronnen van Daken en panelen en de hoogtes;
  5. Huis in 3D;
  6. de telefoon en Engels afmaken.
- **Van de branch `je-huis` blijft bruikbaar:** de hoogte per gebouw
  (`hoogteGoot`, `hoogteNok`, `lagen`), de maat per etage, de hoogte uit de
  3D-kaart, het huis opzij en de deur `api/huisvorm`. De lijnenboom en de
  sleepcode niet.

De schets werkt echt en is de maatstaf ([104]): `design/app2/Wand-Huis-Tekenen.html`
en `Tel-Huis-Tekenen.html`, de tekenmotor in `huistekenen.js`, het huis in 3D
in `huistekenen-3d.js`. Ze tonen een voorbeeldhuis, een huis met een open
begane grond en het huis van Ricardo uit de 3D-kaart (`#jouw`). Nog niet in
de schets: meer dan twee zones in een kamer, een gebouw dat schuin staat,
een dakkapel, en hoogtes aanpassen.

*Nagekomen, versie 0.182.0* (13 november 2026, stap 4 Vorm). Ricardo koos
twee dingen die de schets openliet:

- **Een bron kiezen geldt op allebei de plekken.** Kies je bij Vorm de
  3D-kaart, de plattegrond of zonder kaart, dan doet SunArc bij Daken en
  panelen precies wat daar de keuze doet: het hoofdhuis krijgt de omtrek (uit
  3D BAG ook het dak en de hoogte), geschatte blokken vallen weg, en vlakken
  op wat anders ligt raken los van hun gebouw. Stap terug zet het terug. De
  kaarten vraagt Je huis pas na dezelfde melding ([256]), met dezelfde
  zoekactie (`kaartBronnen`); wat ze vandaag vonden, onthoudt de dienst een
  dag.
- **Een buitenmuur rechttrekken blijft in Je huis.** Een muur een stukje
  verschuiven of een vak buiten het huis trekken verandert de tekening, niet
  Daken: de kaartvorm blijft gemeten en de panelen blijven liggen. De
  indeling onthoudt op welke bron de tekening gemaakt is
  (`plattegrondBron`): is die nog in gebruik, dan is de tekening de
  buitenkant; kiest iemand bij Daken een andere, dan vallen de ruimtes op de
  nieuwe vorm.

De hoogte per etage is een schatting uit de goot en de nok (een zolder
bovenin is nok min goot, de etages eronder delen de goot); uit 3D BAG komen
goot en nok gemeten, anders 2,8 m per etage en de nok 3 m hoger.

*Nagekomen, versie 0.185.0 tot 0.187.0* (13 november 2026). Ricardo vroeg om
een schuur of tuinhuis bij Vorm, om de dakkapel op de goede plek, en om
deuren, ramen, screens en een trap. Zijn keuzes:

- **Een gebouw van de kaart aanwijzen kan ook bij Vorm** (0.185.0), en het
  geldt bij Daken en panelen. Alles wat je aanwijst telt mee, ook een
  tuinhuis of carport los in de tuin (tot 30 m), op zijn echte plek, met een
  eigen ruimte op de begane grond.
- **Niet gokken, combineren** (0.186.0). Van elk dakvlak uit 3D BAG bewaart
  Daken ook de vorm van boven en de hoogte; een dakkapel komt uit waar zijn
  platte dakje ligt, en zonder plek tekent SunArc er geen. De plattegrond van
  OpenStreetMap neemt het dak, de hoogte en de dakvlakken van 3D BAG over
  als die het huis ook kent.
- **Deuren en ramen op de muur bij Kamers** (0.187.0), geen eigen stand: tik
  een muur aan; een binnenmuur krijgt een deur, een buitenmuur een raam of de
  voordeur. Een buitenmuur schuif je bij Kamers niet (dat blijft Vorm). Een
  opening ligt op een muurlijn en telt alleen zolang daar een muur is.
- **Een screen sleep je bij Apparaten naar een raam**; hij hangt dan voor dat
  raam op dezelfde etage.
- **De trap is een vak met een richting**, met treden en op de etage erboven
  het trapgat.

*Aangevuld in 0.262.4 (30 november 2026): Bewaard geldt voor de laatste
wijziging.* Een wijziging gaat een kleine seconde later naar de dienst. Was een
eerdere opslag in die tijd klaar, dan stond er al Bewaard en kon de laatste
wijziging verloren gaan. Een kamer verbergen of de straat draaien wacht namelijk
op Bewaard en laadt daarna de pagina opnieuw. In een test kreeg de dienst de
laatste wijziging dan niet. Nu blijft er Bewaren… staan zolang er een wijziging
wacht.

---

## 309. De deuren van de add-on ook op een eigen server (HEMS_DEUREN)

*Onderwerp: veiligheid · Status: geldig*

14 november 2026, versie 0.187.3. Ricardo: "Beta moet ook hetzelfde kunnen als
main, zodat ik het zelf kan gebruiken op de wand. De main op de Pi zet ik de
add-on uit." En: "ik kan de ingeleerde knoppen van de IR-afstandsbediening niet
bedienen."

*Waarom:* de deuren die SunArc naar Home Assistant laten schrijven, hingen aan
het token van de Supervisor. Dat bestaat alleen in de add-on. Op de NAS, een
eigen server, bleven ze daardoor altijd dicht: met de hand bedienen (235, 262,
265), schakelaars en IR-knoppen (297), stekkers op zon (267), witgoed, het
kinderslot (299), lijsten (216, 218), de klimaatbrug (210) en meldingen op de
telefoon (183). De IR-koppeling werkte wel; de knop mocht er alleen niet zijn.
Wie de NAS gebruikt als het huis zelf, mist zo alles wat de add-on kan.

*Besluit:*

- **Eén instelling, `HEMS_DEUREN`.** In de add-on staan de deuren open zoals
  voorheen, tenzij `HEMS_DEUREN=0`. Op een eigen server alleen met
  `HEMS_DEUREN=1`. Het is dezelfde schakelaar als in de add-on, met dezelfde
  regels per deur: elk apparaat moet de bewoner nog steeds zelf toelaten.
- **Meldingen op de telefoon horen erbij.** Ze hingen apart aan "is het de
  add-on", en gaan nu met dezelfde instelling mee.
- **Niet erbij** wat de Supervisor zelf vraagt: bijwerken en zoeken naar
  updates, de koppeling met Assist neerzetten, de stem in huis en de eigen
  poort. Dat kan op een eigen server niet.
- **Een waarschuwing bij het opstarten** op een eigen server: welke deuren
  open staan, dat twee installaties met open deuren op hetzelfde Home
  Assistant elkaars apparaten bedienen en meldingen dubbel sturen, en zonder
  inlog (`HEMS_OPEN=1`) dat iedereen kan bedienen.
- **Niet in het compose-bestand.** De NAS leest zijn eigen `.env`; de
  bewoner zet het daar zelf, zodat een uitrol het nooit voor hem beslist. Een
  gewijzigd compose-bestand zou bovendien de uitrol stilzetten tot iemand het
  met de hand kopieert ([20]).

*Kosten:* de grens van [15] (de schaduw schrijft niet) hangt nu aan een
instelling in plaats van aan de plek waar SunArc draait. Wie hem op een eigen
server aanzet, moet zelf zorgen dat er niet nog een installatie met open deuren
op hetzelfde huis draait. De tests van `startup.ts` houden vast dat een eigen
server zonder de instelling dicht blijft.

## 310. Geen nieuwe functies tot januari, en één plek per onderwerp

*Onderwerp: visie en principes · Status: geldig*

12 tot 14 november 2026. Arno, de tester die het meest meldde, schreef op 12
november in issue 164 dat de samenhang lastig te doorgronden is, dat er veel
schermen zijn met net weer andere informatie, en dat hij niet goed kan zien
waar SunArc mee bezig is. Ricardo: "het is een spaghetti geworden van
instellingen". Vanaf dat moment: geen nieuwe functies, eerst kwaliteit en
gebruiksgemak.

*Waarom:* een kwaliteitsrapport van 13 en 14 november (niet in de repo) liep
de app, de code, GitHub en de meldingen na. De kern:

- In 24 dagen kwamen er 212 versies uit, 57 daarvan in de week dat testers
  meekeken. Elke melding werd opgelost met iets erbij, nooit met iets eraf.
- De regeling is op twaalf plekken te vinden. De belangrijkste keuze, wat een
  kamer regelt, zit vijf tikken diep onder Je huis.
- Acht onderwerpen zijn op meer dan één plek in te stellen, zoals de kaart van
  je huis en een laadpaal toevoegen, elk op drie plekken.
- Vijf pagina's zeggen elk op hun eigen manier hoe ver je huis is.
- De code zelf is gezond: weinig dood en weinig gekopieerd. Wel is het huis
  vijf keer getekend, en heeft het script van de app geen lint, geen
  typecontrole en weinig tests.
- Van de 27 uitkomsten van meldingen waren er 25 "opgelost". "Later" is nooit
  gezegd.

*Besluit:*

- **Geen nieuwe functies tot januari.** Een fout repareren mag. Een versie die
  een scherm toevoegt, haalt er een weg.
- **Eén plek per onderwerp.** De instellingen worden vier groepen: Je huis,
  Klimaat, Energie, en App en bewoners.
  - Kamers en indeling gaat als eerste weg, zodra Je huis tekenen ([308]) is
    goedgekeurd.
  - Comfort, Regeling en Verwarmen en koelen worden samen Klimaat, met per
    kamer één blad. De naam Regeling verdwijnt.
  - Een apparaat stel je in op zijn eigen kaart, op de tab Apparaten en met een
    tik in het huis. Toevoegen staat alleen daar.
  - Wat je huis kan wordt de ene pagina die zegt hoe ver je huis is, met de
    waaier erin. Nog te doen, Hoe ver je huis is en Klaarzetten gaan erin op.
  - Inrichten gaat van 23 naar ongeveer acht stappen.
- **Op Thuis staat altijd wat SunArc nu doet of zou doen.**
- **De schaduwpagina blijft, als De motor,** achter zeven tikken op het
  versienummer bij Over deze app, in de vorm van de app. Vanaf de dag dat
  SunArc zelf regelt, toont ze wat hij deed in plaats van wat hij zou doen.
- **Tot januari gaat er niets meer naar de testers.** 0.178.2 was de laatste
  uitgave; Ricardo, 15 november: "ik breng niks meer naar de testers
  voorlopig". Reparaties blijven op beta, ook een echte fout. Vanaf januari
  krijgen testers hooguit één versie per week, na een week op beta. Melden
  staat in de add-on tot januari op pauze (0.178.2), met een uitleg en een
  dankwoord.
- **Elke melding wordt eerst gewogen:** fout, vraag, wens of apparaat. Een fout
  wordt gerepareerd. Een wens krijgt het label *later* en wacht tot er drie
  dezelfde zijn. Een issue waarin de bouwer het laatste woord heeft, krijgt
  *wacht-op-melder* en gaat na een week stilte dicht.
- **Duits komt na de herindeling** ([172]).
- **Echt regelen wordt pas gebouwd na de analyse van de dataset.** De dertig
  winterdagen beginnen op 1 december. Vanaf 1 januari de analyse en het
  bewijsrapport ([64]), daarna het bouwen en eind januari de overstap. Het oude
  systeem gaat na de overstap uit.

*Kosten:* tot januari komt er voor testers niets nieuws bij, en melden kan
alleen nog rechtstreeks op GitHub. Januari wordt vol: de analyse, het bouwen
voor echt regelen en de laatste stappen van de herindeling vallen samen. Knelt
het, dan gaat de regeling voor.

## 311. Lezen van binnenuit op een eigen server (HEMS_LOKAAL_LEZEN)

*Onderwerp: veiligheid · Status: geldig*

15 november 2026, versie 0.187.5. Ricardo: "hoe kan ik zorgen dat je goed kan
meekijken op de NAS zoals in de Pi". Sinds [147] vraagt de hele app een inlog,
ook kijken. Wie op de NAS zelf is (via SSH), kon daardoor alleen het logboek en
de bestanden lezen, niet wat de app laat zien: welke apparaten het huis kent,
wat er bediend mag worden, wat de regeling denkt.

*Besluit:*

- **`HEMS_LOKAAL_LEZEN=1`** laat een verzoek zonder inlog toe als het alleen
  leest (GET of HEAD) en van de server zelf komt (127.0.0.1). Binnen de
  container is dat `docker exec`; van buitenaf, ook via de reverse proxy of
  Tailscale, komt een verzoek nooit van 127.0.0.1 binnen de container.
- **Bedienen vraagt altijd een inlog.** Een POST van 127.0.0.1 krijgt nog
  steeds 401.
- **Alleen met een eigen inlog** (een eigen server). In de add-on staat Ingress
  ervoor, en met `HEMS_OPEN=1` is er niets om langs te gaan.
- **Een waarschuwing bij het opstarten** als het aan staat.

*Kosten:* wie op de server een shell heeft, kan alles lezen wat de app laat
zien, zonder iemands sessie. Dat kon hij al via de bestanden; nu is het wat de
app ervan maakt. Het staat uit tenzij de bewoner het aanzet.

## 312. De wintertest is van dit huis; een nieuw huis leert, kijkt mee en regelt als de bewoner dat kiest

*Onderwerp: visie en principes · Status: geldig*

15 november 2026. Ricardo, bij de schets van wat SunArc doet op Thuis: "er
wordt steeds over de 30 dagen wintertest gesproken. Dit is een eenmalige test
die mijn oude yaml systeem controleert. Niet iets wat vast in sunarc komt. Een
nieuwe gebruiker heeft het oude systeem niet en we gaan die geen 30 dagen
winter af laten wachten."

[64] is op 1 oktober geschreven voor dit ene huis: pas schakelen na dertig
winterdagen en met alle functies gezien, omdat de oude regeling zolang als
vergelijking dient. Daarna is het ongemerkt een belofte aan elke gebruiker
geworden. De app zegt het op vier plekken: de rondleiding ("Na 30 winterdagen
weet het genoeg om zelf te regelen"), Regeling › Klimaat ("Winterdagen: 0 van
30"), Wat je huis kan en Hoe ver je huis is. Het kwaliteitsrapport nam het
over, en de schets van het blad op Thuis ook.

*Besluit:*

- **De dertig winterdagen zijn het bewijs voor dit huis, één keer.** Ze
  toetsen de regeling tegen de oude regeling van Ricardo. [64] blijft daarvoor
  gelden, en de datasetmeter telt gewoon door vanaf 1 december. Het is geen
  regel van het product.
- **Een nieuw huis gaat per kamer door drie standen, zonder kalender.**
  *Leert*: een paar dagen meten, tot de kamer een paar keer is verwarmd of
  gekoeld. *Kijkt mee*: SunArc zegt wat het zou doen, en de bewoner ziet op
  Thuis in hoeveel kamers dat gelijk is aan wat er in huis gebeurt. Dat is zijn
  eigen bewijs. *Regelt*: de bewoner zet het zelf aan, per kamer. Valt SunArc
  stil, dan neemt de eigen thermostaat het over.
- **Per richting.** Wie in de zomer begint, kan koelen laten regelen;
  verwarmen leert de app bij de eerste koude dagen.
- **Uit de gegevens van dit huis komt een basis voor elk huis.** De analyse in
  januari levert twee dingen: het bewijsrapport tegenover de oude regeling, en
  de basis. Die basis is: regels waarvan bewezen is dat ze goed beslissen,
  veilige standaardinstellingen (marges, pauzes, minimale draaitijden) en
  beginwaarden per soort huis en soort verwarming.
- **De basis is een begin, geen waarheid.** Eén huis is één meting: een kamer
  met vloerverwarming of weinig isolatie kan een paar keer sneller of trager
  zijn dan de woonkamer hier. De app stelt de beginwaarden bij met wat hij in
  het huis zelf meet. Hoe langer hij draait, hoe meer de eigen waarden van het
  huis de basis vervangen.
- **De teksten volgen.** Het blad op Thuis krijgt geen teller van winterdagen.
  De vier plekken in de app die elke gebruiker dertig winterdagen beloven,
  worden aangepast in de versie die de strook op Thuis brengt.

*Wat afviel:*

- **Elke gebruiker dertig winterdagen laten wachten.** Wie in maart begint,
  wacht dan tot de volgende winter, zonder oude regeling om mee te vergelijken.
  SunArc levert zo het eerste jaar alleen inzicht.
- **De gegevens van dit huis als waarheid voor andere huizen.** Het is één
  huis, met radiatoren op 60 °C en twee airco's.

*Kosten:* de maat waarmee een kamer van *Leert* naar *Kijkt mee* gaat, en
wanneer de app zegt dat een kamer klaar is om te regelen, is nog niet bepaald.
Dat hoort bij de analyse in januari. De stand *Leert* bestaat voor klimaat nog
niet: de app zegt nu vanaf de eerste dag wat hij zou doen. De weg naar zelf
regelen in Hoe ver je huis is ([214]) telt winterdagen en moet dan ook anders.
Tot januari wordt er niets aan de regeling gebouwd ([310]). Beginwaarden uit
meer huizen dan dit ene vragen dat gebruikers gegevens delen: daar hoort een
eigen besluit bij.

*Aangevuld in 0.232.0 (23 november 2026):* de laatste twee plekken met
winterdagen volgen nu ook. De weg naar zelf regelen bij Wat je huis kan telt
alleen winterdagen in een huis met een oude regeling ernaast (`api/site` ›
`migrating`, dus `migration.legacyExplanation` in de configuratie). In elk ander
huis gaat hij van *Meekijken begint* via *Nu* naar *Zelf regelen, per kamer, als
jij dat kiest*, zonder winterdagen en zonder *Klaar om over te nemen*. De
melding bij 10, 20 en 30 winterdagen komt ook alleen in het huis met de oude
regeling. Wanneer een kamer klaar is om te regelen, blijft voor januari.

## 313. Op Thuis staat vast wat SunArc doet, en de kop zegt alleen wat echt gebeurt

*Onderwerp: weergave · Status: geldig*

15 november 2026, versie 0.188.0. Het kernpunt van de trouwste tester (issue
164): "niet makkelijk kunnen zien waarmee het bezig is". Dat SunArc het klimaat
nog niet schakelt, stond als klein woord *kijkt mee* verspreid over de app, en
op Thuis alleen als wisselende slotzin in de kop. Wat SunArc zou doen, stond
wel op het kamerblad, de apparaatkaarten en Vandaag, maar niet op de plek waar
iedereen begint. Stap 1 van de kwaliteitsronde ([310]). Schets:
`design/app2/Wand-Thuis-Doet.html` en `Tel-Thuis-Doet.html`.

*Besluit:*

- **Een vaste strook op Thuis.** Op de wand één regel van 44 punten tussen het
  huis en de vraagbalk: *SunArc kijkt mee*, één zin, en hoeveel kamers gelijk
  zijn. Het vak van het huis wordt daar 16 punten lager. Op de telefoon twee
  korte regels tussen het huis en de stromen, met *schakelt je klimaat nog
  niet* erbij. De stip heeft de kleur van de waaier ([214]): ijs kijkt mee,
  mint regelt.
- **De zin, in deze volgorde:** wat SunArc nu anders zou doen ("Zou de
  badkamer nu niet verwarmen"); anders waar het op wacht ("Zou de zolder
  verwarmen zodra er zon over is"); anders "Zou nu hetzelfde doen".
- **Gelijk is: nu dezelfde kant op.** Allebei verwarmen, allebei koelen of
  allebei niets. Een kamer die wacht, doet nu niets. Een apparaat dat van
  SunArc zijn minimale draaitijd nog moet afmaken, draait ook bij SunArc nog
  door. Een apparaat dat niet zegt of het bezig is, is bezig zolang zijn doel
  niet gehaald is. Met de hand overgenomen of zonder meting telt een kamer
  niet mee.
- **De kop zegt alleen nog wat er in huis echt gebeurt**, zolang SunArc
  meekijkt. "Het huis wacht op zon" stond er ook als alleen SunArc wachtte en
  in huis niets; dat zegt nu de strook. De slotzin "Het huis kijkt nog mee" is
  weg. Wat de bewoner met de hand overnam, is echt en blijft in de kop.
- **Een tik opent het blad *Wat SunArc doet*:** de stand met de balk van
  Regeling › Klimaat en sinds wanneer SunArc meekijkt, per kamer wat er nu in
  huis gebeurt naast wat SunArc zou doen, de apparaten op zon met hun stand, en
  de weg naar Vandaag. Boven de zeven kamers staan alleen de kamers die anders
  zijn, zodat de wand niet schuift.
- **Zonder kamers die meedoen** zegt de strook wat het eerste apparaat op zon
  doet. Is er ook daarvan niets, dan is er geen strook.
- **De dertig winterdagen zijn uit de teksten** ([312]): de rondleiding,
  Regeling › Klimaat (ook de teller) en Wat je huis kan.

*Wat afviel:* een regel onder de zin van de kop (te krap naast het dak) en de
stand in de begroeting (dan schuift de stand van het huis op de telefoon weg).
Een strook van twee regels op de wand: die maakte het huis 6% kleiner. Een
stand *Leert*: voor klimaat zegt SunArc vanaf de eerste dag wat het zou doen
([312] brengt hem later terug als echte stand). Licht en screens in het blad:
die bedient de bewoner zelf.

*Kosten:* het blad haalt de datum van het meekijken op uit de terugblik, pas
als iemand het opent. De kop is rustiger als SunArc wacht: "Rustige ochtend"
waar eerst "Het huis wacht op zon" stond. Hoe ver je huis is houdt zijn weg
naar zelf regelen met winterdagen, en de melding bij 10, 20 en 30 winterdagen
blijft: die hangen aan de datasetmeter en veranderen met [312] in januari.
Voor de testers verandert er tot dan niets ([310]).

*Aangevuld 16 november 2026, versie 0.190.2,* na de terugblik op stap 1:

- **De strook is er alleen zolang SunArc meekijkt.** Regelt SunArc zelf, dan
  is wat het doet hetzelfde als wat er gebeurt, en zegt de kop het al. De
  stand *Regelt* en de strook voor een huis met alleen apparaten op zon zijn
  weg: zonder kamers die meedoen is er geen strook.
- **De vakken per kamer zijn hele zinnetjes.** Onder *SunArc zou* stond *Ook
  niets*, en dat las niet door. Nu: "Nest (beneden) staat op 20° en staat
  stil" naast "Niets doen", "Hetzelfde doen", "Verwarmen naar 20° met de
  airco zolder", "Wachten, en verwarmen zodra er zon over is".
- **De stand van het huis zegt niet meer *zou bijspringen*.** Staat de airco
  in huis uit, dan hoort wat SunArc zou doen in de strook en niet in de
  stand. Helpen bij de cv zegt om dezelfde reden *Zou helpen sinds 07:36* en
  *zou 1× helpen*, zolang SunArc de airco's niet schakelt.
- **Een kamer die mee verwarmt met de thermostaat van een andere kamer**
  ([314]) heet in de bel niet meer "Niets houdt de wasruimte op temperatuur"
  maar "De wasruimte verwarmt mee met Nest (beneden)", met *Laat zo*.
- In het lichte thema zijn de wolken grijs en is de stand in de strook
  donkerblauw: wit en ijsblauw vielen daar weg.

## 314. Wat niet klopt, staat in de bel met een knop

*Onderwerp: weergave · Status: geldig*

15 november 2026, versie 0.189.0. In elk logboek dat een tester meestuurde
stond zes keer "Uit de app niet overgenomen: 3 × 25 A, maar 0 stroommeters per
fase gevonden". De app wist een week dat er iets niet klopte en zei het alleen
tegen het logboek. [7] zegt dat een fout luid faalt; in de praktijk hoorde
alleen het logboek het. De dienst schreef 46 waarschuwingen weg die de bewoner
nooit zag. Stap 1 van de kwaliteitsronde ([310]). Schets:
`design/app2/Wand-Meldingen-Klopt.html` en `Tel-Meldingen-Klopt.html`.

*Besluit:*

- **Drie groepen worden een melding in de bel** ([136]), en tellen mee in het
  getal:
  - *Je koos iets, en SunArc kon het niet overnemen.* De zekering zonder
    stroommeters per fase, een apparaat dat op zon moet helpen zonder vermogen,
    een apparaat dat geen klimaatapparaat is of waarvan Home Assistant niet zegt
    wat het kan, en een kamer waar alleen iets op zon helpt.
  - *SunArc deed iets, en het lukte niet.* Terugzetten na met de hand,
    aanzetten op zon, een geplande taak.
  - *Iets van buiten komt niet binnen.* De weersverwachting van de bron die de
    bewoner koos, pas na zes uur: een korte storing is geen melding.
- **De vorm van de bel blijft:** een titel die zegt wat er is, één zin met het
  gevolg, en één knop naar de plek waar je het oplost.
- **Vanzelf weg.** De eerste groep volgt elke ronde uit de keuzes van nu, dus
  de melding schuift naar Eerder zodra de keuze klopt ("De zekering telt weer
  mee"). De tweede gaat weg als het daarna wel lukt, of na een halve dag (een
  geplande taak na een dag).
- ***Laat zo*** staat alleen bij iets dat een keuze kan zijn die mag blijven:
  een kamer waar alleen een airco op zon helpt, en een apparaat dat geen
  klimaatapparaat is. De melding komt dan niet terug zolang het zo blijft.
- **Het logboek krijgt het ook nog**, voor wie een melding deelt.

*Wat afviel:* wat over de server gaat (de deuren open, lezen zonder inlog,
zonder Ingress) als melding: dat is voor wie de server beheert en blijft in
het logboek. Elke melding weg te tikken met *Laat zo*: dan wordt een echte
fout vergeten. De meldingen ook op Thuis of op de pagina zelf: op Thuis staat
net de strook ([313]), en de pagina's worden in stap 3 opnieuw gebouwd.

*Kosten:* wat mislukte, zegt niet welk apparaat het was: de ronde die
terugzet, meldt alleen dat het niet lukte. De melding zegt dan "Een airco of
thermostaat staat nog met de hand". Het register van wat mislukte wordt niet
bewaard: na een herstart is het leeg, en wat nog steeds mislukt, meldt zich
opnieuw. De 77 fouten die ook alleen naar het logboek gaan, zijn hiermee nog
niet zichtbaar.

## 315. De boiler staat in de tekening met zijn temperatuur, zijn doel en zijn stroom

*Onderwerp: weergave · Status: geldig*

16 november 2026, versie 0.190.0. Issue 168: "Zou mooi zijn als je in de
animatie kan zien hoe warm de boiler is en wat de doeltemperatuur is. Ook mooi
als hiervan de energiestroom zichtbaar is." De boiler stond al als witte tank
in zijn kamer, met een strook die zegt hoe warm hij is ([186]), en er is een
kaart op Thuis ([189]). Er stond geen getal bij, er liep geen stroom naartoe,
en een boiler zonder kamer stond nergens in het huis: wie hem toevoegde bij
Apparaten op zon, zag hem daarna niet terug. Stap 1 van de kwaliteitsronde
([310]). Schets: `design/app2/Wand-Boiler.html` en `Tel-Boiler.html`.

*Besluit:*

- **Een label bij de boiler**, zoals bij de panelen en de laadpaal: hoe warm hij
  is, waar hij heen gaat en waarvan. "52°, naar 60° op zon, 2,0 kW". Altijd,
  ook als hij niets doet: "60°, warm genoeg", of "48°, wacht op zon, doel 60°".
  Zonder temperatuursensor staat er zijn naam en "geen temperatuur". Het
  vermogen staat er alleen bij als er een meter is.
- **De stroom naar zijn kamer** als hij verwarmt: goud van de zon, violet van
  het net, zoals de andere lijnen.
- **Zonder kamer een vaste plek:** op de begane grond, in de kleinste ruimte.
  Zo is elk toegevoegd apparaat te zien zonder dat de bewoner eerst een plek
  kiest. Geeft hij hem later een kamer, dan staat hij daar. Ook de kaart op
  Thuis toont een boiler zonder kamer.
- **De jacuzzi krijgt hetzelfde label**, bij zijn plek in de tuin.
- **Ook op de telefoon**, kleiner, naast het label van de panelen.

*Wat afviel:* het label alleen als hij verwarmt (dan zie je de temperatuur
meestal niet, en daar vroeg de melder om), alleen de temperatuur zonder doel,
en een melding in de bel die om een plek vraagt in plaats van een vaste plek
(een extra stap voor iets dat de app zelf kan).

*Kosten:* de plek zonder kamer is geraden: de kleinste ruimte beneden is vaak
de hal of de berging, maar niet altijd waar de boiler hangt. De labels in de
tekening letten niet op elkaar: het label van de boiler staat boven dat van de
thuisaccu, en kan in een ander huis iets anders raken. Een tik op de boiler
opent nog niets eigens; zijn kaart staat bij Apparaten.

## 316. De woordenlijst: één woord per ding

*Onderwerp: weergave · Status: geldig*

16 november 2026. Voor één ding stonden er meer woorden in de app, en één
woord betekende meer dingen. De tester die afhaakte, schreef dat hij op elk
scherm "net weer andere info" zag. Stap 1 van de kwaliteitsronde ([310]): de
woorden kiezen. Doorvoeren gebeurt per scherm dat opnieuw gebouwd wordt, in
stap 3; nieuwe teksten houden zich er nu al aan.

*Besluit:*

| Ding | Het woord | Wat verdwijnt |
| --- | --- | --- |
| Wie iets doet | **SunArc** doet; **je huis** is het gebouw | "Het huis kijkt mee", "Het huis zegt wat het zou doen". De ik-vorm blijft alleen bij de assistent als je ermee praat |
| De stand van SunArc voor klimaat | **Leert**, **Kijkt mee**, **Regelt** ([312]) | *Kijkt mee* als stand van een apparaat |
| De taak van een apparaat in een kamer | **Houdt op temperatuur**, **Helpt op zon**, **Doet niet mee** | Alleen kijken, Slim, Niet geregeld, Eigen regeling |
| Zelf iets bedienen | **Met de hand** | "Jij hebt het overgenomen", handmatig |
| Waar de vorm van je huis vandaan komt | **3D-kaart**, **Plattegrond**, **Zelf tekenen** | OpenStreetMap als naam; dat staat er klein bij als herkomst |
| De regeling | **Klimaat** ([310]) | Regeling, Comfort, Verwarmen en koelen en De regeling als naam van een plek |
| Instellen | **Instellingen** is de plek, **Inrichten** de eerste keer | Klaarzetten: dat gaat op in Wat je huis kan ([310]) |
| Wat SunArc anders zou doen dan er gebeurt | **gelijk** en **anders** ([313]) | |
| Wat op zon gaat | **op zon** | op eigen zon, zon over als naam |

*Wat afviel:* "Het huis doet" (warmer, maar de strook en de bel zeggen SunArc,
en *je huis* is dan twee dingen), teksten zonder onderwerp (kort, maar soms
onduidelijk wie het doet), *Alleen kijken* als taak (lijkt op *Kijkt mee*, en
dat was de verwarring), *Regelt, Helpt, Uit* (*Uit* leest alsof het apparaat
uit staat), en OpenStreetMap als naam van een keuze.

*Kosten:* de app heeft ruim vijfduizend teksten per taal, en de oude woorden
staan er nog in tot stap 3. Een test die de afgevallen woorden weert, kan pas
als ze weg zijn. Het Engels krijgt dezelfde lijst zodra de Nederlandse is
doorgevoerd.

## 317. Klimaat per kamer in één blad; Kamers en indeling is weg

*Onderwerp: weergave · Status: geldig*

17 november 2026. Wat er in een kamer verwarmt en koelt, stond op drie
plekken: hoe warm bij Comfort, welk apparaat wat doet bij Kamers en indeling
onder Verwarmen en koelen, en Helpen bij de cv bij Regeling. Wie één kamer
wilde regelen, moest langs alle drie. Stap 3 van de kwaliteitsronde ([310]),
schets Wand-Klimaat-Kamer (goedgekeurd), met Je huis als de plek voor het
gebouw (schets Wand-Huis-Aanvulling, 0.191.0).

*Besluit:*

- **Comfort heet Klimaat.** Per kamer één blad: links *Hoe warm* (de schuif
  zoals hij was, op zon en koelen van het net), rechts *Wat ervoor zorgt*: de
  apparaten met hun taak (*Houdt op temperatuur*, *Helpt op zon*, *Doet niet
  mee*, [316]), wat er aan de cv hangt, waarmee de kamer meet en of hij een
  eigen regeling heeft of meedoet met een andere kamer. Onder een airco die de
  ketel kan helpen een schakelaar *Helpt ook de cv*.
- **Kamers zonder eigen regeling** staan bij *Andere kamers*, met hetzelfde
  blad zonder de schuif: daar kies je wat er verwarmt en of hij meedoet.
- **Onder Het hele huis** komen *Helpen bij de cv* (van Regeling) en een regel
  *Soort verwarming* naar Energie, waar hij al stond: niet dubbel instellen.
- **Kamers en indeling is weg.** Het gebouw (etages, kamers, buiten,
  verborgen apparaten, de thuisaccu) staat bij Je huis; daar kan nu ook een
  apparaat buiten staan, bij de voordeur of in de garage, en een plek zonder
  gebied in Home Assistant komt er dan bij ([269]). Een oude link
  (`indeling.html#zolder/warmte`, een melding, een bladwijzer) komt op de goede
  plek uit.
- **Regeling houdt alleen Apparaten op zon**, met een regel naar Klimaat. Die
  verhuist later in stap 3 naar Apparaten.

*Hoe:* de code van Verwarmen en koelen verhuisde ongewijzigd naar een eigen
bestand (`warmte.js`), zodat het geteste gedrag meeging; Klimaat geeft het de
kamer en bewaart zoals Kamers en indeling deed, met de hele indeling. De
paginatests van Verwarmen en koelen lopen nu op Klimaat.

*Wat afviel:* een aparte pagina Klimaat naast Comfort (twee plekken voor één
kamer), het blad van Verwarmen en koelen herschrijven (meer risico, hetzelfde
gedrag), en de soort verwarming ook bij Klimaat laten kiezen (dan staat hij op
twee plekken). De bestandsnaam `comfort.html` bleef: oude links en de dienst
wijzen ernaar.

*Op de wand past het blad zonder scrollen:* per apparaat één regel met zijn
naam, wat het is en de taak ernaast; meten, de regeling en de zones staan achter
één regel *Meten en regeling*, met waarmee de kamer nu meet erin. Verwarmen en
koelen per dagdeel staan naast elkaar.

*Kosten:* de schets zette *Gemeten met* als keuze in de kop; nu is het die
regel. De uitleg onder *Helpt op zon* staat niet meer onder het apparaat. Het
slepen van een apparaat naar een andere kamer in een lijst is weg: in Je huis
sleep je op de tekening.

## 318. Een apparaat stel je in op zijn kaart; Regeling is weg

*Onderwerp: weergave · Status: geldig*

17 november 2026. Iets op zon zetten kon op vier plekken (Regeling › Apparaten
op zon, Toevoegen › Stekkers, Inrichten, Klimaat), en een slimme stekker kon
geen kamer krijgen: hij stond niet eens in het huis. Op de kaart van de stekker
stond "Zet hem op zon bij Regeling": de app wist wat je wilde en stuurde je weg.
Stap 3 van de kwaliteitsronde ([310]), schets Wand-Apparaat-Kaart (goedgekeurd),
keuzes Ricardo: op zon in het blad, laden en de thuisaccu op hun kaart, Toevoegen
maakt meteen klaar, en Waar staat hij? in het blad.

*Besluit, versie 1 (0.193.0):*

- **Het blad van een apparaat begint met wat je instelt**, in groepen regels:
  *Waar* (Waar staat hij?), *Op zon* (de schakelaar, wat hij trekt, minstens per
  dag en uiterlijk klaar om) en *Met de hand* (of SunArc hem mag schakelen).
  Daaronder, als dat kan, het bedienen zoals het was. Voor een stekker, witgoed
  en een boiler of jacuzzi. Wat uit het instellingenbestand komt, staat er als
  "Staat in het instellingenbestand", zonder schakelaar: daar gaat het bestand
  voor.
- **Waar staat hij?** toont dezelfde kamers als Je huis, per etage met Buiten,
  en bewaart in dezelfde indeling. Het is één keuze met twee ingangen, geen
  tweede instelling.
- **Een slimme stekker is een apparaat in het huis**, ook als hij niet op zon
  staat (de dienst voegt hem toe zoals de lampen achter een schakelaar, [297]).
  Zo krijgt hij een kamer, bij Je huis en in zijn blad, met het gebied uit Home
  Assistant als voorstel.
- **Toestaan met de hand is een schakelaar**, in plaats van de knop Toestaan en
  het linkje Intrekken. Op zon is ook de toestemming ([290]).
- **Regeling is weg.** Klimaat en Helpen bij de cv stonden al bij Klimaat
  ([317]); op zon staat nu bij elk apparaat. Een oude link komt op de goede plek
  uit; Instellingen heeft een tegel minder.

*Versie 2 (0.194.0, 18 november):* de auto, de laadpaal en de thuisaccu openen
hun blad bij Apparaten, met dezelfde keuzes als eerst bij Energie (laden.js en
thuisaccu.js tekenen ze daar ook). Een laadpaal kreeg een eigen kaart bij Auto en
laden. Wat SunArc vond met een schakelaar en een ander apparaat kiezen staan in
een eigen blad, dat Toevoegen › Auto en laden en › Thuisaccu openen. Energie
houdt de panelen, de aansluiting, de meters, de prijzen en de verwarming; een
oude link naar Energie › Auto of › Thuisaccu komt bij Apparaten uit.

*Versie 3 (0.195.0, 18 november):* Toevoegen maakt klaar in plaats van door te
sturen. Van de negen knoppen stuurden er zeven door, en Warm water, Witgoed en
Stekkers kwamen op Apparaten uit zonder dat er iets gebeurde. Schets
Wand-Toevoegen-Klaar en Tel-Toevoegen-Klaar, goedgekeurd door Ricardo.

- **Drie kolommen op de wand:** links de soorten met wat nieuw is of klaar
  staat, in het midden wat SunArc van die soort vond (nieuw bovenaan, wat klaar
  is met een vinkje), rechts het blad om hem meteen klaar te zetten. Op de
  telefoon zijn het drie stappen, met het blad van onderen.
- **Het blad gebruikt dezelfde regels als de kaart** (Waar, Op zon, Met de
  hand). Er komt geen tweede instelling bij: het is dezelfde keuze, die je hier
  al kunt maken voordat het apparaat een kaart heeft.
- **Klaar is: het staat ergens.** Een apparaat zonder kamer is nieuw; *Zet
  klaar* opent Waar staat hij?. Witgoed en een boiler zijn ook klaar als ze op
  zon staan. Een stekker met een kamer is klaar, ook als hij niet op zon staat:
  eerst bleef die voor altijd nieuw. Een schakelaar is klaar als hij is
  ingesteld, een auto, laadpaal of accu als hij meedoet. De teller op de knop
  Toevoegen bij Apparaten telt hetzelfde.
- **Een klimaatapparaat**: waar hij staat kies je hier, wat SunArc ermee doet
  bij Klimaat (keuze Ricardo, 18 november: één plek voor de taak).
- **Verbergen in plaats van Dit is geen apparaat**, voor een stekker,
  schakelaar of apparaat zonder kamer. Verborgen staat nergens meer: niet bij
  Nieuw gevonden, niet in het huis, niet als kaart, niet in de bel. Onder in de
  lijst staat *Verborgen*, met *Terughalen*. Een apparaat gaat in de
  `verborgen` van de indeling (zoals in Je huis), een schakelaar in `geen` van
  zijn keuzes; `api/schakelaars` geeft de verborgen schakelaars nu mee.

*Wat afviel:* "Wat zit erin?" bij een stekker uit de schets: de dienst kent
voor een stekker nog geen soort ding, en dat zou een nieuwe instelling zijn. En
een eigen knop Zet klaar die bewaart: de regels bewaren meteen, net als op de
kaart, dus Zet klaar opent alleen wat nog mist.

*Wat afviel:* een overzicht van alles op zon naast de bladen (een tweede plek
voor dezelfde schakelaar), en Waar staat hij? alleen via Je huis (een stap meer
voor wie op zijn kaart begint).

*Kosten:* het blad van een stekker is langer; op de wand schuift het blad als
de stekker ook met de hand kan. Een boiler uit het instellingenbestand zet je
hier niet van zon af, net als eerst bij Regeling (daar deed de schakelaar
niets).

*Aangevuld in 0.262.4 (30 november 2026): typen en bewaren in een blad.* In de
bouwcontrole op GitHub verdween de maat van de thuisaccu. Dat kon een bewoner
ook gebeuren, bij Toevoegen en Apparaten.

- **Niet tekenen onder de vinger:** zolang de cursor staat in een veld dat pas
  na het typen bewaart (de maat van de thuisaccu, de accu van de auto, de tijd
  van Kabel vergeten, het vermogen van een stekker), wacht het tekenen. Het
  komt 400 ms na het verlaten van het veld, want een tik op een knop verlaat
  eerst het veld en telt niet als de knop dan vervangen wordt. Een ander blad
  openen of sluiten bewaart eerst wat er staat. Wat afviel: na het tekenen de
  waarde terugzetten. De browser ziet die niet als getypt en bewaart hem niet.
- **Eén voor één bewaren bij de aansluiting:** een keuze die begon terwijl de
  vorige nog bewaard werd, ging uit van de oude gegevens en wiste die keuze.

*Aangevuld in 0.263.0 (30 november 2026): ook witgoed, zonder op zon.* Nieuw
witgoed kon bij Toevoegen alleen op zon. Wie dat niet wilde, hield het bij Nieuw
gevonden. Ricardo koos een kamer kiezen én verbergen. Afgevallen: alleen
verbergen (dan zie je de machine nergens meer), alleen een kamer, en wachten.

- **Een wasmachine, droger of vaatwasser staat nu altijd in het huis,** net als
  een slimme stekker (`witgoed-huis.ts`), met het gebied van Home Assistant als
  voorstel voor de kamer. Staat hij op zon, dan is hij er al: dezelfde id,
  dezelfde startsensor of hetzelfde apparaat komt er niet nog eens bij.
- **Waar staat hij? en Verbergen** staan in het bestaande blad, dus er komt geen
  scherm bij. Verbergen kan alleen als hij niet op zon staat. Anders start een
  machine die nergens meer te zien is. Verborgen witgoed is ook niet te kiezen
  bij De zon verdelen.
- **De stand** komt van de bedrijfsstatus. Meldt het apparaat die niet, dan
  staat er "meldt nog niets". SunArc bedient hierdoor niets extra.
- **Eén keer tellen:** zonder kamer staat witgoed ook bij de apparaten zonder
  soort; daar telt het niet mee.

## 319. Met de hand: drogen en ventileren met een airco, en het tuinhuis

*Onderwerp: veiligheid · Status: geldig*

18 november 2026. Met de hand kon een airco alleen verwarmen of uit (besluit
[235]), en het tuinhuis, sinds 14 november één `climate.tuinhuis` in Home
Assistant met de haard en de terrasheater, kon in SunArc alleen meekijken: het
hoort bij geen regeling. Keuzes Ricardo (18 november): het tuinhuis met de hand,
nu; bij de airco's Drogen en Ventilator, zwaaien en de ventilatorstand niet.
Zelf regelen blijft na 31 december ([310]).

*Besluit (0.196.0):*

- **Een airco met de hand op drogen of alleen ventileren**, naast verwarmen en
  koelen, als hij die stand kent. Direct, zonder de knoppen van de regeling en
  zonder temperatuur, met een eind (een uur, twee uur of tot het dagdeel; geen
  "tot het doel"). Wat er met de hand op stond, gaat eerst terug. Aan het eind
  gaat hij uit, maar alleen als hij nog zo staat: zette iemand of de regeling
  hem intussen anders, dan wint die.
- **Klimaat buiten de regeling met de hand**, zoals het tuinhuis: een
  `climate.` in het huis die geen apparaat van de regeling is, geen
  radiatorknop en geen airco van de hand, en die alleen kan verwarmen.
  Verwarmen naar een doel binnen zijn eigen bereik, met één van zijn eigen
  voorinstellingen (welke kachel), tot een tijd; daarna uit, alleen als hij nog
  zo staat. *Zet uit* is meteen uit. Dit gaat niet via de knoppen van het oude
  systeem, dus ook als klimaat via je eigen regeling (Functies › Praten) uit
  staat. De regelaar in Home Assistant doet de rest, ook veilig uit.
- **De knop zegt wat hij doet:** staat een airco met de hand aan, dan heet de
  knop *Uit, terug naar je regeling* in plaats van *Terug naar je regeling*
  (punt van 15 november).
- **De deur in de dienst** (`isHandCall`) wordt alleen hiervoor breder:
  `set_hvac_mode` op `dry` of `fan_only` voor de airco's van de hand (lijst
  `standen`), en voor klimaat buiten de regeling (lijst `los`, met zijn
  voorinstellingen) `set_hvac_mode` heat of off, `set_temperature` van 5 tot
  30, `set_preset_mode` met één van zijn eigen voorinstellingen, en
  `turn_off`. Alleen met de deuren open (add-on of `HEMS_DEUREN`, [309]), en
  altijd met een eind van hooguit twaalf uur.

*Wat afviel:* zwaaien en de ventilatorstand (keuze Ricardo). De voorinstelling
na het eind terugzetten: het tuinhuis gaat uit, welke kachel hij volgende keer
neemt, kies je dan opnieuw.

*Kosten:* Helpen bij de cv staat niet in het blad zolang de airco droogt of
ventileert; met verwarmen is het blad van een airco met dat blok op de wand nog
te hoog (al zo sinds besluit [303]).

## 320. Een zone is een deel van de kamer, geen kamer

*Onderwerp: weergave · Status: geldig*

18 november 2026. Ricardo kreeg de melding "Niets houdt de woonkamer · Zithoek
op temperatuur". De zithoek had een eigen regeling (besluit [306]) met alleen de
airco op *Helpt op zon*, en stond bij Klimaat als eigen kamer. De radiator op de
cv hoorde bij de woonkamer als geheel, niet bij de zone. Zodra hij die radiator
via de Nest toevoegde, verdween de Nest uit het blad en stond zijn taak onder de
radiator, met het etiket *Slim*. Schets Wand-Klimaat-Subzone en
Tel-Klimaat-Subzone, goedgekeurd door Ricardo.

*Besluit (0.197.0):*

- **In de lijst bij Klimaat** staat een zone ingesprongen onder zijn kamer, met
  wat daar gemeten wordt (het gemiddelde van de meters in die zone), of met
  *eigen temperatuur* als hij een eigen regeling heeft. Een tik op een zone
  zonder eigen regeling opent het blad van de kamer, met die zone gekozen.
- **In het blad van de kamer** staat *Wat ervoor zorgt* per zone: een kop met
  de naam, de temperatuur en rechts *Met de kamer mee* of *Eigen temperatuur*;
  wat in geen zone hangt, staat onder *Hele kamer*. *Hoe warm* staat één keer,
  voor de kamer. Een eigen temperatuur kan alleen met een klimaatapparaat in
  die zone; in die zone kies je de taak meteen op de regel van het apparaat.
- **Elk klimaatapparaat staat er zelf**, met zijn taak, ook als een radiator
  het volgt. Een radiator of vloer die aan een thermostaat of knop hangt, zegt
  *Volgt Nest (beneden)*. *Slim* is weg (woordenlijst, [316]).
- **Een warmtebron krijgt een zone** (`bronnen[].zone`): *Waar hangt hij?* in
  het formulier, met de gekozen zone voorgekozen. Een zone die de kamer niet
  (meer) heeft, valt weg: dan hangt hij in de hele kamer.
- **De melding** ziet de radiator van de kamer: een zone met een eigen
  regeling waar alleen iets op zon helpt, maar waar een radiator hangt die een
  thermostaat volgt (in die zone of in de hele kamer), krijgt *verwarmt mee
  met Nest (beneden)*, met *Laat zo*, zoals de wasruimte.

*Wat afviel:* de zones automatisch terugzetten naar *Met de kamer mee*. Dat is
een keuze van de bewoner; bij Ricardo hoort de airco in het instellingenbestand
en de oude regeling bij de woonkamer, dus voor de vergelijking vanaf 1 december
zet hij de zithoek zelf terug. Meten per zone als eigen blad (in de schets
`#meten`): de regel *Meten en regeling* blijft zoals hij was.

## 321. Instellingen in vier tegels

*Onderwerp: weergave · Status: geldig*

18 november 2026. Achter het tandwiel stonden acht tegels (Je huis, Klimaat,
Energie, Functies, Assistent, Bewoners en toegang, Inrichten), met bovenin
twee helften: Nog te doen en Wat je huis kan. Het was veel om te lezen en je
zag niet welke onderdelen er in een groep zaten. Stap 2 van de
kwaliteitsronde gaf drie vormen in de schets `Wand-Instellingen-Vier`; op 17
november koos Ricardo `#tegels`, met de zonnewaaier van Hoe ver je huis is in
de standregel en elk onderdeel als grote knop met wat er nu staat.

*Besluit (0.198.0):*

- **Vier tegels, twee bij twee:** Je huis, Klimaat, Energie en App en
  bewoners. De kop van een tegel gaat naar de groep; de onderdelen staan als
  knoppen eronder, elk met wat er nu staat (*3 etages, 9 kamers*, *1 × 35 A*,
  *woonkamer eerst*). Wat mist, telt per tegel, met een oranje rand.
- **De stand als één regel bovenin:** de zonnewaaier met het percentage, wat
  er nog mist (het eerste, met een knop ernaartoe) of *Alles staat goed*, en
  rechts *Wat je huis kan*. Nog te doen als eigen vak is weg.
- **Functies, Assistent, Bewoners en Inrichten** vallen samen in App en
  bewoners. Inrichten blijft daar als knop tot de standpagina de open stap
  aanbiedt (stap 3 van de kwaliteitsronde); daarna gaat hij weg.
- **Daken en panelen** staat bij Je huis, maar opent voorlopig nog de panelen
  bij Energie; de verhuizing van het scherm zelf volgt later.
- **Op de telefoon** de tegels onder elkaar, de onderdelen als regels.
- Een gast ziet alleen App en bewoners (besluit [151]).

*Wat afviel:* het huis in het midden met de groepen eromheen (de schets
zonder `#`) en `#lijst` met de geopende groep rechts. De pagina achter een
tegel (`#klimaat`) blijft voor later.

## 322. Eén standpagina: Wat je huis kan

*Onderwerp: weergave · Status: geldig*

18 november 2026. Hoe ver je huis is stond op vier plekken: Wat je huis kan
(het huis met aanwijzers en zes vakken), Hoe ver je huis is (de zonnewaaier),
het vak Nog te doen bij Instellingen, en de knop Klaarzetten in Home Assistant.
Keuze 4 van 14 november: één standpagina, Wat je huis kan, met de waaier
erin. Schets `Wand-Stand-Een` en `Tel-Stand-Een`, goedgekeurd door Ricardo op
17 november.

*Besluit (0.199.0):*

- **Eén pagina, `huis-kan.html`.** Links de zonnewaaier met daaronder *Kan er
  nog bij*: wat een apparaat of contract nodig heeft, en wat je nog kunt
  klaarzetten voor iedereen (besluit [246]), elk met de knop op de regel.
  Rechts bovenaan *Eerst dit*: wat echt ontbreekt (hooguit drie, het eerste
  groot) en wat in Home Assistant mist voor de regeling (besluit [179]).
  Daaronder elke functie op één regel met zijn stand, in de zes groepen van de
  waaier. Onderaan *De weg naar zelf regelen*: de haltes en drie maten
  (winterdagen, elke stand gezien, klaar om over te nemen).
- **Een tik** op een functie, een straal of de knop van iets dat erbij kan,
  opent het blad met de uitleg; het blad ligt over de rechterkant, tot
  onderaan.
- **Hoe ver je huis is** (`voortgang.html`) verwijst door naar deze pagina,
  met hetzelfde onderwerp open. De standregel bij Instellingen (besluit [321])
  gaat hierheen.
- **Weg:** het huis met aanwijzers, het filter op stand, *Haal er meer uit*
  (de ideeën staan nog in het blad), de vier treden per functie en de
  tijdlijn op schaal.
- **Op de wand** staat wat een functie nu doet achter zijn naam, op één
  regel; de waaier krimpt als er veel bij kan, zodat alles past zonder te
  scrollen. **Op de telefoon** onder elkaar: eerst dit, de waaier, de weg, wat
  erbij kan, de functies.

*Nog niet:* de weg voor een nieuw huis (schets `#nieuw`: basis, leren,
meekijken, per kamer zelf regelen, besluit [312]). Nu ziet elk huis met een
regeling de winterdagen; dat hoort bij de winterdagen in januari. Inrichten
staat nog als knop bij Instellingen (besluit [321]); die gaat weg met
Inrichten in zeven stappen.

## 323. Inrichten in zeven stappen

*Onderwerp: configuratie en onboarding · Status: geldig*

18 november 2026. Inrichten had 23 stappen in acht hoofdstukken (besluit
[190]), en vroeg ook wat SunArc al wist. Het rapport van de kwaliteitsronde
zei: in zeven stappen, met wat Home Assistant al weet als voorstel. Schets
`Wand-Inrichten-Kort` en `Tel-Inrichten-Kort`, keuzes van Ricardo op 17
november: zeven stappen na Welkom, elke stap een voorstel met *Klopt dit?*,
en aan het eind wat SunArc nu doet met de rondleiding als keuze.

*Besluit (0.200.0):*

- **Zeven stappen**: Je huis, Meter en zekering, Panelen, Prijzen,
  Verwarming, Wie woont hier, Klaar. Bovenin als zeven knoppen met een
  nummer, een vinkje als hij nagelopen is, omlijnd als hij al ingevuld is uit
  Home Assistant (besluit [158]). Op de telefoon zeven streepjes.
- **Elke stap een voorstel**: wat SunArc vond, elk met een vinkje en een
  zin (de etages en kamers, de slimme meter met wat hij nu meet, de
  hoofdzekering, de panelen met hun dakvlakken, de prijzen, per kamer wat
  op temperatuur houdt of helpt op zon, wie er woont). *Ja* bewaart wat er
  staat, zoals Volgende dat deed (besluit [158]); *Aanpassen* opent de
  schermen van eerst als delen van die stap, en na het laatste deel gaat het
  door naar de volgende stap. Vond SunArc iets belangrijks niet (geen
  kamers, geen zekering, geen panelen, geen soort verwarming), dan staat er
  een vraagteken en is de knop *Invullen*. Bij Prijzen en Wie woont hier
  komen meteen de vragen als er nog niets is.
- **Klaar** zegt wat er werkt, wat meekijkt en wat het huis eerst leert,
  met de zonnewaaier van de standpagina (besluit [322]). Twee knoppen:
  *Laat zien hoe het werkt* (de film en de rondleiding) en *Naar Thuis*
  (zonder rondleiding).
- **Wat er niet meer in zit**: je dag, comfort per kamer, afwezig, op zon,
  licht en camera's, een eigen account, de wand, klaarzetten in Home
  Assistant en de stem. SunArc begint met een basis (besluit [312]); de
  schermen openen nog met een link, en Volgende gaat daar naar Klaar.
- **Inrichten staat niet meer bij Instellingen** (besluit [321]). De
  standpagina biedt het aan bij *Eerst dit*: *Je huis inrichten* voor een
  huis dat nog niet is ingericht, en *Inrichten afmaken* als je op dit
  apparaat aan de zeven stappen begon en er nog open zijn. Zoeken bij
  Instellingen vindt het ook.
- Welkom zegt zeven stappen en zo'n vijf minuten.

*Nog niet:* de vorm van het huis uit de kaart als eigen regel bij Je huis
(nu alleen als zin bij de soort woning), en Aanpassen bij Je huis naar de
tekentafel van Je huis (besluit [308]); nu opent het de schermen van eerst.

## 324. Buiten als eigen tekening in Je huis

*Onderwerp: weergave · Status: geldig*

19 november 2026. Ricardo, 18 november: een apparaat kon je terughalen maar
niet opnieuw verbergen; de garage en het tuinhuis van de kaart stonden als
grijze vakken op de begane grond en waren niet aan je ruimtes te koppelen; in
de garage, het tuinhuis, op het terras of in de border kon je niets slepen.
"Een garage, tuinhuis, terras, schuur zijn ook ruimtes." De kleine reparaties
kwamen in 0.200.2 (verbergen bewaart de kamer, Tuinhuis en Schuurtje los,
de delen buiten bij Waar staat het?). Schets `Wand-Huis-Buiten` en
`Tel-Huis-Buiten`; keuzes Ricardo: buiten krijgt een eigen tekening;
garage, tuinhuis, schuurtje en carport zijn ruimtes, terras en border zijn
delen van de tuin; de gebouwen van de kaart koppelen vanzelf, met één keer
Klopt dit?

*Besluit (0.201.0):*

- **Buiten is een etage van Je huis**, onder de grond in het huis opzij en
  als laatste knop op de telefoon. Een tweede tik opent het blad Rond het
  huis (wat Thuis naast het huis tekent, de plek van de thuisaccu).
- **Het erf** is een rechthoek om de gebouwen: 3 m opzij, 6 m voor het huis
  naar de straat en 12 m erachter, en altijd 3 m om een gebouw dat verder
  staat. Het ligt op hetzelfde ruitjespapier als het huis, dus de tekening
  binnen schuift niet; het nulpunt dat de pagina krijgt, schuift mee.
- **Het huis** ligt op het erf als één vast vak (`@huis`): geen muur te
  pakken, er gaat niets in, een vak eroverheen laat het staan, en een tik
  gaat naar binnen (de begane grond).
- **Wat los staat** (een tuinhuis, een carport, een ander gebouw, en de
  garage als geen kamer binnen een garage is) ligt op het erf en niet meer
  op de begane grond. Een leeg vak zonder naam op zo'n gebouw valt op de
  begane grond weg.
- **De kaart koppelt vanzelf**: een gebouw krijgt de ruimte buiten van
  dezelfde soort (de garage de Garage, het tuinhuis het Tuinhuis), de
  achtertuin krijgt de rest van het erf. Boven de tekening staat *De kaart
  vond je garage en tuinhuis* met Ja (bewaren) en Anders (het gebouw open:
  wat is dit?).
- **Een deel van een ruimte buiten is een eigen vak** (`kamer~zone`): het
  terras, de border, zoveel als de tuin zones heeft, elk met zijn eigen vorm.
  Een apparaat in zo'n vak krijgt die zone; in de ruimte zelf geen zone.
  Zolang een deel geen vak heeft, staan zijn apparaten in de ruimte zelf, en
  verschuiven ze daar zonder hun deel te verliezen.
- **Een gebouw dat twee keer staat** (het tuinhuis als deel van de tuin én
  als eigen ruimte): *Samenvoegen* zet wat in het deel stond in de ruimte, en
  haalt het deel weg. *Zo laten* onthoudt de browser.
- Buiten heeft eigen namen voor wat Home Assistant niet kent (schuur,
  fietsenhok, kas, pad), eigen kleuren (de tuin groen, de oprit grijs, het
  terras warm), geen zonelijn, en geen Vorm of 3D: die gaan over het huis.

*Nog niet:* het erf zelf groter of kleiner maken (nu volgt het de
gebouwen; een vak buiten het erf kan wel), de perceelgrens van de kaart, en
het erf op Thuis (stap 4: één tekenaar voor het huis).

## 325. Hulp op de plek

*Onderwerp: weergave · Status: geldig*

19 november 2026. Ricardo: "We kunnen ook tooltips plaatsen met stukken uit
de handleiding op verschillende plaatsen in de app." Testers liepen vast op
woorden als Helpt op zon, Op zon mag het en de hoofdzekering, en meldden dan
een fout terwijl ze iets niet snapten. Schets `Wand-Hulp-Plek`; keuzes
Ricardo: één besluit; de stukjes zijn één bron voor de uitleg op de plek, de
woordzoeker bij melden en de assistent; de pagina en de tekening van je huis
gaan mee met een vinkje dat aanstaat; eerst waar testers vastliepen.

*Besluit (0.202.0):*

- **De stukjes handleiding** staan als teksten in `teksten.nl.js` en
  `teksten.en.js` (`hulp.<id>.kop`, `.tekst`, `.zoek`): een kop, hooguit drie
  korte zinnen, en woorden om op te zoeken. `hulp.js` zegt waar elk stukje
  hoort en waar je het instelt. Eerst achttien: Klimaat per kamer (de drie
  taken, Op zon mag het, Koelen van het net, Helpt ook de cv, SunArc kijkt
  mee), Je huis (tekenen, zones, buiten, verbergen), Apparaten (witgoed en
  stekker op zon, met de hand) en Energie (hoofdzekering, meters, prijzen).
- **Een klein vraagteken** naast wat lastig is opent een kort blad: op de
  wand bij het vraagteken, op de telefoon onderin. Erin het stukje, *Vraag
  het je huis*, *Klopt iets niet?*, en *Meer in de handleiding*; staat het
  stukje over een andere pagina, dan ook een knop erheen.
- **Waarvoor is dit?** bij Klimaat en Energie krijgt onder de uitleg de
  stukjes van dat deel, open te tikken. Je huis en Apparaten hebben een
  vraagteken bij de kop met het stukje over die pagina (0.202.1; eerst
  opende dat de hele handleiding, Ricardo verwachtte een kort stukje). Onder
  elk stukje staan de andere stukjes van dezelfde pagina (*Ook op deze
  pagina*, hooguit vijf); een tik zet het in hetzelfde blad.
- **De handleiding** is een blad met alle stukjes per plek en een zoekveld.
- **Ik snap iets niet** is een soort melding. Onder wat je typt staat het
  stukje dat past (*Dit helpt, dank je* sluit zonder melden; *Dit is het
  niet* haalt het weg). Mee gaan de pagina, het stukje en het huis zonder
  namen: per etage de soort kamers en de soort apparaten. Het vinkje staat
  aan; er gaat pas iets weg bij Verder op GitHub. Het logboek gaat bij deze
  soort niet mee.
- **De woordzoeker** is vergevingsgezind: woorden zonder betekenis tellen
  niet, een woord past ook als stuk van een samengesteld woord, en niet elk
  woord hoeft te passen (een woord in de kop telt 3, in de zoekwoorden 2, in
  de tekst 1; bij een of twee woorden is 2 genoeg, anders 3).
- **De assistent** antwoordt met hetzelfde stukje: na Vraag het je huis
  (`assistent.html#hulp/<id>`), en als hij een vraag niet begrijpt en er een
  stukje past. Met *Uit de handleiding* eronder en een knop naar waar je het
  instelt. Wat hij al kende (vragen over de app, besluit 166) gaat voor.

*Nog niet:* de stukjes voor de andere pagina's, de handleiding hardop via de
assistent in Home Assistant (die vraagt de dienst, en de stukjes staan in de
app), en Werkt nu terugkoppelen na Ik snap iets niet.

## 326. Stap 3 af: één telling, bladen die passen, één woord, en de assistent

*Onderwerp: weergave · Status: geldig*

19 november 2026. De terugblik op stap 3 vond vier dingen die je niet in één
blik ziet. Ricardo: "Pak alle 4 punten op en rond stap 3 af." Tussendoor zag
hij op de telefoon bij App en bewoners "1 mist", zonder te zien wat.

*Besluit (0.203.0):*

- **Eén telling voor hoe ver je huis is.** `stand.eerstDit` (wat SunArc mist,
  plus Klaarzetten in Home Assistant) en `stand.erbij` (wat een apparaat of
  contract nodig heeft, plus wat je kunt klaarzetten) rekenen voor
  Instellingen en voor Wat je huis kan. De regel op Instellingen zegt nu
  hetzelfde als de pagina.
- **Wat mist, staat in de tegel.** Op de telefoon staat bovenaan een tegel
  met "1 mist" een oranje regel met wat er mist en een tik ernaartoe. Op de
  wand is daar geen plek; daar noemt de regel bovenaan het al.
- **De wand schuift ook met een groot huis niet.** Contract en prijzen: de
  vaste kosten als één regel per post, *Aanpassen of erbij* zet ze over de
  hele breedte. Meters: drie kolommen. Licht en screens: de scènes als aantal,
  de kamers in drie aansluitende kolommen, en licht en screens bedienen naast
  elkaar. Klimaat met zones: iets minder ruimte tussen de vakken, en Wat
  ervoor zorgt iets breder. Een paginatest geeft het testhuis veel lampen,
  scènes, vaste kosten en meters, en kijkt of het past.
- **Eén woord per ding (besluit 316).** De dienst zegt nergens meer
  Regeling: de stekker en witgoed op zon staan bij Apparaten, bijspringen
  noemt geen plek meer. De pagina Functies heet zoals de knop erheen:
  *Licht, camera's en weer*. Wat bij de assistent hoort (praten, te doen, de
  spraakassistent), heet Assistent.
- **De assistent** kent de laadpaal en de boiler ("waarom laadt de auto niet
  sneller", "waarom zie ik de boiler niet"), zegt bij "hoe warm is het in de
  slaapkamer" hoe warm het overal is, en zoekt bij "wat betekent …" eerst in
  de handleiding. Begrijpt hij iets niet en heeft de handleiding er niets
  over, dan zegt hij waar het staat bij Instellingen, uit dezelfde lijst als
  het zoekveld daar. De handleiding heeft er twee stukjes bij: de boiler en de
  laadpaal.
- **Kleine punten:** Inrichten vraagt de stem in huis op een eigen server
  zonder fout op; een kaart met een knop erin is een groep, geen knop.

*Nog niet:* de temperatuur van een kamer die SunArc niet regelt, en wat de
boiler nu doet als antwoord. Stap 4 begint met de laatste dubbele plekken
(de kaart, een laadpaal toevoegen) en Weergave naar Jij.

## 327. Eén plek voor de kaart: het dak in Je huis, de panelen bij Energie

*Onderwerp: weergave · Status: geldig*

19 november 2026, stap 4 punt 1. De kaart stond twee keer: bij Energie ›
Daken en panelen én bij Je huis › Vorm, allebei met grijze buurgebouwen om
aan te tikken en allebei met "kijk wat de kaarten vinden". Keuzes van
Ricardo (schets `Wand-/Tel-Energie-Zonnepanelen`): de panelen blijven bij
Energie en liggen op het dak dat in Je huis getekend is, zelf of van de
kaart; kaart, bron en buurgebouwen staan alleen bij Je huis › Vorm.

*Besluit (0.204.0):*

- **Het dak teken je in Je huis.** Bij Vorm staat onder de bronnen *Het
  dak*: zadeldak, schilddak, lessenaar of plat, en de nok een kwart draaien;
  bij het hoofdhuis in het blad Buitenkant, bij een ander gebouw in zijn eigen
  blad. De dienst (`gebouwDak`, `{ gebouw: { dak, dakvorm | nok } }`) bewaart
  het bij de gebouwen; de vlakken die erop lagen, zoekt SunArc opnieuw.
- **Zonnepanelen** heet zo (eerst Daken en panelen) en staat bij Energie en in
  de tegel Energie van Instellingen. De tekening van boven is het dak uit Je
  huis, met de straat onder en recht op de muren, zoals Je huis het tekent.
  Geen grijze gebouwen, geen Wat kan bij jouw huis, geen blokken schuiven of
  op maat maken. Onder de tekening: *Het dak uit Je huis*, de bron en de maat,
  en *Vorm aanpassen in Je huis*.
- **De naamsvermelding** van 3D BAG ("vorm aangepast") en OpenStreetMap staat
  waar de kaart te zien is: bij Vorm, en onder het dak bij Zonnepanelen.

*Aanvulling (0.204.1):* een huis dat je zelf tekent (zonder kaart) geeft nu
ook het dak. Bij elke keer bewaren wordt de buitenkant van de begane grond,
zoals Vorm hem toont, het hoofdhuis van de bewoner (`huisUitTekening`); ligt
de hoek van het huis daarna ergens anders, dan schuift de tekening mee, met
de plekken, de zonelijnen en de deuren en ramen. Eerst stond daar een
rechthoek uit het woningtype, en bleef een rechtgetrokken buitenmuur in Je
huis.

*Nog niet:* een uitbouw die je bij de begane grond buiten het huis trekt,
komt onder hetzelfde dak; een garage of uitbouw als eigen gebouw neerzetten
zonder kaart kan nog niet. Daarna: een laadpaal toevoegen op één plek, en
Inrichten › Aanpassen met dezelfde bladen.

## 328. Eén plek om een auto, laadpaal of thuisaccu toe te voegen

*Onderwerp: weergave · Status: geldig*

19 november 2026, stap 4 punt 1. Een laadpaal kon er op drie manieren bij:
het paneel Auto en laadpaal bij Apparaten (een keuzelijst), Toevoegen › Auto
en laden, en Toevoegen › Losse sensoren. De thuisaccu had net zo een eigen
paneel. Keuze van Ricardo (schets `Wand-/Tel-Laden-Toevoegen`): het paneel
gaat weg, Toevoegen is de enige ingang. De pagina Auto, met de auto die zich
vult tijdens het laden, blijft.

*Besluit (0.205.0):*

- **Toevoegen › Auto en laden** toont wat Home Assistant vond, en onder
  *Staat hij er niet bij?* twee wegen: *Zelf een apparaat kiezen* (wat iets
  meet dat bij laden hoort) en *Laadpaal uit losse sensoren* (Modbus).
  Losse sensoren is geen eigen soort meer; het oude adres `#losse` komt daar
  uit. De thuisaccu heeft *Zelf een apparaat kiezen* bij Toevoegen ›
  Thuisaccu. Na een eigen keuze opent het blad van dat apparaat.
- **Op de kaart** staat onderaan *Verbergen* in plaats van de schakelaar *Doet
  mee*; een verborgen auto, laadpaal of accu staat bij Toevoegen › Verborgen
  met Terughalen. Of SunArc de stand van evcc mag zetten, staat op de kaart
  van de laadpaal (eerst in het paneel).
- **Weg:** het paneel (`laden.vorm`, `thuisaccu.vorm`, `#laden-lijst`,
  `#accu-lijst`) en de resten ervan bij Energie. Oude links (de pagina Auto,
  de hulp, de woordzoeker, `energie.html#auto`) gaan naar Toevoegen. De dienst
  zegt bij laden met de hand: zet het aan op de kaart van de laadpaal.
- Toevoegen zegt bij een soort zonder apparaten niet meer twee keer dat er
  niets gevonden is.

*Nog niet:* Inrichten › Aanpassen met dezelfde bladen als Energie (het laatste
deel van punt 1), en het dak per gebouw zonder kaart (eerst een schets).

## 329. Dezelfde vraag bij Energie en bij Inrichten

*Onderwerp: weergave · Status: geldig*

19 november 2026, stap 4 punt 1, versie 3. Inrichten › Aanpassen had eigen
vragen naast die van Energie: de zekering als lijst bij Inrichten en als
paren (1 × 35 A) bij Energie, het contract als drie knoppen bij Inrichten en
als twee rijen bij Energie (vaste prijs of per uur, en verderop één tarief of
normaal en dal), en een eigen kamerbewerker naast Je huis. Keuze van Ricardo
(schets `Wand-/Tel-Inrichten-Aanpassen`): hetzelfde deel op beide plekken, en
eerst de soort, dan de rest.

*Besluit (0.206.0):*

- **De hoofdzekering** (`src/zekering.js`): eerst 1 fase, 3 fasen of Weet ik
  niet; daarna de ampère als knoppen (16 tot 63 A) met Anders voor een eigen
  waarde. Bij Energie › Aansluiting en bij Inrichten › Meter en zekering, waar
  erbij staat dat het hetzelfde is als bij Energie.
- **Het soort contract** (`src/contract.js`): één rij met Eén tarief, Dag en
  nacht, Per uur en Weet ik niet; daarna alleen de prijzen die erbij horen.
  Bij Energie › Contract en prijzen en bij Inrichten › Prijzen. De rij
  Tarief (één tarief of normaal en dal) bij Energie is weg.
- **Je huis:** Aanpassen bij stap 1 van Inrichten opent Je huis
  (`jehuis.html?van=inrichten`), met links *Terug naar Inrichten · 1 van 7 ·
  Je huis* en rechtsboven *Klaar, terug naar Inrichten*. Klaar gaat naar de
  volgende stap en telt stap 1 als nagelopen; Je huis bewaart zelf.
- **Toevoegen › Auto en laden › Zelf een apparaat kiezen:** de auto en de
  laadpaal elk in een eigen keuzelijst, onder elkaar (Ricardo: gescheiden is
  overzichtelijker).
- **Opbrengst:** in de stroomtekening krijgt elk blok minstens de ruimte van
  zijn naam. Een klein blok (de elektrische haard, 1 kWh) had zijn naam
  naast het begin van Rest van het huis staan, alsof hij daarbij hoorde.

*Nog niet:* de vragen van eerst bij Inrichten (soort woning, kelder, dak,
kamers per etage) blijven met een link bestaan, tot Je huis het soort woning
kent (punt 3). Verwarming en Wie woont hier openen bij Aanpassen nog hun
eigen schermen.

## 330. Alles van dit scherm bij Jij

*Onderwerp: weergave · Status: geldig*

20 november 2026, stap 4 punt 2. Dit scherm, het always-on display, Scherm
uit en Op je startscherm stonden bij Licht, camera's en weer onder Weergave
en Gevorderd (besluit 167). Ze gaan over het scherm waarop je kijkt en over
de wand, niet over licht of camera's. Het plan van de kwaliteitsronde: Jij
heeft het thema, de kleur, de taal en alles van dit scherm.

*Besluit (0.207.0):*

- **Jij** krijgt de groep **Scherm**, onder Hoe de app eruitziet: Dit scherm
  (alleen in Home Assistant), Always-on display, Scherm uit en Op je
  startscherm. Elke rij opent zijn blad, zoals Thema en kleur; onderaan staat
  wat eerst rechts stond onder Zo werkt het. Ook een scherm zonder profiel
  (het account van de wand) ziet de groep. Het gedeelde deel staat in
  `src/ditscherm.js` en bewaart zelf bij de voorkeuren van de wand.
- **Licht, camera's en weer** houdt camera's, deurbel, licht en screens, weer
  en meldingen. De oude adressen (`functies.html#aod`, `#uit`, `#scherm`,
  `#startscherm`) gaan naar Jij met het blad open; zo ook Zoeken, Klaarzetten
  en de teksten die de weg wijzen.
- Wat Klaarzetten nog open heeft voor de wand, stond op de telefoon boven
  Scherm uit; dat staat nu alleen bij Klaarzetten zelf.

## 331. Alles bij Jij is persoonlijk

*Onderwerp: weergave · Status: geldig*

20 november 2026, na 0.207.0. Ricardo: "Alles wat ingesteld wordt is
opgeslagen in het instellingenbestand van de bewoner toch? Dus alles wat je
daar instelt heeft invloed op de wand en is persoonlijk." Voor bijna alles bij
Jij klopte dat, maar het always-on display en scherm uit waren één instelling
voor de hele wand (besluit 164), die alleen de hoofdgebruiker veranderde. Keuze
van Ricardo: die ook per bewoner. En bij de agenda: "waarom niet als keuze?"

*Besluit (0.208.0):*

- **Always-on display en Scherm uit per bewoner.** Ze staan bij Jij onder
  *Jouw wand*; elke bewoner verandert zijn eigen. De wand doet het zoals de
  bewoner wiens comfort geldt het koos, net als de kaarten, de kleur en het
  thema (besluit 181); is er niemand thuis, dan zoals de hoofdgebruiker het
  koos. Wie nog niets koos, houdt wat de wand had. Zonder bewoners blijft het
  één instelling van de wand, voor de hoofdgebruiker.
- Op de wand zelf (een scherm-account) verandert Jij de instelling van wie de
  wand nu volgt, en zegt dat erbij.
- **Dit apparaat:** Dit scherm en Op je startscherm staan apart; die gelden
  alleen voor het scherm waarop je kijkt en staan niet in het bestand.
- **De agenda:** bij Jouw agenda's een schakelaar *Ook op de wand als je
  thuis bent* (standaard aan, zoals besluit 219).
- De dienst wekt de wand met de bewegingsmelder van elke bewoner, en
  Klaarzetten telt scherm uit als het bij iemand aanstaat.

## 332. Je huis › Dak: het dak en de dakkapel

*Onderwerp: weergave · Status: geldig*

20 november 2026, stap 4 punt 3. Keuzes van Ricardo (19 november): een
dakkapel is een keuze met de etage erbij, verplaatsbaar en van formaat te
veranderen zoals een kamer; vindt de 3D-kaart er een, dan staat hij er meteen
op maat. Bij de schets (`Wand-/Tel-Huis-Dakkapel`): de strepen onder 1,5 m
zijn perfect, en een eigen tab Dak naast Vorm, zodat Vorm rustiger blijft.

*Besluit (0.209.0):*

- **De tab Dak** staat tussen Vorm en Kamers. Hij opent op de etage onder het
  dak. In het blad: de vorm van het dak en de nok (eerst bij Vorm), en
  *Dakkapel erbij*. In de tekening: de kamers bescheiden, de nok als
  stippellijn, en gestreept wat lager is dan 1,5 m boven de vloer, uit de
  goot, de nok en de hoogte van de etages. Onder een dakkapel kun je staan,
  daar geen strepen.
- **Een dakkapel erbij:** de kant (voor of achter, of links en rechts als de
  nok dwars op de straat loopt), elk met een doorsnede van het huis, en de
  etage (de etages onder het schuine dak); dan *Neerzetten*.
- **Een dakkapel aanpassen:** met een vinger schuiven langs het dak, of een
  zijkant pakken om hem breder of smaller te maken. In het blad de doorsnede,
  *Andere kant*, de etage, *Breed* en *Diep* met min en plus, en *Weghalen*.
  Elke verandering wordt meteen bewaard, zonder de pagina opnieuw te laden;
  Huis in 3D toont hem.
- **Van de kaart:** vindt 3D BAG een dakkapel, dan staat hij er met een
  stippelrand en vraagt Je huis bovenaan of hij klopt. *Ja* houdt hem, *Nee,
  weghalen* haalt hem weg en hij komt niet terug. Wie hem verschuift, maakt
  hem tot zijn eigen.
- **In de dienst:** het hoofdhuis bewaart `dakkapellen` (kant, van, tot, diep,
  etage) en `kaartKapel` (ja of nee). Die van de bewoner gelden, ook een lege
  lijst; anders wat 3D BAG vindt.

## 333. Radiatoren, buitenunits en dakramen in het getekende huis

*Onderwerp: weergave · Status: geldig*

22 november 2026, de verbeterronde van het huis zoals getekend (blok 2). Ricardo
vond het getekende huis nog lang niet zo goed als het poppenhuis. Onder zijn
punten: radiatoren zijn niet te tekenen, zodat je de knop er niet aan kunt
koppelen; de buitenunit staat altijd op de grond onder de airco; ramen die in
het dak zitten (achter op de 1e en op zolder) worden dichte muur. Op 20 november
stonden dakramen nog op later; dit besluit haalt ze naar voren. Keuzes van
Ricardo (22 november, alle drie het advies): radiatoren vanzelf onder het raam en
te verslepen met de knop eraan, de buitenunit als eigen bolletje, en een raam
waar het dak lager is dan het raam vanzelf een dakraam.

*Besluit (0.220.0):*

- **Radiatoren.** Een radiatorknop is in de tekening een radiator met de knop
  eraan (soort `radiator`); je versleept hem met zijn bolletje. Een kamer met
  een thermostaat (de cv) maar zonder radiatorknop krijgt vanzelf één radiator
  (`radiator:<kamer>`). Bij Je huis › Apparaten zet *Radiator erbij* er meer
  neer (`radiator:<kamer>:<n>`). Weghalen gaat met Verbergen. Zonder eigen
  plek hangt een radiator onder het dichtstbijzijnde raam van zijn eigen kamer.
- **De buitenunit.** Elke airco heeft buiten een eigen bolletje
  (`buitenunit:<airco>`), dat begint in de tuin. Waar de bewoner hem neerzet,
  bepaalt hoe hij hangt: tegen het huis aan de muur op de hoogte van zijn
  airco, op een garage of carport op het platte dak, anders op de grond.
  Zolang hij niet verzet is: aan de gevel het dichtst bij zijn airco, op de
  grond bij de begane grond, hoger op een beugel.
- **Dakramen.** Een raam getekend in een buitenmuur waar het dak lager komt dan
  het raam, zit in het dakvlak erboven: vanaf de muur de kamer in tot het dak
  tussen 1,0 en 2,0 m boven de vloer is. Er is geen aparte soort; het raam blijft
  een raam in Je huis › Kamers.
- **In de dienst:** wat alleen in de tekening bestaat (`EIGEN_ID`: radiator en
  buitenunit) valt bij het bewaren niet weg en kan verborgen worden; een
  verborgen radiator of buitenunit staat in de lijst Verborgen om terug te
  halen. Een apparaat dat Home Assistant niet meer kent, valt nog steeds weg.
- **Nog niet:** Je huis › Huis tekent nog met zijn eigen tekenaar
  (`huistekenen-3d.js`) en kent de dakramen en buitenunits niet; dat gaat mee
  als Je huis › Huis naar de nieuwe tekenaar gaat (punt 8). Een radiator geeft
  nog geen warmte in beeld (blok 3).

## 334. Salderen alleen nog bij gegevens van 2026 en eerder

*Onderwerp: weergave · Status: geldig*

23 november 2026 (uit te voeren voor januari). In Nederland stopt de
salderingsregeling op 1 januari 2027.
SunArc gaat in januari live (stap 5 van de kwaliteitsronde, de proef met
testers). Ricardo: dan mogen de teksten over salderen eruit; alleen waar
gegevens uit 2026 of eerder worden vergeleken, mag het nog genoemd worden, zodat
die bedragen geen vertekend beeld geven.

*Besluit:*

- **Vanaf de versie die in januari live gaat, praat de app niet meer over
  salderen** als iets van nu: geen keuze *Salderen tot 2027* of *Geen salderen*
  bij Energie, geen uitleg over salderen, en geen zoekwoord *saldering* meer.
  Teruglevering telt tegen de vergoeding van het contract, min de kosten.
- **Wel bij gegevens van 2026 en eerder.** Waar de app een periode toont of
  vergelijkt die (deels) in 2026 of eerder valt, zoals een contractjaar, een
  maand of de terugblik op Opbrengst, staat erbij dat die bedragen met de
  salderingsregeling zijn gerekend. Daarvoor rekent de dienst die periode ook
  echt met salderen; dat hoeft de bewoner niet meer te kiezen.
- **Waar het staat:** de teksten `energie.salderen*`, `energie.geenSalderen`,
  `energie.zonderSalderen`, `energie.vanaf2027` en de zoekwoorden in
  `kit/teksten.*.js`; in de dienst `tarief.ts`, `yield.ts`, `energy.ts` en
  `woordzoeker.ts`. Een test moet bewaken dat het woord alleen nog voorkomt in
  de zin voor gegevens van 2026 en eerder.
- **Niet voor andere landen:** daar bestond salderen in de app al niet; er
  verandert niets.

*Uitgevoerd in 0.240.0 (25 november 2026), al vóór januari:*

- **Geen keuze meer bij Energie › Contract en prijzen.** Teruglevering is nu één
  zin en twee velden: wat je per kWh krijgt en wat je betaalt. Het veld
  *Vergoeding boven je verbruik* is weg uit het scherm; een ingevuld bedrag
  blijft bewaard en telt nog voor een heel jaar dat in 2026 of eerder valt.
- **Het land komt uit Home Assistant** (`get_config`, `country`), naast de
  valuta. Alleen in Nederland telt salderen voor 2026 en eerder; zonder land
  telt het als Nederland, zoals altijd. Een oude keuze *Geen salderen*
  (`salderen: false`) blijft gelden. Dat staat in `salderenTelt` in `tarief.ts`.
- **De namen van de kostenregels:** *Teruggeleverd tot 2027* voor wat met
  salderen gerekend is, en gewoon *Teruggeleverd* voor de rest. De uitleg van
  de eerste zegt "met salderen ... zoals tot 2027".
- **"Vanaf 2027" is weg** uit Wat je huis kan, de thuisbatterij en Inrichten:
  dat is nu gewoon nu. Het zoekwoord *saldering* en *salder\** in de
  woordzoeker zijn weg.
- **De test** staat in `teksten.test.ts`: geen salderen en geen "vanaf 2027"
  in de teksten van de app, en in de dienst alleen in de drie zinnen met 2027
  erbij.

## 335. Sluipverbruik: een reden per nacht, en herkennen

*Onderwerp: weergave · Status: geldig*

23 november 2026. Ricardo: de reden die je bij Sluipverbruik invult, is vrij
nutteloos. Er stond er één bij het hele patroon ("Op 17 van de 30 nachten zo'n
130 W meer, sinds augustus"), dus "Pc" gold voor alle nachten, ook als er iets
anders draaide. Hij moet bij de nacht staan die je aantikt. Keuzes van Ricardo
(alle vier het advies): per nacht met knoppen van eerdere antwoorden; SunArc
mag een nacht herkennen, als vraag; een bekende reden krijgt een stip in de
grafiek en geen melding; het oude antwoord wordt een voorstel.

*Besluit (0.229.0):*

- **Per nacht.** Wat de bewoner zegt, staat bij de nacht (`sluipverbruik.json`
  versie 2: `nachten` per dag, met een tekst of *weet ik niet*). De kaart rechts
  gaat over de nacht die je aantikt, anders over de laatste als die opviel: wat
  je zei, of *Wat draaide er?* met je eerdere antwoorden als knoppen, *Iets
  anders* om te typen en *Weet ik niet*. `POST api/sluipverbruik` met `{ dag,
  tekst }`, `{ dag, weetNiet }` of `{ dag, wis }`.
- **Herkennen, als vraag.** Per reden het gewone extra van zijn nachten (de
  middelste). Een hoge nacht zonder antwoord die daar binnen 30 W (of een
  kwart) van ligt, vraagt *Weer de pc?* met *Ja* en *Iets anders*; pas na Ja
  staat het erbij. Hoofdletters tellen niet.
- **Wat het oude antwoord wordt.** Het ene antwoord van versie 1 wordt het
  eerste voorstel, met het extra van het patroon (bij Ricardo 130 W): die
  nachten krijgen de vraag.
- **In de grafiek en de kaart.** Een nacht met een reden krijgt een stip boven
  de staaf, een herkende een open stip. De kaart telt: *Pc op 7 nachten, 14
  nachten lijken op Pc · 3 nog zonder reden*.
- **De melding.** Geen melding de ochtend erna voor een nacht met een reden of
  die herkend is. Een onbekende hoge nacht meldt wel, ook binnen een patroon
  (eerst zweeg de melding voor het hele patroon zodra je iets zei).
- **De assistent** zegt bij de nacht wat je zei, of *Het lijkt weer de pc*.
- **Niet:** een herkende nacht telt nog gewoon mee als opvallend (keuze
  Ricardo); de app noemt zelf nog steeds geen apparaat (besluit 88).

*Aangevuld in 0.262.4 (30 november 2026):* de pagina wacht alleen met tekenen
als het veld voor een reden open is. De cursor komt 30 ms na het openen in het
veld, op een druk toestel soms pas na het bewaren. Dan bleef het veld staan. Om
dezelfde reden sloot Escape het veld niet.

## 336. Een kanaal beta voor de proefhuizen met Home Assistant

*Onderwerp: uitrol en beheer · Status: geldig*

23 november 2026. Naast de NAS komen er twee proefhuizen: een MSI NUC (amd64)
bij Ricardo's ouders en later een Raspberry Pi 4 op een derde adres. Allebei met
Home Assistant en de add-on, zodat ze testen wat gebruikers krijgen. Ricardo wil
ze op beta, net als de NAS; vanaf januari gaan de andere gebruikers op `main`.

Tot nu toe bouwde GitHub de images van de add-on alleen op `main` ([153]). Een
Home Assistant kon dus geen beta krijgen. Twee dingen stonden in de weg:

- Home Assistant leest de bron van een add-on van één tak, en haalt het image
  met het nummer in `config.yaml` op. Op `beta` en `stable` staat hetzelfde
  bestand als op `main`, dus hetzelfde image en hetzelfde nummer.
- Een versienummer hoort naar één stuk code te wijzen. Zou beta het image
  `0.228.2` maken, dan kreeg main bij het samenvoegen dat image van beta, ook als
  er daarna nog commits met hetzelfde nummer bij kwamen.

*Besluit:*

- **Na elke groene push naar `beta`**, als `stable` vooruit is geschoven, roept
  de CI de add-on-workflow aan met het kanaal beta. Een push met de sleutel van
  de CI start zelf geen nieuwe workflow, daarom is het een aanroep.
- **Het image heet `<versie>-beta`**, onder dezelfde naam
  `ghcr.io/ricardo-switch/hems-climate`, zonder `latest`. Main houdt zijn eigen
  nummers. Staat het image er al, omdat het nummer niet veranderde, dan bouwt
  hij niets.
- **De tak `addon-beta` schrijft de CI zelf**, pas als het image er is: alleen
  `repository.yaml` en de map `addon/` met wat de winkel toont, met als naam
  *SunArc beta* en als versie dat nummer. Een proefhuis voegt
  `https://github.com/Ricardo-switch/SunArc#addon-beta` toe.
- **Een update komt alleen bij een nieuw nummer**, net als op main. De NAS
  volgt elke commit op `stable`; een proefhuis elke versie.
- **Wisselen van kanaal neemt de instellingen niet mee.** Home Assistant zet de
  map van een add-on onder een teken dat bij het adres van de bron hoort (zie
  ook de oude naam die de Pi houdt). Wie van beta naar main gaat, zet eerst een
  kopie van `/addon_configs/` terug. Het eenvoudigst is dat proefhuizen op beta
  blijven.
- **Vergelijken:** `npm run huizen` in `backend/` zet de huizen naast elkaar:
  versie, container, wat SunArc vandaag deed, de analyse en foutregels. Alleen
  lezen, via SSH en een `fetch` binnen de container. De lijst met huizen en hun
  adressen staat in `.claude/huizen.json` en blijft lokaal.

*Afgevallen:* een aparte add-on in de map van `main` (dan moet main bij elke
versie van beta mee), en een eigen imagenaam (een nieuw pakket op GitHub moet
eerst met de hand openbaar gezet worden).

## 337. De motor: de schaduwpagina in de vorm van de app

*Onderwerp: weergave · Status: geldig*

23 november 2026, kwaliteitsronde stap 4 punt 4 (rapport: *De schaduwpagina
wordt De motor*). De oude schaduwpagina (SunArc OS) hoorde niet bij de app, je
kwam er niet, hij toonde de helft van de motor en sprak vaktaal. Schetsen
`design/app2/Wand-Motor.html` en `Tel-Motor.html`; Ricardo: eerst de
telefoonschets, daarna "begin maar". De dertig winterdagen beginnen op
1 december, dus eerst Nu en Vandaag.

*Besluit (0.230.0):*

- **De ingang.** Zeven tikken op het versienummer bij Over deze app (vanaf vier
  zegt de pagina hoeveel er nog komen); daarna staat op dat toestel *De motor*
  onder de versie (`sc-motor`). Geen slot: de pagina leest alleen, achter
  dezelfde inlog als de rest.
- **Nu** (`motor.html`): wat hij meet (stand, buiten, zon, net, fasen, accu, en
  veiligheid in één regel), wat er naast hem op zon draait (stekkers op zon,
  warmtebuffers, uitstelbaar witgoed), de oude regeling, wat er te verdelen is,
  wat elke kamer vraagt, en wat hij besluit en afwijst. Bij elke ronde live. Een
  vaste code krijgt een gewoon woord, met de code klein erachter; een code
  zonder woord staat als code.
- **Vandaag:** elk kwartier van vandaag per apparaat wat de motor zou willen,
  een witte rand waar het apparaat iets anders deed, en of de oude regeling
  iets deed (`api/motor/dag`). Tik een blokje voor die ronde, en blader per
  ronde (`api/motor/ronde?t=`): wat de kern toen mat en het besluit dat gold.
  Niets nagerekend: het komt uit het beslislogboek.
- **Kopieer de stand:** het besluit van nu als tekst, met de kamers en
  apparaten als nummers in plaats van hun namen, voor bij een melding.
- **Geleerd (0.231.0):** hoeveel dagen van elk seizoen hij meemaakte, welke
  standen en regels hij zag (met *nog nooit* waar een stand ontbreekt), hoe elke
  kamer warmte houdt uit het thermisch model (afkoelen, zon, per apparaat wat al
  gemeten is), de ligging van de panelen en wat elk apparaat nu aan zon vraagt
  (`api/divergence`, `api/thermisch`, `api/zon`).
- **Vergelijken (0.231.0):** hoe vaak hij het met de oude regeling eens was, in
  totaal en per apparaat (strenger en ruimer apart), hoeveel netstroom het zou
  schelen, de laatste twee weken per kwartier, en waar ze het langst verschilden
  met de reden van allebei. Alles past op de wand zonder schuiven; op de
  telefoon onder elkaar. Rekent de terugblik nog, dan zegt de pagina dat.
- **De oude pagina weg (0.232.0):** `index.html`, `app.js` en Tailwind zijn weg
  (besluit 24 vervalt). Het beginadres is overal Thuis, ook op een eigen server;
  wie `index.html` nog als bladwijzer heeft, komt bij De motor. Installeren en
  de back-up hebben al een eigen plek (Begin en Toegang).
- **Nog niet:** de wissel van *zou doen* naar *deed* op de dag dat SunArc zelf
  regelt.

## 338. Per fase een meter, en de stroom uit het vermogen

*Onderwerp: configuratie en onboarding · Status: geldig*

23 november 2026. Bij Ricardo's ouders (het tweede proefhuis, [336]) is de
aansluiting 3 × 25 A, met een HomeWizard P1-meter. Ricardo: "met 3 fasen kan je
maar 1 meter kiezen in plaats van de 3 die de P1-meter heeft." De fasekaart
bleef leeg en de laadpaal kreeg geen grens per fase.

De oorzaak: de integratie van HomeWizard zet *Stroom fase 1, 2 en 3* (en de
spanning) in Home Assistant standaard uit. Het vermogen per fase staat wel aan.
SunArc zocht alleen stroommeters in A ([78]), vond er geen, en bij Energie was
alleen de netmeter in W te kiezen.

*Besluit:*

- **Een fase kan zijn stroom uit het vermogen halen.** In de configuratie heeft
  een fase `current` (A) of `power` (W), niet allebei. Met `power` is de
  stroom |W| / V, met de spanningsmeter van die fase of anders 230 V. Dat
  gebeurt bij het inlezen (`mapping.ts`): de kern ziet gewoon een stroom, de
  replay blijft hetzelfde. De fasekaart zet de dag van zo'n meter ook om.
- **Vanzelf gevonden:** zonder stroommeter op een fase neemt de dienst het
  vermogen op die fase, maar alleen van de netmeter zelf (P1, DSMR). Het
  vermogen of de stroom per fase van een laadpaal zegt niets over de
  aansluiting. Een stroommeter gaat altijd voor.
- **Zelf kiezen:** bij Energie › Aansluiting staat onder de zekering *Meter per
  fase*, met per fase alle meters in A en W die op die fase meten, die van de
  netmeter eerst. De keuze (`faseKeuze`) blijft bewaard; leeg is weer wat de
  dienst vindt. Een meter van een andere fase wordt geweigerd.
- **De hint:** staat een fase op een meter in W, dan zegt de pagina dat
  SunArc de stroom uitrekent, en hoe het preciezer kan (de stroom per fase bij
  de P1-meter aanzetten). Zonder enige meter per fase zegt hij waar je moet
  kijken.

*Niet:* SunArc zet zelf geen entiteit aan in Home Assistant; dat blijft de keus
van de bewoner.

## 339. Bouwstenen: één schakelaar, één veld, één keuze, één knop

*Onderwerp: weergave · Status: geldig*

24 november 2026, kwaliteitsronde stap 4 punt 8 (één opmaak uit vaste
bouwstenen). Gemeten: van de 5.653 regels in de pagina's was 3.895 opmaak, en
de gewone onderdelen stonden per pagina net anders: zes maten schakelaar (van
36 × 20 tot 50 × 30), vier hoogtes invoerveld (38 tot 48), knoppen van 32 tot
54 hoog, tien kaarten met een eigen binnenrand. De schets *Bouwstenen*
(`design/app2/Wand-Bouwstenen.html`, `Tel-Bouwstenen.html`) zette per onderdeel
de varianten naast elkaar met één voorstel; Ricardo koos.

*Besluit:* de bouwstenen staan één keer in `frontend/src/basis.css`; een pagina
houdt alleen zijn eigen indeling.

- **De schakelaar** (`.schakelaar`): 44 × 26, aan is altijd mint (keuze A, ook
  bij verwarmen, koelen en een lamp). In een rij die zelf de schakelaar is
  (Inrichten, Weergave) tekent `.schakelaar-teken` hem. Een uitgeschakelde
  schakelaar is overal half doorzichtig.
- **Het invoerveld** (`.invoer`): 44 hoog, 15 punten; `.invoer-klein` 34 in een
  regel. Op de telefoon 46 en 16 punten, dan zoomt een iPhone niet in bij het
  typen. Wat bij Klimaat ook `.invoer` heette (een getal met zijn eenheid),
  heet nu `.invoer-met`.
- **De keuze in delen** (`.keuze`): knoppen 36 hoog (`.keuze-klein` 30), het
  gekozen deel zacht wit (keuze A), op zon geel. De vier eigen `.seg`-keuzes
  (Bewoners, Auto, Inrichten, Toevoegen) gebruiken hem nu.
- **De knop:** gewoon 46 (`.knop`, uit kit.css), klein 34 (`.knop-klein`), de
  hoofdknop `.knop-licht`, een tekstknop `.knop-tekst`. De vijftien eigen
  maten verdwenen; alleen de startknop van Begin (54) en de knop van het
  rookalarm (50) zijn bewust groter. Het knopje van Wat je huis kan
  (`.knopje`) is ook een bouwsteen.
- **De kaart** (`.kaart`): 18 boven en onder, 20 opzij, ronding 24; op de
  telefoon 16 rondom, ronding 20.
- **De titel van een pagina** (`.kop-1`): op de wand 46, op de telefoon 30.
  De losse maten in de pagina's (30 tot 40) zijn weg.
- **De foutregel** (`.fout`): 13,5 punten, oranje.

De kleine varianten heten `-klein` achter de naam (zoals `knop-licht`): de
klasse `klein` bestond al voor kleine, zachte tekst en zou kleur en maat
meenemen.

*Nagelopen* met de proefdienst op een kopie van de NAS: foto's van 31 pagina's
op de wand en de telefoon vóór en na, en per pagina gemeten of tekst onder een
schakelaar valt, iets te breed is of onder de rand van de wand komt. Bij
Klimaat viel de bredere schakelaar over "19°"; de regels in de kolommen zijn
iets krapper gemaakt.

*Aangevuld in 0.235.0: de ruimte.* De 255 losse marges in de scripts
(`style="margin…"`) zijn klassen met vijf vaste afstanden in `kit/kit.css`:
`geen-marge`, `boven-`, `onder-`, `links-` en `rechts-` met 4, 8, 12, 16 of 24.
Een tussenmaat ging naar de dichtstbijzijnde (6 werd 8, 10 werd 12, 2 werd 4).
Ze winnen zoals de inline stijl die ze vervangen (`!important`). Vier marges
hangen van een berekening af of zijn `auto` en blijven inline. De vijf vaste
tinten (zon, ijs, mint, gloed, violet) komen in de opmaak uit het thema: 213
keer, de doorzichtige met nieuwe kanalen (`rgb(var(--zon-k) / 0.2)`). Ze zijn in
het lichte en donkere thema gelijk, dus het beeld verandert niet. Wit, donker
en de tekstkleuren bleven vast: daar is de vaste kleur vaak bewust (wit op een
gekleurde knop), en in het thema zouden ze in het lichte thema omklappen. De
kleuren in de tekeningen (het huis, de grafieken) staan in svg-attributen, die
geen themakleur lezen.

*Aangevuld in 0.236.0.* De rijen chips die als keuze werkten (`.chips.seg` bij
Gepland, De motor, met de hand, het stroomblad, het voorbeeldhuis en de zones
bij Klimaat) gebruiken `.keuze`. De bouwsteen staat nu in `kit/kit.css`, met
`.chips.seg` als oudere naam voor de schetsen: één opmaak. De kaarten van De
motor (`mo-kaart`) en Bewoners (`klein-kaart`) zijn ook `.kaart`. De balk
onderin de kaart van Zonnepanelen (`dk-kaart`) is geen kaart en blijft. In
0.234.0 was één `.seg` blijven staan (Inrichten › Klimaat, de keuze per
toestel) terwijl zijn opmaak weg was; die is nu ook `.keuze`.

## 340. De geschiedenis in het besluitenlog, niet in de code

*Onderwerp: kwaliteitsbewaking · Status: geldig*

24 november 2026, kwaliteitsronde stap 4 punt 8. Het rapport: "De code leest
als een dagboek." Geteld: 3.321 verwijzingen naar een besluit in commentaar,
907 datums, 69 keer een naam, en `version.ts` was 5.841 regels, met 365 versies
wat er nieuw is als code in de dienst.

*Besluit:*

- **Wat er nieuw is, is gegevens.** De lijst staat in `backend/src/nieuw.json`;
  `version.ts` houdt het nummer, de vorm (`Nieuw`) en leest het bestand bij het
  starten. De build kopieert het naar `dist`. Een test (`nieuw.test.ts`)
  controleert de vorm van elke versie, wat TypeScript eerst deed. Bij een
  nieuwe versie komt er bovenaan in `nieuw.json` een versie bij.
- **Commentaar zegt wat het nu doet.** Geen datum, geen naam en geen "eerst
  deed het X" in nieuw commentaar: het waarom, wie het vroeg en wanneer, hoort
  hier in het besluitenlog. Een korte verwijzing "(besluit N)" mag, als link
  naar het waarom.
- **Opruimen als je een bestand aanraakt,** niet in één grote ronde: dat raakt
  bijna elk bestand, verandert niets voor de bewoner en botst met werk van
  andere sessies. Een teller (`npm run dagboek`, `test/dagboek-basis.json`)
  houdt per bestand bij hoeveel datums en namen er in het commentaar staan;
  de test faalt als een bestand er meer krijgt, en de basis mag alleen omlaag
  (`npm run dagboek -- --basis`). Bij het vastleggen: 1.062 in 217 bestanden.
- **Eén ronde met een script,** dezelfde dag: de datums tussen haakjes uit het
  commentaar ("(21 november 2026)", "(Ricardo, 5 november)", de datum voor- of
  achteraan tussen haakjes), 779 keer in 191 bestanden. Alleen commentaar
  veranderde; zonder commentaar is elk bestand gelijk gebleven. Over: 257 in 94
  bestanden, die per zin om een keuze vragen ("sinds …", "Ricardo wil …").

## 341. De assistent: een kamer zonder regeling, en wat de boiler doet

*Onderwerp: weergave · Status: geldig*

24 november 2026, kwaliteitsronde stap 4 punt 9 (wat half bleef uit stap 3,
besluit 326). Twee vragen gingen half: "hoe warm is het in de slaapkamer"
gaf hoe warm het in de geregelde kamers was, zonder de slaapkamer; en "wat
doet de boiler" gaf de uitleg waar hij in de app staat, niet wat hij doet.

*Besluit:*

- **Een kamer die SunArc niet regelt:** de woordzoeker haalt de kamer na "in
  de" of "op" uit de vraag (`kamerWoord`), en de assistent zoekt hem in de
  kamers van de indeling, met de thermometer die daar hangt. De kamer met de
  meeste woorden uit de vraag wint ("slaapkamer van Mylan" is niet de
  slaapkamer); "slaapkamer" alleen noemt ze allemaal met een thermometer. Hij
  zegt erbij dat SunArc die kamer niet regelt. Hangt er geen thermometer, dan
  zegt hij dat; een kamer die hij niet kent ook, en dan hoe warm het overal is.
  Een geregelde kamer blijft de vraag waarom (besluit 141).
- **Wat de boiler doet:** een eigen vraag (`boiler`), met dezelfde woorden als
  bij Apparaten (`residentBuffers`): hoe warm hij is en wat hij doet of waarop
  hij wacht. Voor de jacuzzi net zo. "Waarom zie ik de boiler niet" en "waar
  staat de boiler" blijven een vraag over de app. Zonder boiler zegt hij dat,
  met waar je hem toevoegt.
- **Verwarmen:** de boiler zei "zou nu opwarmen op zon" en "bijwarmen", en een
  bron bij Klimaat "mag opwarmen op zon"; dat is nu verwarmen. De test op het
  kale werkwoord vindt "opwarmen" niet (er staat iets voor), en wordt niet
  strenger: de assistent moet "opwarmen" juist verstaan.

## 342. Alleen airco's als warmtebron

*Onderwerp: configuratie en onboarding · Status: geldig*

24 november 2026, kwaliteitsronde stap 4 punt 6 (issue 170). Een bewoner
verwarmt zijn huis alleen met airco's. Bij *Waar komt de warmte vandaan?* kon
dat niet: de keuzes waren cv, warmtepomp, hybride en stadsverwarming. Een
airco helpt standaard op zon, en met een cv-keuze verschenen onderdelen van een
ketel die er niet is.

*Besluit:*

- **Een keuze erbij:** *Alleen airco's* (`airco` in `HEATERS`), bij Energie ›
  Verwarming en bij Inrichten.
- **Geen ketel:** dan geen aanvoertemperatuur en geen thermostaat van de ketel
  bij Energie en Inrichten, geen *Helpen bij de cv* in de configuratie (de
  dienst legt `cvHelp` niet over), en de lijst van airco's die de cv helpen is
  leeg, zodat Klimaat en het blad van een airco er niets over laten zien. De
  app ziet ook geen thermostaat van een ketel (`cvThermostaat` geeft niets).
- **De airco's houden de kamers:** bij het kiezen zet de dienst eenmalig in
  elke kamer waar nog niets de kamer op temperatuur houdt de eerste airco op
  *Houdt op temperatuur* (`aircosHouden`), en bewaart de indeling; die laadt de
  configuratie opnieuw. Wat al houdt, blijft; een kamer zonder airco ook. Een
  airco die je daarna in een kamer zet, houdt de kamer als er nog niets houdt.
  Wat de bewoner daarna per kamer kiest, blijft staan.

*Niet:* een eerder bewaarde aanvoertemperatuur of thermostaat wordt niet
gewist; bij een andere keuze zijn ze er weer.

Nagelopen met de proefdienst op een kopie van de NAS: na het kiezen houdt de
airco van de wasruimte de kamer (daar hing verder niets), de woonkamer bleef
bij de Nest, en Helpen bij de cv had geen airco's meer.

## 343. De zon verdelen: één lijst voor wie de zon krijgt

*Onderwerp: weergave · Status: geldig*

24 november 2026, kwaliteitsronde stap 4 punt 7 (issue 137). Wie de zon krijgt
die over is, stond op drie plekken: de volgorde van kamers en apparaten bij
Klimaat › Voorrang › Op zon, de laadpaal bij Auto en laadpaal, en stekkers en
witgoed elk op hun eigen blad. Er was geen plek die zei wat er nu over is, wie
het krijgt en wie wacht, en geen marge tegen een wolk.

*Besluit:*

- **Een eigen deel bij Energie, *De zon verdelen*** (schets
  Wand-/Tel-Energie-Zon-Verdelen), naast Zonnepanelen. Bovenaan wat er nu over
  is, met een balk van wie het krijgt en wie de volgende is (hoeveel te weinig);
  daaronder één lijst om te slepen: de kamers die op zon helpen, de apparaten
  op zon, boiler, jacuzzi, stekkers en de laadpaal. Per plek het vermogen,
  gemeten als er een meter is die iets meet, anders opgegeven, en wat hij nu
  doet: krijgt zon, laadt, wacht (met hoeveel te weinig), draait (door iemand
  anders aangezet), aan van het net, vol, doet nu niets of vandaag
  overgeslagen.
- **Met de hand per plek:** *Nu eerst* (tot middernacht), *Vandaag overslaan*
  en *Uit de lijst*; wat uit de lijst is, staat onder *Doet niet mee* met
  *Terug in de lijst*.
- **Eén marge voor het hele huis:** hoeveel er meer over moet zijn dan een
  apparaat vraagt (standaard 200 W) en hoe lang minstens aan of uit (standaard
  10 minuten).
- **Op Thuis in de strook:** zolang SunArc meekijkt en er zon over is, zegt de
  strook *De zon gaat nu naar …, daarna …*; het blad achter de strook heeft een
  knop naar het deel.
- **Waar het staat:** de volgorde in `comfort.json` (`voorrang.zon`, nu ook met
  `laadpaal`), en gaat zoals Op zon dat deed naar de regeling als `sunOrder`,
  zonder de laadpaal. De marge en de keuzes met de hand in `zonverdelen.json`
  naast de dataset (`api/zon-verdelen`). Bewaren bij Klimaat laat de volgorde
  staan.
- **Klimaat › Voorrang** houdt alleen koelen en verwarmen per kamer, met een
  knop naar De zon verdelen.

*Niet nu:* de regeling gebruikt de laadpaal in de lijst, de marge en de keuzes
met de hand nog niet. Ze worden bewaard en getoond, en gaan in zodra SunArc de
zon zelf verdeelt; de wintertest vanaf 1 december blijft zo ongemoeid. Dat
staat ook op het scherm.

Nagelopen met de proefdienst op een kopie van de NAS, op de wand en de
telefoon: slepen met een nagebootste vinger zet de volgorde in de regeling,
de marge gaat een stap omhoog en terug, en de strook op Thuis noemt wie de zon
krijgt. De droger die al draaide, heette eerst *Krijgt zon*; nu *Draait*.

## 344. Klaar voor een nieuwe taal: de dienst in één bestand per taal, minder teksten

*Onderwerp: weergave · Status: geldig*

24 november 2026, kwaliteitsronde stap 4 punt 5 (issue 146 wacht op januari).
De app had 6.125 teksten per taal, waarvan een deel niet meer gebruikt werd en
een deel dubbel stond. De zinnen van de dienst stonden in een twintigtal
bestanden, elk met een eigen tabel Nederlands en Engels, en op 65 plekken als
`lang === 'nl' ? … : …` in de code. Duits had zo in al die bestanden een kolom
erbij nodig gehad.

*Besluit:*

- **De app:** 291 teksten die nergens meer gevraagd werden zijn weg, vooral van
  de oude Indeling. 175 teksten die in het Nederlands én het Engels precies
  gelijk onder meer sleutels stonden, hebben nu één sleutel; over pagina's
  heen een gedeelde in `w.` (zoals `w.vandaag`). Alleen sleutels die letterlijk
  in de code staan; wat de code samenstelt, bleef. Van 6.125 naar 5.659.
- **De dienst:** alle zinnen staan in `backend/src/taal/nl.ts` en `en.ts`, per
  onderwerp. Een bestand haalt zijn tabel met `perTaal('onderwerp')`, die pas
  bij gebruik wordt opgezocht, zodat de volgorde van laden niet uitmaakt. Het
  Engels moet de vorm van het Nederlands hebben (`Teksten`); de typecontrole
  zegt wat er in een nieuwe taal mist. Wat de taal zelf bepaalt staat onder
  `algemeen`: de decimale komma (`komma()`), de codes voor de stem en het
  verstaan, en of een maand midden in een zin klein is. Kleine hulpjes voor
  zinnen staan in `taal/hulp.ts`.
- **Wat blijft:** de herkenwoorden van de assistent (dat is verstaan, geen
  tekst), en twee plekken in de meldingen die een bewaarde Engelse naam van de
  melding zelf lezen.

*Niet nu:* Duits zelf (issue 146) komt in januari, na de uitgave. Het doel van
minder dan 4.000 teksten haalt opruimen niet; daarvoor komt per scherm een
lijst met uitleg die weg kan, die Ricardo goedkeurt.

Op het scherm verandert niets. Nagelopen met de proefdienst op een kopie van
de NAS: het huis, Klaarzetten en de assistent antwoorden in beide talen zoals
eerst, met een komma in het Nederlands en een punt in het Engels.

**Aanvulling: woorden als maat, schraplijst deel 1.** Onder de 4.000 teksten
haalt schrappen niet: 4.968 van de 5.658 teksten zijn korte knoppen en
kopjes die de schermen nodig hebben. Ricardo koos woorden als maat, want
woorden kost een vertaling. De rondleidingen blijven. Deel 1 (Inrichten, Je
huis tekenen, Licht, camera's en weer): 137 lange teksten ingekort tot wat je
moet weten of doen, in beide talen; 11 stappenplannen bleven. De knop
*Waarvoor is dit?* heet *Hulp*: de opsomming *Waarvoor dit nodig is* (en *Zo
werkt het* bij Functies, Toegang en Dit scherm) is weg, *Waar vind je het?*,
de rekensom bij Helpen bij de cv, de dagbalk bij Klimaat en de Hulp op de plek
blijven. Staat er niets achter de knop, dan is er geen knop. Samen van 5.658
naar 5.569 teksten en van 32.500 naar 30.570 woorden. Deel 2 en 3 (de andere
schermen) volgen op dezelfde manier, elk na Ricardo's akkoord.

Deel 2 (Energie, Wat je huis kan, Bewoners en toegang, Jij, Daken en panelen,
Met de hand, Auto en laadpaal): 108 teksten ingekort in beide talen; de
blokjes *Waar vind je het?*, de teksten over salderen (die gaan in januari,
besluit 334) en wat al kort was, bleven. Samen nu 29.650 woorden per taal.

Deel 3 (de overige schermen, van Thuis en Opbrengst tot Bewoners, Melden en
De motor): 161 teksten ingekort in beide talen; zoekwoorden, tellingen met een
getal en wat al kort was, bleven. Bij De zon verdelen blijft staan dat de
volgorde meteen geldt en de marge en de hand pas als SunArc zelf regelt. Alle
drie de delen samen: van 32.500 naar 28.386 woorden per taal, en van 6.125 naar
5.569 teksten.

## 345. Eén plek per onderwerp: Meten en regeling, op zon, en warmte vasthouden

*Onderwerp: weergave · Status: geldig*

25 november 2026. Puntjes van Ricardo voor december, eerst als schets
(`Wand-Klimaat-Meten`, `Wand-Energie-Zon-Een`, `Wand-Kan-Warmte`), goedgekeurd
("Ja, bouwen"). Keuze Ricardo bij op zon: De zon verdelen is de ene plek.

*Besluit:*

- **Klimaat › Meten en regeling** is een eigen deel bij Het hele huis, op de
  plek waar de regel naar Soort verwarming stond. De soort verwarming staat
  alleen nog bij Energie. Alle kamers staan onder elkaar met hun temperatuur,
  waarmee ze meten en wie ze regelt (eigen regeling, doet mee met, niet
  geregeld), de zones als korte regel in de kamer. Een tik opent dezelfde keuzes
  als eerst achter "Meten en regeling" in het blad van een kamer: op de wand
  naast een smalle lijst, zodat de wand niet scrolt; op de telefoon onder de
  kamer. Die regel in het blad van de kamer is weg (`warmte.js`: `meten`,
  `metenKamers`). De knoppen van een zone vielen over elkaar; dat is hersteld.
- **Op zon op één plek: Energie › De zon verdelen.** Erbij zet een kamer of
  apparaat echt op zon: de taak Helpt op zon van een airco (rol `zon` in de
  indeling), een elektrische kachel (`opZon` van de bron), een stekker of
  witgoed (`opZon` en `opZonUit` bij de aansluiting, via `instellen.zetOpZon`).
  Uit de lijst zet het daar ook echt uit. Een kamer open in de lijst kiest hoe
  ver het op zon mag (½, 1 of 2 graden, `opZonC` bij het comfort) en welke airco
  of kachel op zon helpt. Wat nergens anders aan of uit kan (een boiler uit het
  instellingenbestand, de laadpaal) gaat zoals eerst in `uit` van
  `zonverdelen.json`. Rechts staat Kan op zon, doet nu niet mee, met Erbij; op
  de wand staat de strook van Thuis daar niet meer, zodat alles past.
- **Elders alleen een regel zonder knop:** bij een kamer van Klimaat "Op zon · 2e
  in De zon verdelen, 1° verder ›"; bij een airco die op zon helpt "Helpt op zon
  ›" in plaats van de keuze (de taak kies je verder uit Houdt op temperatuur en
  Doet niet mee); bij stekker en witgoed in hun blad en bij Toevoegen "Staat in
  De zon verdelen" of "Niet op zon · zet hem erbij". Bij Apparaten wijst "Op zon
  zetten" naar De zon verdelen. Inrichten houdt zijn eigen stap, want die loopt
  alles in één keer langs. De regeling verandert niet: de knoppen schrijven
  dezelfde instellingen als eerst.
- **Wat je huis kan: één straal Op tijd warm of koel.** Hoe je huis warmte
  vasthoudt (besluit 231) was een eigen straal, en zijn blad wees alleen door
  naar Op tijd warm of koel. Nu is het één straal: wat het per kamer weet, wat
  het daarmee straks doet, en wat het nog nodig heeft; 18 stralen. Een oude link
  naar `#thermisch` komt bij `#optijd` uit. Op de telefoon staan de namen van de
  groepen nu langs de ring, zoals op de wand.
- **Ook bij Instellingen en in de verwijzingen** (0.242.1): de tegel Klimaat
  heeft Meten en regeling op de plek van Soort verwarming; de tegel Energie
  volgt de delen van de pagina Energie, met De zon verdelen en Verwarming.
  Zoeken, Hulp op de plek, de stralen Apparaten op zon en de boiler in Wat je
  huis kan, en de zinnen bij Apparaten en Toevoegen wijzen voor op zon naar De
  zon verdelen in plaats van naar het blad van het apparaat.

## 346. Meldingen: kies per soort wat er in de bel komt

*Onderwerp: weergave · Status: geldig*

25 november 2026. Vraag van Ricardo: Instellingen › Meldingen had alleen
batterijen en filters, terwijl de bel veel meer soorten kent. Eerst als schets
(`Wand-Instellingen-Meldingen`, `Tel-Instellingen-Meldingen`), keuze "Alles met
een schakelaar", goedgekeurd ("Ja, bouwen").

*Besluit:*

- **Alle soorten van de bel in vier groepen**: Veiligheid, Je apparaten,
  Energie en SunArc. Elke soort heeft een titel en een korte zin wanneer hij
  komt. Op de wand in twee kolommen, zodat het past zonder te scrollen; op de
  telefoon onder elkaar.
- **Een schakelaar per soort** (`meldingen.uit` in `functies.json`, de lijst
  `BEL_SCHAKELAARS`): nieuw, weg, reageert niet meer, sluipverbruik, panelen en
  daken, slimme stekker, thuisaccu, auto, wiens comfort er geldt, nieuwe versie
  en winterdagen. Een dakvlak dat achterblijft hoort bij de panelen, een update
  van de add-on bij de nieuwe versie.
- **Altijd aan, zonder schakelaar**: rook en koolmonoxide (ook de batterij van
  een rookmelder), een meter die niets levert, en wat niet klopt of mislukte.
  Een apparaat dat SunArc regelt en niet meer reageert, staat er ook als
  Reageert niet meer uit staat (`vast` op de melding).
- **Batterij en filter houden hun grens** (besluit 149), als knoppen onder de
  titel.
- **Wat uit staat, komt niet in de bel en niet op de telefoon.** De dienst blijft
  alles bijhouden; de bel laat het alleen niet zien. Zet je een soort weer aan,
  dan staat wat nog speelt er meteen.
- **Wat je huis niet heeft, staat er niet**: geen auto, geen thuisaccu, geen
  panelen, één bewoner (wiens comfort er geldt), of geen wintertest
  (winterdagen).
- **Wiens comfort er geldt staat standaard uit.** De rest staat aan, zoals het
  was. Terug naar standaard zet ook de schakelaars terug.
- Onderaan links: Op je telefoon, met wat er standaard naar de telefoon gaat en
  een weg naar Profiel, waar elke bewoner dat zelf kiest (besluit 183).

## 347. Eén verhaal over regelen, en de weg naar de uitgave van januari

*Onderwerp: visie en principes · Status: geldig*

25 november 2026. Een tweede kwaliteitsrapport, op 0.243.0, vond dat de
indeling af is, maar dat het verhaal over regelen niet overal meeging met
besluit [312]. De README, de handleiding en het voorbeeldhuis noemden de
dertig winterdagen als weg voor ieder huis, en de assistent begreep "Regelt
SunArc mijn huis al?" niet. Ricardo koos acht dingen, alle acht volgens het advies.

*Besluit:*

- **Eén zin over regelen, overal:** "SunArc kijkt mee en leert je huis kennen.
  Weet het genoeg, dan kies jij per kamer of het mag regelen." Geen datum. Zo
  in de README, de handleiding van de add-on, Wat je huis kan en het antwoord
  van de assistent.
- **Het voorbeeldhuis is een nieuw huis**, zonder oude regeling ernaast en dus
  zonder wintertest (geen `legacyExplanation`). Wat je huis kan laat daar de
  weg van een nieuw huis zien.
- **De assistent kent de vragen over regelen en wat er mist.** "Regelt SunArc
  al?", "Schakelt SunArc mijn verwarming al?", "Wanneer gaat SunArc zelf
  regelen?" en "Neemt het de airco al over?" krijgen het antwoord hierboven,
  nooit een opdracht. "Wat mist er nog?" en "Wat moet ik nog instellen?" wijzen
  naar Wat je huis kan; "Waar stel ik in hoe warm het moet zijn?" naar Klimaat.
  Bij "Hoeveel zon komt er nog?" eerst wat er nog komt; bij "Wat kost stroom
  nu?" de prijs van dit moment (per uur, normaal of dal). Een vraag over de
  laadpaal wijst naar zijn kaart, niet naar Toevoegen.
- **De assistent mag ik zeggen, een scherm niet.** In een gesprek is ik gewoon;
  op schermen staat SunArc of het apparaat ("Hij begint zodra er zon over
  is"). Knoppen in de stem van de bewoner ("Ik woon hier") blijven.
- **De testers krijgen de nieuwe versie rond 10 januari**, los van de
  overstap van de regeling in dit huis. Beta bevriest op 31 december: daarna
  alleen fouten.
- **De losse schermen van Inrichten** (dagdelen, comfort, afwezig, op zon,
  functies, account, de wand, Home Assistant, de stem) gaan naar de pagina bij
  Instellingen, met een balk terug. Nog te bouwen.
- **Eén getal voor hoe ver je huis is: wat er nog mist.** De waaier blijft het
  beeld op de standpagina, zonder eigen getal ernaast. Nog te bouwen.
- **De teksten gaan onder de 4.500 per taal**, beginnend bij Inrichten en Je
  huis tekenen, vóór Duits.

*Wat afviel:*

- **De wintertest laten zien in het voorbeeldhuis.** Mooi om te tonen hoe ver
  het gaat, maar het belooft een nieuwe gebruiker een weg die alleen dit huis
  heeft.
- **De uitgave samen met de overstap eind januari.** Twee grote dingen
  tegelijk, en de testers wachten op samenhang, niet op regelen.

*Kosten:* de zin noemt geen moment. Wanneer een kamer klaar is om te regelen,
volgt uit de analyse in januari ([312]).

## 348. De handleiding volgt de app, en SECURITY.md volgt de deuren

*Onderwerp: kwaliteitsbewaking · Status: geldig*

25 november 2026, stap 3 van de afvinklijst uit het tweede kwaliteitsrapport
([347]). De handleiding noemde routes die er niet meer zijn (Instellingen ›
Assistent, Bewoners en toegang, Mist nog, Je schermen), Inrichten heette op
drie plekken anders lang, en `SECURITY.md` noemde vier soorten schrijven waar
de code er tien kent.

*Besluit:*

- **Routes in de handleiding en de README's lopen via de vier groepen**, met
  de namen zoals ze op de tegels staan: Je huis, Klimaat, Energie, App en
  bewoners. Wat er nog mist, staat bij Wat je huis kan.
- **Inrichten is zeven stappen, zo'n vijf minuten**, in de app, het begin, de
  handleiding, de README's en het commentaar van `inrichten.js`.
- **De deuren staan als lijst in de code** (`SCHRIJFDEUREN` in
  `client.ts`), met per deur één Engelse zin. `SECURITY.md` noemt ze met
  precies die zinnen. Een test houdt de lijst gelijk aan de toetsen in
  `callService`, en `SECURITY.md` gelijk aan de lijst: een nieuwe deur zonder
  regel laat de test falen.

*Wat afviel:*

- **`SECURITY.md` laten maken door een script**, zoals het wijzigingslog. Voor
  tien regels is een test die vergelijkt eenvoudiger, en de pagina blijft
  gewoon te bewerken.

## 349. Thuis lichter, en de telefoon makkelijker te raken

*Onderwerp: kwaliteitsbewaking · Status: geldig*

25 november 2026, stap 4 van de afvinklijst uit het tweede kwaliteitsrapport
([347]). Thuis laadde 2,0 MB en 47 scripts en vroeg de dienst 30 keer iets bij
het openen; de strook op de wand was afgekapt; op de telefoon waren de staven,
de etages, Meld het, het vraagteken en de schakelaars klein, stond Apparaten
over vijf schermen, en stonden er twee vraagtekens die bijna hetzelfde ogen.

*Besluit:*

- **Thuis eerst lichter, dan meten op de wandtablet.** Lukte het getekende
  huis de vorige keer niet en is de tekening niet veranderd, dan laadt Thuis
  de tekenaar (vijftien scripts) niet nog eens. Een plattegrond op trage
  toestellen komt er alleen als de meting op de tablet tegenvalt.
- **De strook op Thuis kapt niet af**: past het zinnetje niet op één regel,
  dan op twee. De blokjes zeggen hoe vaak het gelijk was; het getal staat in
  het blad.
- **Eén vraagteken bovenin.** Heeft de titel hulp op de plek, dan opent het
  vraagteken in de balk die hulp, en daarin staat Zo werkt het huis.
- **Apparaten op de telefoon: elke soort één regel met het aantal**, een tik
  zet hem open. Een soort waar iets mist, staat open. Een kaart is geen link
  meer met een knop erin; de link naar de kamer zit op de naam.
- **Groter op de telefoon**: het vraagteken, Meld het, de etages en het pad
  op een kamer, de schakelaars. Bij de staven van Opbrengst en Sluipverbruik
  kiest een tik de dichtstbijzijnde staaf, en schuiven loopt mee.
- **Een huis zonder panelen** krijgt geen Niet op zon en geen Op zon zetten op
  de kaarten, en geen Hoeveel zon vandaag? op Thuis.
- **Een boiler via Modbus**: bij Warm water en bad staat niet meer dat je bij
  Auto en laden moet kijken. Een boiler uit losse sensoren komt na de overstap.
- **Meld het blijft zoals het is** zolang melden op pauze staat: main krijgt
  tot de uitgave geen nieuwe versie, en wie tikt, leest dat het even niet kan.

*Wat afviel:*

- **Een kort geheugen voor antwoorden bij het openen**, zodat Thuis de dienst
  minder vaak hetzelfde vraagt. Veranderde er intussen iets bij de dienst, dan
  kreeg de pagina een oud antwoord; de tests vingen dat. Het scheelde drie
  vragen van de dertig.
- **Alle bladen van Thuis pas laden als je ze opent.** De scripts staan al
  blijvend in de browser; wat het openen zwaar maakt, is het huis en het
  vragen. Uit elkaar trekken was veel werk voor weinig winst.
- **Bij de staven een keuzelijst per dag.** Schuiven met een vinger is
  sneller en laat de grafiek zoals hij is.

## 350. Dunner: pagina's heten zoals hun regel, en één getal voor hoe ver je huis is

*Onderwerp: kwaliteitsbewaking · Status: geldig*

26 november 2026, stap 5 van de afvinklijst uit het tweede kwaliteitsrapport
([347]). Pagina's heetten anders dan de regel ernaartoe, wie bij Klimaat zocht
miste de soort verwarming, een kamer had vier woorden voor wie hem regelt, er
stonden zes getallen voor hoe ver je huis is, en Inrichten had negen losse
schermen voor dingen die ook bij Instellingen staan.

*Besluit:*

- **Een pagina heet zoals de regel waarop je tikt**, ook in de browser:
  *Bewoners en inloggen*, en *Licht, camera's en weer* heet nu *Extra's*.
  Profiel blijft Profiel.
- **De soort verwarming staat bij Klimaat**, niet meer bij Energie: waar de
  warmte vandaan komt, hoe warm de cv het water maakt en welke thermostaat de
  ketel stuurt. Het antwoord hoort nog steeds bij de aansluiting; een oud adres
  (`energie.html#verwarming`) gaat naar Klimaat.
- **Wie een kamer regelt, heet thermostaat**: *Eigen thermostaat*, *Volgt
  {kamer}* en *Geen thermostaat*. *Meedoen* blijft alleen voor de taak *Doet
  niet mee*.
- **Eén getal: het percentage in de waaier.** Het groeit vanzelf mee terwijl
  SunArc je huis leert kennen. *2 mist* op de tegels en de tellingen bij Wat je
  huis kan gaan weg; wat mist staat er als zin, zonder getal.
- **Wat je zelf uitzette, telt niet mee**: licht of screens bedienen, camera's
  en deurbel, Te doen. Zo kan elk huis 100% halen. Het staat wel grijs in de
  waaier, zodat je het weer aan kunt zetten. Wat uit staat omdat er nog iets
  mist, telt wel.
- **De negen losse schermen van Inrichten zijn weg.** Een oud adres (dagdelen,
  comfort, afwezig, op zon, functies, account, de wand, Home Assistant, de
  stem) opent de plek bij Instellingen, met de balk terug naar Inrichten.
  De spraakassistent helemaal in huis maken kan nog bij Klaarzetten; het
  overzicht van de drie add-ons stond alleen in het losse scherm.
- **De tegel Klimaat** krijgt Verwarming, en Afwezig en vakantie gaat ervan
  af (het zei altijd *vanzelf*); het staat op de pagina Klimaat. Zo past de
  tegel op de wand.
- **Teksten**: 155 die niemand meer gebruikte zijn weg, en 108 die in beide
  talen precies hetzelfde zeiden onder een andere sleutel zijn samengevoegd.
  Van 5.599 naar 5.336.
- **Een test op de toon**: de app zegt geen *ik*, behalve de assistent en een
  knop waarin de bewoner zelf spreekt (*Weet ik niet*, *Ik woon hier*).
  Puntkomma's (106) en uitleg na een dubbele punt (168) hebben een plafond dat
  alleen omlaag mag.

*Nog niet gedaan:*

- **Snoeien tot 4.500 teksten** (Inrichten en Je huis tekenen eerst) en **de
  zinnen van de dienst naar de taalbestanden** (zo'n 195 regels, de meeste in
  `assistant.ts` en `opdracht.ts`). Elk een eigen versie.

## 351. Gasten met alleen een tracker, en wie wat mag

*Onderwerp: configuratie en onboarding · Status: geldig*

Gevraagd op 26 november 2026. In Home Assistant heeft Ricardo mensen die
alleen een wifi-tracker hebben en geen account: Saskia, Rob en Dini, elk als
`binary_sensor.…_thuis_gestabiliseerd` in de configuratie. Zijn zij thuis, dan
telt het huis al als bewoond, met het comfort van de hoofdgebruiker. Bij
Bewoners stonden ze nergens, want daar kwam alleen wie één keer inlogde
(besluit 147 en 151). Een ingelogde gast zag alles, ook de camera's. Hij
bediende alleen licht, scènes en screens, en alleen als hij thuis was. De wand
mocht alles, wie er ook thuis was, en elke ingelogde bewoner mocht
instellingen veranderen. Er is geen schets; de keuzes zijn gemaakt in rondes
vragen. Een eerste opzet met soorten gasten (Familie, Oppas, Hulp in huis)
vond Ricardo te lastig: er zijn nu drie rollen. Dit is een aanvulling op
besluit 147 en 151.

*Besluit:*

- **Eén lijst bij Bewoners.** Bovenaan staan de bewoners op volgorde. Daaronder
  staan de gasten, ook wie alleen een tracker heeft. Schermen zoals de wand
  staan apart onderaan. Eén knop *Iemand toevoegen* heeft twee wegen: *Met
  inloggen* (de QR-code van nu) of *Alleen een tracker*. De kaart *Schermen en
  gasten* gaat weg.
- **Drie rollen:**

  | Rol | Bedienen | Eigen profiel en comfort | Instellingen |
  |---|---|---|---|
  | Bewoner (met account) | ja, overal | ja | alleen de hoofdgebruiker en wie in Home Assistant beheerder is |
  | Gast met account | ja, op zijn telefoon als hij thuis is, en op de wand | nee | nee |
  | Gast met alleen een tracker | ja, op de wand | nee | nee |

  Bedienen is alles met een knop: licht, scènes, screens, klimaat met de hand
  (en *Toch die van*), stekkers en laden. Instellingen veranderen is dat niet.
  De camera's blijven zoals nu: iedereen die kijkt, ziet ze.
- **Zonder account geen bewoner.** Wie alleen een tracker heeft, is altijd een
  gast. Bewoner word je alleen met een account: zoals nu meteen als dat
  account een persoon in Home Assistant heeft, anders als de hoofdgebruiker
  een ingelogde gast bewoner maakt (besluit 151).
- **Een gast met alleen een tracker voeg je zelf toe.** Je kiest uit wat Home
  Assistant al kent: een persoon zonder account, een aanwezigheidssensor of een
  `device_tracker`. Dan geef je een naam. Een bron die al bij iemand anders
  hoort, staat er niet bij; de dienst weigert die ook, zoals nu. Er komt niemand
  vanzelf bij: een sensor die bij niemand hoort, blijft weg tot je hem kiest.
  Alleen de hoofdgebruiker voegt zo iemand toe, verandert hem of haalt hem weg.
  Logt die persoon later in met een account dat bij zijn persoon in Home
  Assistant hoort, dan hoort het account vanzelf bij hem en wordt hij een gast
  met account. Heeft hij alleen een sensor, dan kiest de hoofdgebruiker bij de
  eerste inlog bij wie het account hoort.
- **Een bewoner kan personaliseren, maar geen instellingen veranderen**, tenzij
  hij de hoofdgebruiker is of in Home Assistant beheerder. Personaliseren is
  zijn profiel (hoe de app eruitziet, zijn meldingen) en zijn eigen comfort.
  Instellingen zijn alles onder Instellingen en Inrichten dat voor het hele
  huis geldt. Dit is nieuw: tot nu toe mocht elke ingelogde bewoner dat.
- **Thuis telt altijd.** Elke gast die thuis is, houdt het huis bewoond, zoals
  nu. Een gast bepaalt nooit wiens comfort geldt. Zijn er alleen gasten thuis,
  dan geldt het comfort van de hoofdgebruiker, ook zoals nu.
- **De wand volgt wie er thuis is.** De wand weet niet wie ervoor staat. Is er
  een bewoner thuis, dan blijft de wand zoals nu. Zijn er alleen gasten thuis,
  dan kun je op de wand alleen bedienen en geen instellingen veranderen. Is er
  volgens de sensoren niemand thuis, dan blijft de wand ook zoals nu: er kan
  een gast zonder tracker staan.
- **De dienst toetst het, niet alleen de pagina.** Wat een gast, een bewoner of
  de wand niet mag, weigert de dienst, net als nu bij een gast (besluit 147).
- **Geen nieuwe deur naar Home Assistant.** Een gast bedient via dezelfde
  deuren als de knoppen (licht 97, scènes 100, screens 121, met de hand 235 en
  319, laden 262, stekkers 265). Naam en bron van een gast staan in
  `bewoners.json`; er gaat niets naar Home Assistant, en van een gast wordt
  verder niets bewaard (besluit 147). In de export worden gasten net als
  bewoners "Bewoner 1", "Bewoner 2" (besluit 151).

*In drie versies.* (1) De ene lijst en een gast met alleen een tracker
toevoegen: **gebouwd in 0.247.0**. Een tracker die de configuratie niet noemt,
legt de app erbij als aanwezigheid `bron-<id>`, maar alleen als de
configuratie al aanwezigheid heeft: zonder telt het huis altijd als bewoond
(besluit 40), en één tracker zou dat omdraaien. Een ingelogde gast voeg je bij
Bewoners samen met een gast met alleen een tracker (*Dezelfde als…*). (2) De
rollen in de dienst, en (3) de wand die volgt wie er thuis is: samen
**gebouwd in 0.248.0**, omdat ze dezelfde deuren raken.

- *Bedienen* is een vaste lijst deuren in de dienst (`BEDIENEN`): licht,
  scènes, screens, klimaat met de hand, de klimaatbrug, witgoed, laden,
  stekkers, schakelaars, het kinderslot, *klaar voor* en *klaar om*. Bij
  Bewoners is *Toch die van* het enige wat een gast of de wand dan mag.
- *Instellingen* zijn de deuren die al alleen voor de beheerder waren; die mag
  nu ook de hoofdgebruiker. *De zon verdelen* stond nog open voor elke bewoner
  en hoort er nu bij. Integratie, herstarten en de stem in huis blijven alleen
  voor de beheerder in Home Assistant: die gaan over Home Assistant zelf.
- *De wand met alleen gasten thuis* bedient, en doet wat hij zelf doet: melden
  hoe hij staat, de assistent vragen, Te doen afvinken en een melding
  wegzetten. Bij Instellingen zegt hij waarom de rest niet kan.

Daarna voegt Ricardo zelf Saskia, Rob en Dini toe.

## 352. Korter: Aanpassen opent de pagina, en elke tekst één keer

*Onderwerp: kwaliteitsbewaking · Status: geldig*

26 november 2026, stap 5 van de afvinklijst uit het tweede kwaliteitsrapport
([347]), het deel dat [350] liet liggen: de teksten onder de 4.500 per taal,
te beginnen bij Inrichten en Je huis tekenen. Er stonden er 5.336. Veel zeiden
precies hetzelfde onder een andere sleutel ("Vandaag", "Klimaat"), maar de
code bouwde die sleutels op, dus samenvoegen kon niet. En achter Aanpassen in
Inrichten stonden dertien schermen die Je huis tekenen en Instellingen ook
hebben: twee plekken voor dezelfde instelling.

*Besluit:*

- **Een verwijslijst in `taal.js`**: een tekst die onder meer sleutels
  hetzelfde zegt, staat één keer in elk taalbestand; de lijst zegt welke
  sleutels hem ook gebruiken, met `^` voor een hoofdletter (*van het net*
  wordt *Van het net*). Heeft een taal de sleutel toch zelf, dan wint die, zo
  kan een vertaling ze weer uit elkaar halen. Een test bewaakt dat de lijst
  alleen naar bestaande teksten wijst en dat niets dubbel staat.
- **Aanpassen en Invullen in Inrichten openen de pagina** waar het later ook
  staat, met de balk terug naar dezelfde stap: Je huis naar Je huis tekenen,
  Meter en zekering, Panelen en Prijzen naar Energie, Verwarming naar Klimaat,
  Wie woont hier naar Bewoners. De zeven *Klopt dit?*-kaarten blijven, en Ja
  bewaart wat er staat zoals eerst. Alleen **Wat elk apparaat kan** blijft een
  eigen deel: het bereik verbeteren en zeggen wat een thermostaat verwarmt,
  kan nergens anders. Een oud adres (`#huis`, `#zekering`, `#meten` en zo)
  gaat naar zijn pagina. Zo'n 1.500 regels code minder.
- **Meldingen staat één keer** bij Instellingen: bij Extra's, niet nog eens
  als eigen regel op de tegel App en bewoners.
- **Geschrapt**, zoals besproken: een onderschrift dat de kop herhaalt, noten
  en tips onderaan (ook de tips per koppeling bij Wat elk apparaat kan; dat hij
  er twee keer in staat, blijft), en bijna gelijke zinnen samen (*Laat los
  waar het moet komen* voor alles wat je sleept, *Nu: …* voor elke meting).
  Teksten die niemand meer gebruikte, zijn weg.
- **Van 5.336 naar 4.499 teksten per taal.** Het plafond voor puntkomma's gaat
  naar 97 en dat voor uitleg na een dubbele punt naar 162.

*Nog niet gedaan:*

- **De zinnen van de dienst naar de taalbestanden**: gedaan in besluit 353.

## 353. De zinnen van de dienst in de taalbestanden

*Onderwerp: weergave · Status: geldig*

26 november 2026, stap 5 van de afvinklijst uit het tweede kwaliteitsrapport
([347]), het laatste deel. Besluit 344 zette de tabellen van de dienst in
`taal/nl.ts` en `en.ts`, maar zo'n 230 regels kozen nog midden in de code
tussen een Nederlandse en een Engelse zin (`nl ? 'Klaar.' : 'Done.'`): de
antwoorden van de assistent, licht en schermen bedienen, laden met een zin,
met de hand, iets voor later en Te doen. Duits had daar overal een derde tak
nodig gehad.

*Besluit:*

- **Elke zin staat in het taalbestand**, per onderwerp: `vraag` (de
  antwoorden van de assistent), `opdracht` (licht en schermen), `laadzin`,
  `handZin` (met de hand, de klimaatbrug, afval, de dagregels voor het
  taalmodel), `gepland` en `tedoenZin`. Een zin met getallen of namen is een
  functie; het Engels heeft dezelfde vorm, de typecontrole bewaakt dat.
- **Wat de taal bepaalt, hoort bij de taal**: "op zolder" maar "in de keuken",
  "de zolder" of "het kantoor", "de plafonnière" (`dingNaam` en `kamerZin`
  staan nu in `taal/hulp.ts`), en de woorden voor een lichtmoment.
- **Een test** zoekt in de code van de dienst naar een keuze tussen een
  Nederlandse en een Engelse zin, en vindt er geen.
- **Wat blijft**: wat een bewaarde Engelse naam leest (meldingen, wat er nieuw
  is), tabellen die een rapport omzetten (het weer, vandaag, de vragen bij de
  eerste start, de etages), de uitspraak voor Piper en de opdrachten aan het
  taalmodel. Die kijken naar de taal, maar kiezen geen zin.

Op het scherm en in wat de assistent zegt verandert niets; alle tests van de
assistent geven dezelfde zinnen in beide talen.

## 354. De buitentemperatuur van een airco, met het weer als controle

*Onderwerp: meten, data en analyse · Status: geldig*

26 november 2026. In het tweede proefhuis heeft de inrichting vanzelf de
buitenmeter van een airco als buitensensor gekozen: de naam zegt
"Buitentemperatuur", en een andere is er niet. Over drie bewolkte
novemberdagen naast het weerbericht (met.no): de woonkamer-airco gemiddeld
0,7° warmer (meestal −0,2 tot +1,6, één keer 2,9), de slaapkamer-airco 0,2°.
Dat de airco draait, maakt de meting niet hoger. Maar de meter valt vaak een
paar minuten terug op precies 0,0 en springt dan terug (de slaapkamer 127
keer, de woonkamer 23 keer), en hij valt soms helemaal weg. Een buitenunit in
de zomerzon kan graden te hoog meten; dat is nog niet gezien, maar wel te
verwachten. De buitentemperatuur telt bij Helpen bij de cv (wat goedkoper
verwarmt), het thermisch model, de assistent en Thuis.

Drie opties lagen voor: alleen de storingen eruit, de airco als bron met het
weer als controle, of altijd het weer. Ricardo koos de tweede.

*Besluit:*

- **Storingen tellen niet.** Weg, onleesbaar, of precies 0,0 terwijl de meter
  net nog een graad of meer van nul af zat: geen meting. Dan geldt de laatste
  goede waarde nog een kwartier, daarna het weer. Rond het vriespunt blijft
  0,0 gewoon een meting.
- **De rustigste meter.** Is de gekozen meter de buitenunit van een airco, dan
  kijkt de dienst ook naar die van de andere airco's, en telt de meter met de
  minste storingen in het laatste etmaal. Bij gelijk blijft hij bij de vorige
  keus, anders bij die uit de configuratie.
- **Het weer als controle.** Zit de meter langer dan een uur meer dan 3° naast
  het weer van nu (de gekozen weerbron: een weerentiteit, Open-Meteo of
  Buienradar), dan neemt de dienst het weer, tot het verschil weer 2° of
  minder is. Dat staat dan in de bel bij wat van buiten niet klopt (besluit
  314), met een knop naar De motor; de melding gaat vanzelf weg.
- **Zonder buitensensor in de configuratie verandert niets**: dan blijft de
  kolom leeg in het logboek, zoals besluit 30 wil, en tonen Thuis en de
  assistent het weer.
- **Bij het inrichten** zegt de vondst erbij dat het de buitenunit van een
  airco is, en wat SunArc doet als hij afwijkt.

De keuze zit in de dienst (`web/buitenmeting.ts`), niet in de vertaling van
Home Assistant naar het model: die blijft zuiver, zodat de replay hetzelfde
geeft. Op de drie dagen van het proefhuis gaf de nieuwe keuze geen sprong
van een graad of meer meer, en nam het weer het niet over.

## 355. Zelf bijstellen herkennen in de schaduw

*Onderwerp: kern en regeling · Status: geldig*

27 november 2026. De voorproef met de novemberdata liet zien dat de bewoners
de Nest overdag zelf hoger zetten (20,4 tot 21 graden, 30% van de dagtijd). De
oude regeling neemt dat over; de schaduw herkende het niet en zette in zijn
eigen boekhouding 20 terug. Daardoor leek SunArc 0,6 graden kouder dan hij in
het echt zou zijn, en is de wintertest geen eerlijke vergelijking. Besluit 74
(met rust laten tot het volgende dagdeel) gold alleen voor echt schakelen,
omdat de herkenner een stand vergelijkt met de laatste opdracht van SunArc, en
in de schaduw gaat er geen opdracht uit.

Een proef op de NAS liet zien dat Home Assistant elke opdracht meldt
(`call_service`), met wie hem gaf: een automatisering of script heeft een
`parent_id`, een bewoner in een dashboard of de app niet. Wie aan het apparaat
zelf draait, geeft in Home Assistant helemaal geen opdracht. De geschiedenis
van Home Assistant bewaart dat niet voor setpoints; het moet dus live.

*Besluit:*

- **De dienst volgt de opdrachten aan klimaatapparaten.** Alleen lezen. Mag het
  token dat niet (geen beheerder), dan staat dat in het logboek en loopt de
  rest door zonder herkennen.
- **Een nieuwe stand zonder opdracht uit een automatisering in de drie minuten
  ervoor is de bewoner.** Afronding (minder dan een kwart graad) telt niet. De
  eerste stand na het opstarten of na herverbinden is alleen een beginpunt.
- **Dan geldt besluit 74 ook in de schaduw.** Het apparaat is overgenomen tot
  het volgende dagdeel; de arbiter laat het met rust. De boekhouding van de
  schaduw (besluit 49) neemt de stand van de bewoner over en houdt die vast,
  ook als de oude regeling het echte apparaat intussen verzet. Een nieuwe
  bijstelling is de nieuwe stand en begint de tijd opnieuw. Zelf uitzetten
  beëindigt de ingreep; de regeling gaat verder vanaf uit (49b).
- **Over een herstart heen bewaard** in de eigen stand (besluit 62), en in elk
  record van het beslislogboek als `ingrepen`: apparaat, sinds, tot, actie en
  setpoint. Het logboek krijgt een regel bij elke bijstelling.
- **De app toont het al**: "Iemand bediende hem zelf", met de eindtijd.

Wat dit niet ziet: een apparaat dat uit zichzelf een andere stand kiest (een
eigen schema in de Nest) telt als de bewoner, en een bijstelling binnen drie
minuten na een opdracht van de oude regeling telt als de regeling. Beide zijn
zeldzaam en terug te vinden in het logboek. Bij echt schakelen (stap B) neemt
`override-detector.ts` het over; de regel is dan dezelfde.

*Aanvulling (28 november 2026, versie 0.252.1):* een automatisering die op de
klok start (de oude regeling elke drie minuten, en om 06:00, 08:00 en 22:00)
geeft opdrachten zonder `parent_id`. De eerste versie zag die als de bewoner.
De regel is nu: een opdracht **zonder gebruiker** (`user_id`) komt van een
automatisering of script. Een bewoner in een dashboard of de app geeft er een
met zijn gebruiker, en aan het apparaat zelf geeft hij er geen. De opdrachten
van SunArc zelf hebben de gebruiker van zijn token en tellen dus als bewoner,
zoals bedoeld voor met de hand.

## 356. De avond verlengen alleen met een lamp van voor de nacht

*Onderwerp: kern en regeling · Status: geldig*

28 november 2026. Om 05:45 deed de bewoner de sfeerverlichting aan voor een
vroege dienst. SunArc ging meteen naar Dag en zou de Nest op 20 graden hebben
gezet; de oude regeling bleef tot 06:00 op Nacht. Een brandende lamp in
`eveningExtensionLights` maakte de hele nacht, van 22:00 tot 06:00, Dag
(besluit 92). De oude regeling verlengt alleen tot 03:00, maar ook met een
lamp die pas na tienen aanging.

De bewoner: de Dag hoort alleen door te lopen als er nog licht brandt op het
moment dat de nacht wil beginnen, en niet terug te komen als iemand later het
licht aandoet.

*Besluit:*

- **Alleen een lamp die al brandde voor de nacht begon, houdt het Dag.** Gaan
  alle lampen uit, dan is het Nacht, en een lamp die daarna aangaat, verandert
  dat niet. Geen geheugen nodig: van een lamp weet Home Assistant sinds wanneer
  hij aan is (`last_changed`), en die tijd moet voor de nacht liggen.
- **Hooguit tot 03:00**, zoals de oude regeling: een vergeten lamp verwarmt
  niet de hele nacht.
- Onbekend sinds wanneer (na een herstart van Home Assistant) verlengt niet:
  dan liever Nacht.
- De app zegt het bij Nog Dag: "Gaat het uit, of wordt het 03:00, dan wordt het
  Nacht."

*Wat afviel:* de dag terug laten komen tot 03:00 zoals de oude regeling; dat
is wat de bewoner juist niet wil. De oude regeling op de Pi doet het nog wel
zo; voor een eerlijke wintertest hoort zij dezelfde regel te krijgen.

*Aanvulling (28 november 2026):* de oude regeling op de Pi kreeg dezelfde
regel, met `last_changed` van de lampen in `scripts.yaml`.

## 357. Wat comfort aanhoudt, is geen ruimte voor zon

*Onderwerp: kern en regeling · Status: geldig*

28 november 2026. Om 09:19 leverde de zon niets en nam het huis 941 W van het
net, maar zag SunArc in de schaduw 2.196 W om te verdelen. Hij zou de airco op
zolder 956 W "op zon" hebben gegeven. Een deel van die ruimte was de badkamer:
elektrische vloerverwarming met een infraroodpaneel, samen 1.150 W, die ook op
zon mag (besluit 132). Wat op zon mag, telde als terug te winnen (besluit 178),
ook als de badkamer gewoon verwarmde omdat hij te koud was. Dan schakelt de
regeling hem nooit terug, dus komt die stroom nooit vrij.

*Besluit:*

- **Een hoofdapparaat dat comfort aanhoudt, telt niet als ruimte.** Vraagt
  zijn kamer om verwarmen of koelen en kan hij dat, dan blijft hij aan, en is
  zijn verbruik geen ruimte voor een ander (`comfortHoudtAan` in `vermogen.ts`,
  dezelfde regel als in comfort).
- **Verwarmt hij boven zijn doel door omdat er zon is, dan telt hij wel**: dat
  verbruik schakelt de regeling terug als de zon wegvalt.
- **Voor elk apparaat**, met of zonder verbruiksmeter: met een meter telt de
  meting, zonder meter de schatting.
- In de schaduw geeft de adapter het echte verbruik per apparaat mee
  (`observedDrawPerActuatorW` in plaats van één getal, besluit 49b), zodat de
  kern ook daar kan weglaten wat comfort aanhoudt.

*Wat afviel:* de badkamer helemaal uit het budget laten. Op zon mag hij juist
boven zijn doel doorverwarmen, en dan hoort zijn verbruik er wel in.

## 358. Een verwarmende airco draait door met wat hij geleerd heeft

*Onderwerp: kern en regeling · Status: vervangen door 359*

*Correctie, 28 november 2026:* de reden hieronder klopt niet. Dat een airco op
22° stilvalt en alleen lucht rondblaast, was een aanname en niet gemeten. De
stroommeters spreken het tegen (besluit 359). In 0.255.1 is dit teruggedraaid.
De tekst blijft staan als verslag van wat 0.255.0 deed.

28 november 2026. Een airco hangt hoog aan de wand en meet daar zijn eigen
warme lucht. Die ochtend mat de airco in de woonkamer 23,5 tot 24° terwijl de
Nest 20,2° gaf, en op zolder 21° tegen 17,9° van de Hue. Doordraaien (besluit
303) zette hem het verschil hoger, maar hooguit 2°, en alleen bij helpen bij de
cv. Bij 22° denkt zo'n airco dat hij klaar is, terwijl de kamer nog 19,3° is:
hij blaast dan alleen lucht rond. De oude regeling zette hem ook op 22°. De
keuzes zijn van de bewoner.

*Besluit:*

- **Per airco leren hoeveel hoger hij meet.** Verwarmt een airco al twintig
  minuten (echt, in Home Assistant), dan komt het verschil tussen zijn eigen
  meter en de kamer erbij, één meting per vijf minuten. Na twee uur verwarmen
  telt het geleerde verschil, en zet doordraaien hem zoveel hoger, hooguit 5°.
  Tot dan het verschil van nu, hooguit 2°, zoals besluit 303. Een kamer die met
  de airco zelf meet, leert niets. Het geleerde blijft bewaard in
  `own-state.json` (`AircoVerschillen` in `adapters/airco-verschil.ts`).
- **Met een geleerd verschil telt dat getal, niet het verschil van dit
  moment.** Anders kruipt de stand bij elke warme meting naar de grens.
- **Op het doel gaat de stand terug naar het doel.** De airco meet zelf al
  warmer en valt vanzelf stil, zonder uit en weer aan te gaan.
- **Helpen bij de cv zet hem uit een halve graad boven het doel**, en niet meer
  op het doel; daartussen staat hij stil op het doel. Het halve uur aan en het
  kwartier uit blijven.
- **Voor elke airco**: bij helpen bij de cv, bijspringen, verwarmen op zon (tot
  het bovenste comfort) en als hoofdverwarming van een kamer. Een airco is wat
  verwarmen én koelen kan; een thermostaat als de Nest meet de kamer zelf en
  krijgt het kale doel. Nooit boven wat het apparaat kan (`verwarmStand` in
  `core/doordraaien.ts`).
- Aan en uit beslist SunArc met de meter van de kamer. Valt de verbinding weg,
  dan zet de beveiliging de airco's terug, zoals altijd.

*Wat afviel:* een vaste 4°: de ene airco hangt hoger dan de andere. Zelf
instellen per airco: een getal dat de bewoner niet kan weten zonder te meten,
terwijl SunArc het al meet.

## 359. Doordraaien terug naar twee graden: de airco's vielen niet stil

*Onderwerp: kern en regeling · Status: geldig*

28 november 2026. Besluit 358 ging ervan uit dat een airco stilvalt zodra zijn
eigen meter boven zijn stand komt. Daarvoor was alleen naar temperaturen
gekeken. Na het uitrollen is het verbruik opgezocht, en dat zegt iets anders:

- De airco in de woonkamer stond op 22° en mat zelf 23,5 tot 24,5°. Hij vroeg
  559 tot 618 W (09:34–10:19) en 420 tot 600 W (19:24–21:29).
- De airco op zolder stond op 20° en mat zelf 21,5 en 22°. Hij vroeg 416 en
  445 W (19:19 en 19:24).

Ze regelden terug, maar stopten niet. Het verbruik is per vijf minuten uit de
historie van Home Assistant gelezen. `hvac_action` melden deze airco's niet.

*Besluit, op verzoek van de bewoner:*

- **De regeling is weer die van besluit 303**, met dezelfde code als in 0.254.4:
  alleen bij helpen bij de cv krijgt een airco het verschil tussen zijn eigen
  meter en de kamer erbij, hooguit 2°. Bij bijspringen per kamer, op zon en als
  hoofdverwarming krijgt hij het doel. Helpen bij de cv stopt weer op het doel.
- **SunArc leert het verschil niet meer.** Wat 0.255.0 in `own-state.json`
  bewaarde, wordt niet gelezen en verdwijnt bij de volgende keer bewaren.
- **Eerst meten, dan pas een nieuwe regel**: temperatuur én verbruik, bij
  verschillende standen, het liefst met de cv uit.

*Wat nog niet bekend is:* hoeveel de airco bijdroeg, want in de bekeken
besluiten stookte de cv steeds mee zolang de airco in de woonkamer aanstond;
wat een hogere stand doet met het verbruik en het rendement; en hoe een airco
zich gedraagt als zijn stand teruggaat naar het doel. Deze metingen zeggen dus
ook niet dat 2° de beste grens is.

*Wat afviel:* 358 houden en alleen leren als de airco stroom vraagt. Dat maakt
de meting netter, maar herstelt de reden voor een hogere stand niet.

## 360. Een groep van lampen staat als één lamp in het huis

*Onderwerp: weergave · Status: geldig*

28 november 2026. In een proefhuis staan de terraslampen en de spots in de
keuken in Hue in een groep, maar SunArc toonde alleen de losse lampen. Alle
groepen kwamen binnen, met hun lampen. Een groep telde alleen als lamp als een
lamp erin in Home Assistant verborgen of uitgezet was ([96], [97]), of als hij
van Zigbee2MQTT kwam ([221]); de rest viel weg. De bewoner: "de groep is
belangrijk en losse lampen juist niet", voor elk huis en elk merk. Ook een hele
Hue-kamer vervangt zijn lampen; dat koos hij, met per groep een schakelaar om
terug te gaan. Daarmee vervalt uit [221] dat Hue-zones en groepen van Home
Assistant blijven zoals ze waren.

*Besluit:*

- **Een groep van twee of meer lampen vervangt zijn losse lampen**
  (`web/lampgroepen.ts`): een Hue-kamer of -zone, een groep van Home Assistant,
  ZHA of Zigbee2MQTT. De groep staat waar de meeste van zijn lampen stonden.
- **Wat erin zit, zegt Home Assistant,** met `group_entities` of `entity_id`, of
  Zigbee2MQTT. Nooit een naam: noemt een groep zijn lampen niet of alleen bij
  naam, of is hij zelf verborgen of uitgezet, dan verdwijnt er geen lamp. Zonder
  verbinding noemt Home Assistant de lampen van een groep niet; dan gelden de
  lampen die hij eerder noemde, zolang de dienst draait.
- **Dezelfde lampen in meer groepen:** er staat er één. De groep die er al
  staat of al een plek heeft gaat voor, dan Zigbee2MQTT, dan een zone of eigen
  groep, en de Hue-kamer als laatste.
- **Een groep die een gebied schakelt, is geen lamp:** hij bevat een andere
  groep van twee of meer lampen, of zijn lampen hangen in meer gebieden en
  hooguit de helft in hetzelfde gebied. Wat in geen kleinere groep zit, blijft
  los. Voor verborgen en uitgezette lampen blijft [96] zoals het was.
- **Een groep van één lamp** vervangt niets. Zit die lamp ook in een getoonde
  groep, dan staat zijn eigen groep ernaast, zoals een zone om één ledstrip.
- **Een eigen keuze verdwijnt niet stil.** Heeft een van de lampen een eigen
  naam, zone, plek of raam, is hij verborgen, een favoriet, deel van een
  geplande taak of de lamp voor de nacht, dan blijft de groep los tot de bewoner
  kiest. Een kamer alleen telt pas als de lampen over kamers verdeeld zijn en
  een ervan ergens anders staat dan zijn gebied zegt: Je huis bewaart de kamer
  van elk apparaat, ook als niemand die koos. Een kamer van een gebied dat in
  Home Assistant weg is, telt niet. Een groep van Zigbee2MQTT was altijd al één
  lamp, en blijft dat tot de bewoner kiest.
- **Losse lampen tonen** staat in het blad van de groep en van elke losse lamp
  ervan, bij Apparaten en bij Apparaat toevoegen. De keuze staat per groep in de
  indeling (`lampgroepen`, `samen` of `los`). Wat je bij de groep en bij de
  losse lampen instelde, blijft allebei bewaard, ook als Je huis bewaart.
- **De rest werkt door:** scènes blijven bij de kamer van de groep, en een
  geplande taak met een lamp achter de groep schakelt die lamp nog, maar niet
  als de bewoner hem verborg. Een favoriet van zo'n lamp blijft bewaard en staat
  er weer als de lampen los staan.

*Wat afviel:* alleen zones en eigen groepen, en een Hue-kamer niet: wie in Hue
alleen kamers heeft, zag dan nog steeds losse spots. De lampen laten verbergen in
Home Assistant: dat moet de bewoner dan zelf uitzoeken, per lamp.

## 361. Witgoed herkennen in elke taal, en het getal op Toevoegen uit de lijst zelf

*Onderwerp: configuratie en onboarding · Status: geldig*

28 november 2026. In een proefhuis met een Nederlands Home Assistant vond SunArc
de droger en wasmachine van Home Connect niet. [178] herkent witgoed aan de
Engelse naam van de entiteit, maar daar heet hij `…_start_op_afstand`. En het
getal op Toevoegen telde een verborgen laadpaal mee, terwijl Toevoegen die bij
Verborgen zet.

*Besluit:*

- **Eerst de naam, zoals altijd; daarna de vaste sleutel van de koppeling**
  voor apparaten die dan nog niet gevonden zijn (`findAppliances`): de
  `translation_key` van Home Connect (`remote_start`), Miele (`mobile_start`),
  LG ThinQ (`remote_control_enabled`) en SmartThings (`remote_control`), of
  `RemoteControlStartAllowed` in de `unique_id`, zoals bij Home Connect Alt. Die
  zijn in elke taal gelijk, ook na hernoemen. Bij Home Connect is
  `remote_control` geen toestemming om te starten. Ook de status, de resterende
  tijd en de voortgang komen zo nodig van de sleutel.
- **Wat op de sleutel gevonden wordt, komt achteraan.** Zo houdt een apparaat
  dat al gevonden werd zijn id, en daarmee de keuze van de bewoner.
- **Eén machine via twee koppelingen telt één keer** (aangevuld in 0.256.2),
  zoals Home Connect naast Home Connect Alt: in 0.256.1 stond zo'n droger er
  dubbel. Noemen beide koppelingen het nummer van het apparaat in de
  `unique_id`, dan zegt dat het; anders hetzelfde model. De koppeling die op naam
  gevonden werd, blijft. Via één koppeling zijn twee dezelfde machines er twee.
- **Op de sleutel alleen een wasmachine, droger of vaatwasser.** De soort komt
  van de naam, het model of de vaste sleutels. Een koffiemachine of oven hoort
  niet vanzelf bij apparaten op zon; hoe die eruit moeten zien, is nog een
  keuze.
- **Vinden is niet bedienen.** Starten ([238]) en het kinderslot ([299]) werken
  pas als de bewoner het apparaat op zon zet. De deuren zijn gelijk gebleven.
- **Het getal op Toevoegen is de lengte van Nieuw gevonden:** beide schermen
  gebruiken `toevoeglijst.js`. De knop telt pas als de gegevens binnen zijn.

*Aangevuld in 0.263.0 (30 november 2026): elke machine één keer, ook in het
Engels.* Daar passen bij Home Connect `remote_control` en `remote_start` allebei
op de naam. Eén machine stond er dan twee keer, en de eerste gebruikte soms
`remote_control`. Die zegt niet of starten op afstand mag.

- **Per machine één keer, met de sensor voor starten,** ook als de bewoner die
  hernoemde. Is er bij Home Connect alleen `remote_control`, dan is de machine
  niet te starten en telt hij niet mee. Dezelfde machine via twee koppelingen
  telt ook één keer als beide op de naam passen.
- **Het nummer van wat wegvalt (droger-2) blijft leeg.** Schoof een andere
  droger op naar dat nummer, dan kreeg die de keuze voor de eerste machine. Dan
  kon SunArc de verkeerde starten.
- **Een keuze voor op zon blijft bij dezelfde machine** (`herstelMachines`), als
  de bewaarde sensor alleen over bedienen gaat, of als zijn nummer verviel. Dat
  gebeurt pas als elke startsensor uit het register geladen is. Na een herstart
  kan de tweede droger er eerder zijn dan de eerste, en dan heet hij even
  `droger`. Het gebeurt nooit over de keuze voor een andere machine heen.

## 362. Je huis volgt het echte huis: woningsoort, dak, kamers, erf en overkapping

*Onderwerp: weergave · Status: geldig*

29 november 2026. In een proefhuis klopte Je huis op veel plekken niet. Een
hoekhuis met een garage werd een vrijstaand huis. Boven de tweede etage zit een
vliering, maar die etage kreeg schuine muren. Gebieden die in Home Assistant weg
waren, bleven staan. De overkapping stond op de begane grond. De bewoner koos
met schetsen wat het moet worden en vroeg om het in zes versies te bouwen, de
reparaties eerst. Daarmee gaat dit voor op [310] (geen nieuwe functies tot
januari).

*Besluit, versie 1 (0.256.3, de reparaties):*

- **Onder het dak:** zonder keuze van de bewoner ligt de bovenste etage onder
  het dak als hij Zolder heet (of Dak of Vliering), of als er drie etages boven
  de grond zijn. Een kelder telt niet mee. Anders zit er een vliering boven. In
  3D liep de bovenste etage altijd door tot in de nok. Nu krijgt hij dan een
  plafond en een dicht dak. Van een dicht dak tekent SunArc ook een vlak dat net
  van je af kijkt: de helling telt mee, anders kwamen de muren eroverheen.
- **De goot van het hoofddak:** 3D BAG geeft het laagste punt van het hele pand,
  en dat kan een garage of afdak zijn. De goot komt nu uit de grote dakvlakken
  die tot binnen een meter van het hoogste punt reiken. Blijven ze ver onder de
  nok, dan geldt het kenmerk nog. Dat werkt ook voor een huis dat de kaart al
  koos. Kent SunArc van een zadeldak of schilddak de helling aan beide kanten,
  dan rekent het de goot daaruit, zoals het al deed.
- **De voorkant:** zonder voorkant nam de tekening het zuiden. Laat de bewoner de
  kaarten kijken, dan is het nu de straat van het adres, of de enige straat die
  er is. Dat staat in `tekenVoorDeg`, apart van `voorgevelDeg`: dat veld telt
  voor de zon als keuze van de bewoner. Het geldt alleen voor een vorm van de
  kaart. Is daar al op getekend, dan blijft het zoals het was, want de tekening
  draait niet mee. Een rechthoek zonder kaart draait ook niet.
- **Wat alleen Je huis kent** (de straten, de voorkant daaruit en wat weg is)
  blijft staan als Daken en panelen bewaart. Die pagina stuurt het niet terug,
  en wiste het dus.
- **Een etage die Buiten, Tuin, Outside of Garden heet, is buiten,** op welk
  niveau hij in Home Assistant ook staat, en alleen als hij precies zo heet.
  Overkapping en pergola zijn ook namen voor buiten. Dit geldt voor een nieuw
  voorstel; een bewaarde indeling volgt in versie 3.
- **De schakelaar bij Te doen** gebruikt de gewone maat van de bouwsteen. Met
  een eigen maat stak het knopje op de telefoon 8 px buiten zijn vak.

*Versie 2 (0.257.0, wat voor huis):*

- **Een muur telt alleen waar huis tegen huis staat** (`web/woonmuren.ts`). Op de
  kaart is een pand vaak het huis met garage en uitbouw samen, dus de omtrek
  alleen zegt te weinig. Het hoofddeel van een gebouw zijn de dakvlakken tot
  twee meter onder de top van de grote vlakken, vanaf 4,5 m. Elke kwart meter
  kijkt SunArc haaks op de muur: staat aan beide kanten het hoofddeel van een
  woning, dan telt dat stuk. Een buurhuis telt vanaf twee meter. Een gebouw
  zonder verdieping, zoals een bungalow, telt helemaal mee. Een schuur niet.
- **De soort hangt niet van de voorkant af:** geen buurhuis is vrijstaand, twee
  tegenover elkaar is een tussenwoning, en anders zegt het buurhuis het: staat
  dat zelf ook tegen een ander huis, dan is dit een hoekhuis, anders een
  twee-onder-een-kap. De voorkant zegt alleen of een muur links, rechts of
  achter is. Getoetst op een rij van acht huizen: alle acht goed. Met alleen de
  omtrek waren er twee fout.
- **Het huis is het hoge deel** (`knipLaag`) als de bewoner een kaart kiest en
  de dakhoogtes bekend zijn. De lage delen vanaf 6 m² komen er los bij, met id
  `laag-…`: een smal, diep deel naast het huis is een garage, de rest een
  uitbouw. Ze horen vanzelf bij het huis; met aantikken zou een huis met een
  aanbouw een stuk begane grond kwijtraken. De rand van een dakvlak is in de
  lasermeting rafelig, dus het hoge deel loopt tot waar het dak nog over de
  helft van zijn diepte ligt. Is het hoge deel geen rechthoek, dan blijft het
  pand heel. Ook als er al op een kaart getekend is: die tekening staat ten
  opzichte van de hoek van het huis. Zo past ook het dak bij het huis en klopt
  de goot: in het proefhuis 5,3 m, waar die eerst 4,2 tot 4,6 m was.
- **Bewaard** worden alleen stukken muur en hooguit 24 dakvlakken in meters,
  zonder namen (`daken.woonmuren`). Opnieuw kijken vult ze aan. Hoogtes worden
  nooit vervangen door alleen een omtrek.
- **Het vooraanzicht** in het blad tekent de rij van die dakvlakken, met de
  muur tussen twee huizen gestreept.
- **Zonder dakhoogtes** (OpenStreetMap, of buiten Nederland) en met buren links
  en rechts wijst de bewoner zijn garage aan. Dat bewaart gewoon de soort en de
  muren.
- **Eén keer opnieuw:** ziet de 3D-kaart iets anders dan de bewoner koos, dan
  vraagt Je huis het nog eens. Ook na Nee komt de vraag niet terug, op geen enkel
  scherm (`woningGezien`). Alleen met hoogtes, en niet bij een appartement.
- **Een gebouw achter een dicht dak** heeft geen naam op dat dak.

*Versie 3 (0.258.0, kamers volgen Home Assistant):*

- **Na elke keer lezen** (bij verbinden en elk kwartier) legt `volgHa`
  (`web/kamers-ha.ts`) de bewaarde indeling naast de gebieden. Eerst keek SunArc
  na de eerste keer bewaren nooit meer.
- **Weg in Home Assistant:** de kamer verdwijnt alleen als hij leeg is: geen
  zichtbaar apparaat dat er nog is, geen vak, geen deel en niets van het
  klimaat. Anders staat bovenaan Je huis › Kamers de vraag Weghalen of Houden.
  Na Houden hoort de kamer niet meer bij een gebied.
- **Een storing wist niets:** zonder gebieden, of als er ineens meerdere
  gekoppelde gebieden weg zijn en dat meer dan de helft is, verandert er niets.
- **Nieuw:** alleen een gebied dat SunArc nog niet kent (`haBekend`) en waar een
  apparaat of entiteit in zit die aanstaat. Een automatisering, scène of persoon
  telt niet. Een leeg gebied blijft onbekend tot er iets in komt. Nooit een
  tweede kamer met dezelfde naam. Wat weggehaald is, blijft bekend en komt dus
  nooit vanzelf terug.
- **De eerste keer bij een bestaand huis** komt een gebied er alleen bij als
  SunArc er apparaten in kent en geen daarvan al een plek heeft. Wie zijn kamers
  zelf anders noemde (Gang werd Entree), zou anders dubbele kamers krijgen. De
  rest staat bij *Ook in Home Assistant*. Ook die keer gaat een kamer naar
  buiten als zijn etage Buiten heet, of als hij overkapping of pergola heet.
  Daarna kiest de bewoner zelf de etage.
- **Een kamer die bij de verwarming hoort**, kan niet verborgen, weggehaald of
  naar buiten gezet worden: zijn regelgebied bestaat ook zonder de kamer en zou
  blijven verwarmen. De dienst bewaakt dat, ook bij het bewaren van een hele
  indeling. De vraag over een verdwenen gebied heeft dan alleen Houden.
- **Verbergen** (`kamersVerborgen`): de kamer staat niet in het huis, de tekening
  of "alles uit". Zijn lampen staan bij Apparaten › Licht en zijn daar los te
  bedienen. Een rookmelder in een verborgen kamer geeft gewoon alarm.
- **Elke actie gaat los naar de dienst** (`POST api/indeling` met `actie`) en
  werkt op de indeling van dat moment. Een hele indeling van een oude pagina kon
  een andere wijziging anders terugdraaien. Daarna laadt Je huis opnieuw, en een
  vak van een verborgen kamer wordt bij het bewaren genegeerd.
- **Eén bericht in de bel** voor nieuw en weg samen, onder de schakelaar *Nieuw
  in Home Assistant*. Een kamer heet nieuw tot hij een vak heeft of de bewoner
  er iets mee doet, hooguit een week.
- **Kamers beheren** is een eigen blad met twee kolommen, omdat de wand nooit
  schuift.

*Versie 4 (0.259.0, onder het dak):*

- **De keuze staat bij Dak:** Zolder, Vliering of Niets. In `layout.dak` staat
  de etage onder het dak, `vliering` of `dicht` (Niets). `geen` blijft een plat
  dak, want daarmee maakt `hoofddakPlat` het dak overal plat. De oude vraag
  *Onder het schuine dak? Nee* bewaarde `geen` en maakte een schuin dak dus
  plat; die vraag is weg. Wie dat koos, kiest opnieuw bij Dak.
- **De hoogte per etage volgt de keuze**, niet de naam Zolder. Dat geldt voor
  `heeftZolder`, `lagenOnderDak` en `etageHoogtes`. Zonder keuze blijft de regel
  van versie 1.
- **De vliering** (`layout.vliering`) heeft een hoogte in de nok en een luik. De
  hoogte van de bewoner geldt alleen als het dak niet gemeten is
  (`metVliering`), van 0,5 tot 3 m. Dat verandert alleen de tekening, niet de
  helling van de panelen.
- **Een apparaat op de vliering** houdt een kamer, want het huis kent geen
  apparaat op een plek die geen kamer is. Het krijgt de kamer met het luik,
  anders een hal op de bovenste etage. Het staat in de lijst van die kamer, maar
  niet in de tekening. Een kamer kiezen haalt het eraf.
- **Het huis van opzij** staat in de tekening bij Vliering en Niets. Bij een
  zolder, of als er een dakkapel is, blijft de plattegrond staan, want daarin
  schuif je de dakkapel. Zonder zolder kan een dakkapel alleen op een etage die
  toch deels onder het schuine dak ligt, en bij Niets helemaal niet.
- **Een zolder erbij** maakt een nieuwe etage boven de bovenste. Een huis met
  twee etages kon geen tweede verdieping toevoegen, omdat de standaardvolgorde
  hem al telde.
- **Eerst bewaren, dan kiezen:** een keuze in een blad stuurde de indeling die
  Je huis bij het openen las. Wat daarna getekend was, ging dan weg. Nu wacht
  Je huis op het bewaren en leest daarna de indeling van dat moment.

*Versie 5 (0.260.0, het erf uit het kadaster):*

- **Ricardo koos het kadaster nadat hij beide had vergeleken.** Daarmee vervalt
  de keuze van 20 november om het niet te gebruiken. Het bezwaar van toen, dat
  schuine grenzen niet op de ruitjes passen, is opgelost: alleen een recht
  perceel wordt het erf (`web/kadaster.ts`).
- **Wat er naar buiten gaat:** hetzelfde vak van het raster als bij
  OpenStreetMap, ongeveer 450 bij 400 meter met een rand. Nooit de plek. Het
  kadaster wordt alleen gevraagd vanuit Je huis, na de melding en de tik op
  Kijk. SunArc leest hooguit vijf pagina's, en volgt een volgende pagina alleen
  bij dezelfde dienst.
- **Wat bewaard wordt:** de rand van het perceel onder het huis, in meters
  (`daken.perceel`, hooguit 60 hoeken). Geen perceelnummer, geen grootte en geen
  andere percelen. Mislukt het, dan blijft wat er was.
- **Recht:** langs elke kant telt de plek waar de grens meestal ligt, zodat een
  knik of een afgesneden hoek niet uitmaakt. Perceel en rechthoek moeten voor
  90% samenvallen, en het erf is hooguit 80 bij 80 meter. Een gebouw mag er tot
  een meter uitsteken. Dan loopt het erf tot de muur, net als bij een muur die
  binnen 40 cm van de grens ligt. Anders geldt de schatting (`erfOm`). Getoetst
  bij het proefhuis: 9,1 × 27,6 m, met 3,6 m voor het huis, waar de schatting
  9,1 × 24,8 m gaf met 6 m ervoor.
- **Alleen bij een huis van de kaart.** Bij een zelf getekend huis is niet
  zeker dat het perceel er echt omheen ligt.
- **Een getekend erf verandert nooit vanzelf** (`layout.erf`), want het eiland op
  Thuis komt eruit. Wie Buiten al tekende, houdt de schatting tot hij kiest, en
  krijgt die vraag één keer. Laat zo wordt ook bewaard. Is Buiten leeg, dan
  geldt het kadaster, en wie dan tekent houdt dat erf.
- **Van grens wisselen** knipt het getekende erf af en vult wat erbij komt met
  de tuin (`pasErf`). Wat buiten de grens lag, komt niet terug. Dat staat bij de
  vraag en bij de keuze.
- **De naamsvermelding** (CC BY 4.0) staat bij de vraag, bij Buiten en bij Rond
  het huis, met erbij dat het een aanwijzing is en geen meting.

*Versie 6 (0.261.0, de overkapping):*

- **Een eigen soort buiten** (`overkapping` in `OUTSIDE_KINDS`), met hoe hij
  eruitziet in `buiten.kap`: overkapping, veranda of pergola, plat of schuin, 2
  tot 4 m hoog, en of hij los staat. Zonder keuze zegt de naam het
  (`kapVan`): een pergola is plat en de rest is schuin, 2,6 m hoog. Eerst was
  zo'n plek een terras. Wie zelf een soort koos, houdt die.
- **Het dak ligt boven zijn vak.** Een overkapping heeft zijn eigen vak op het
  erf, en geen losse vorm eroverheen. Zo werkt op maat trekken en slepen zoals
  bij elke ruimte. In 3D ligt er een terras onder, met een tafel als het vak
  groot genoeg is.
- **Eén berekening voor de plattegrond en 3D** (`kapKant`, `kapHoogte` en
  `kapPalen` in `huistekenen-vloer.js`). Raakt een kant het hoofdhuis, een
  uitbouw of de garage, dan staan daar geen palen en is het dak daar het hoogst.
  Schuin loopt het hooguit 90 cm af. Raakt het vak het huis niet, dan staat hij
  los, en het blad zegt hoe dat anders kan. De andere palen staan op de hoeken
  en hooguit vier meter uit elkaar.
- **De lampen** van die plek hangen eronder, elk in zijn kleur. Heeft een lamp
  een plek onder het dak, dan hangt hij daar. De rest hangt naast elkaar. Ze
  staan niet ook nog als tuinlamp op een paaltje.
- **Een dicht dak is half doorzichtig**, zodat je ziet wat eronder staat. Bij de
  inkorting van de tuin op Thuis houdt de overkapping zijn maat, en hij telt mee
  voor wat in beeld moet. Het poppenhuis kent geen overkapping en toont een
  terras.
- **Zonder Home Assistant:** een vak buiten kan een nieuwe overkapping worden.
  Het kamerblad laat voor een plek buiten nu de soort kiezen.

*Gevonden bij het nakijken van het proefhuis (0.261.0):*

- **In de add-on werd niet bewaard wat Kijk vond.** De dag ging via de Zweedse
  opmaak, omdat die `JJJJ-MM-DD` geeft. Node in de add-on kent alleen Engels, en
  maakt daar `11/29/2026` van (ook met en-CA). `leesKaartStand` wees dat af,
  en daarmee alles van die keer: de straten, `tekenVoorDeg` en het perceel. Een
  kaart kiezen kon daarna wel, uit het geheugen van die dag. Zo kreeg het
  proefhuis de verkeerde voorkant. De NAS heeft een andere Node, dus daar en in
  de tests bleef het verborgen.
- **De dag komt nu uit losse getallen** (`dagVan` in `core/opmaak.ts`), en een
  test bootst de add-on na. Een getekende kaart draait niet vanzelf. Zonder
  kaart kiezen, opnieuw kijken en dan de kaart kiezen zet de voorkant recht, en
  de tekening blijft. Ook dat is getest.
- **De rest is opgelost in 0.261.1.** Ricardo koos ervoor de add-on alle talen
  te geven: `icu-data-full` in `addon/Dockerfile`. Dat kost 12,7 MB aan
  download en zo'n 30 MB op de schijf. Het AppArmor-profiel mocht
  `/usr/share/icu` al lezen. De bouw controleert het Nederlands en stopt als
  dat mist.
- **Drie schermen werkten in de add-on niet goed** door `11/29/2026`: Vandaag
  bij De motor gaf een fout, Vandaag overslaan bij De zon verdelen herkende de
  dag niet, en Praten vond de vragen per dag niet. De dag komt daar nu uit
  losse delen (`dagIn`). De teller zet de dagen die al zo bewaard waren om.
  Een test laat in de dienst geen dag via `en-CA` of `sv-SE` meer toe.

*Versie 0.262.0 (een getekend huis draait mee, 29 november 2026):*

- **Het ging nog mis.** Na 0.261.0 stond het proefhuis nog steeds gedraaid.
  De stappen uit 0.261.0 waren alleen met een verzonnen huis getest. Er was al
  getekend, dus Kijk bewaarde de straat wel maar de voorkant niet. Bij de
  vraag over de straat kon de bewoner alleen Laat zo kiezen, en daarna kwam de
  vraag niet terug. De rest hing van die voorkant af: de garage bleef een
  uitbouw, de muur met de buren lag aan de voorkant (daardoor werd het
  vrijstaand), en het erf lag op zijn kant.
- **Draaien met alles wat getekend is** (`huisdraai.ts`): kwartslagen tussen de
  oude en de nieuwe assen, voor vakken, trappen, deuren en ramen, zonelijnen,
  plekken en dakkapellen. Een test vergelijkt elke draai met de kaart: elk punt
  blijft in het echt op zijn plek. Ligt een zonelijn daarna andersom, dan
  wisselen de twee zones om. Het dak en de tekening worden samen bewaard, of
  allebei niet.
- **De bewoner kiest wat de kamers doen** (keuze Ricardo): laten staan ten
  opzichte van de straat, op de nieuwe vorm, of meedraaien met de muren. Wie
  zonder kaart tekende en daarna de kaart koos, heeft kamers die al bij de
  straat passen; wie op de kaart tekende niet. Beide voorbeelden komen uit
  dezelfde berekening als het bewaren. Een voorbeeld kiezen verandert nog niets.
- **De vraag komt als de voorkant nooit bekend was** en de straat van het adres
  ergens anders ligt, ook na een eerder Laat zo. Laat zo legt de voorkant nu
  vast in `tekenVoorDeg`, zodat de vraag wegblijft. Bij Waar is de straat kan een
  getekend huis van de kaart ook draaien. Zonder kaart kan dat niet.
- **Buiten begint niet opnieuw.** De tekentafel doet dat als het huis op het erf
  meer dan 15% afwijkt, en met een garage die geen uitbouw meer is gebeurt dat
  al snel. Het huis op het erf wordt daarom precies het huis. Wat er pas door
  het draaien los komt te staan, krijgt een vak met een naam. Een garage die er
  al getekend was, draait gewoon mee.
- **Na een andere voorkant** (`naVoorkant`) worden de lage delen opnieuw
  bepaald. Een garage naast het huis stopt bij de achtergevel als er achter het
  huis een laag deel ligt dat even ver komt; dat deel krijgt dan de hele breedte
  (schets `#hoogte`). Koos de bewoner zelf een dak van een laag deel, dan blijven
  ze zoals ze zijn. Met dakhoogtes komen de soort en de muren tegen de buren
  van de 3D-kaart; anders stelt Je huis ze opnieuw voor.
- **Het schuurtje** (schets `#tuin`, `metSchuurtjes`): een gebouw van 4 tot 30 m²
  met het midden in een recht perceel komt erbij als een kaart gekozen wordt of
  het huis draait. De kaart toont anders alleen wat binnen 12 m staat. Het wordt
  recht getekend, met zijn eigen maat, binnen de erfgrens. Wat de bewoner weghaalde
  of al heeft, komt er niet bij. Was er al op de kaart getekend, dan komt het
  er alleen bij als het huis draait.
- **Voorbeelden alleen als het nodig is:** Thuis haalt dezelfde gegevens op bij
  elke keer laden. Een andere kant komt pas met `?draai=`.
- **Nagekeken met echte gegevens:** het proefhuis is op een kopie gedraaid met de
  echte dienst en pagina's, in Je huis en op Thuis. Het komt overeen met de schets.

*Versie 0.262.1 (het huis van opzij, 29 november 2026):* bij een scheef dak
staan de goten niet even hoog. Het plafond volgt de hoogste goot, en de lijn
stak aan de lage kant door het dak. Plafonds, vloeren en de vliering lopen nu
tot de muur of tot waar ze het dak raken (`onderDak` in `dakDoorsnede`). Een test
rekent dat na voor elf dakvormen, ook een lang achterdak en een lessenaar.

*Wat afviel:* de voorkant uit de straat in `voorgevelDeg` bewaren, omdat de
zonnerekening die dan als keuze van de bewoner ziet. En een doorzichtig dak met
de vliering erin: de bewoner koos een dicht dak.

## 363. De weg terug: één schakelaar, een terugplan en een dodemansknop in de integratie

*Onderwerp: veiligheid · Status: geldig*

29 november 2026. Voor echt regelen moet het huis veilig blijven als SunArc
uitvalt ([64]). Over 86 dagen lag SunArc 63 keer langer dan 10 minuten stil, 15
keer langer dan 15 minuten en één keer 13 uur. Een groot deel daarvan kwam door
een fout bij het verbinden; die is apart opgelost ([18]). Ricardo maakte acht
keuzes en keurde daarna het ontwerp goed, met de zes punten die bij het uitwerken
zijn toegevoegd. De hele uitwerking staat in
[docs/weg-terug.md](docs/weg-terug.md); bij verschil geldt dit besluit.

*Besluit:*

- **De dodemansknop zit in de integratie**, die in Home Assistant draait en dus
  niet met SunArc mee uitvalt. Ze haalt steeds een teken van leven bij SunArc op.
  Dat telt alleen als SunArc verbonden is, de standen heeft, minder dan twee
  minuten geleden een besluit nam en een volledig terugplan geeft. Alleen
  bereikbaar zijn is niet genoeg. SunArc schrijft hiervoor niets naar Home
  Assistant.
- **Eén schakelaar, *SunArc regelt*.** Alleen bij aan mag SunArc het klimaat
  regelen. Onbekend of niet beschikbaar is niet aan. Een oude regeling werkt
  alleen als hij niet aan staat, zodat ze nooit tegelijk sturen. In dit huis
  neemt de oude regeling het de eerste weken na de overstap vanzelf over. Zet een
  bewoner hem uit, dan blijft hij uit tot een bewoner hem aanzet.
- **Na 5 minuten zonder contact** geeft SunArc zelf geen nieuwe opdrachten meer
  voor klimaat en stekkers op zon. Met de hand blijft werken. **Na 15 minuten**
  zet de integratie de schakelaar uit en voert ze het terugplan uit. Werkt de
  integratie niet en SunArc wel, dan doet SunArc dat zelf. Na een start van Home
  Assistant beginnen de 15 minuten opnieuw.
- **Eerst het plan, dan pas schakelen.** SunArc rekent per apparaat uit wat er
  terug moet. De integratie bewaart dat plan op de schijf van Home Assistant. Een
  automatische opdracht voor klimaat gaat pas uit als zij het plan bevestigde.
  Met de hand wacht daar niet op.
- **De hoofdverwarming gaat nooit uit** ([7]) en staat op minstens 18°, per huis
  aan te passen. Stond hij hoger, dan blijft hij zo. **Had SunArc hem uitgezet,
  dan gaat hij weer aan.** Een airco als hoofdverwarming die uit stond, alleen met
  een verwarmingsdoel en als het buiten kouder is dan 16°. Koelde hij, dan gaat
  hij uit, en daarna gelden dezelfde regels. Bij vakantie verandert er niets, behalve als SunArc hem had uitgezet:
  dan gaat hij naar het vakantiedoel.
- **Elektrische verwarming** gaat alleen naar het nachtdoel van de kamer als het
  huis een andere hoofdverwarming heeft. Anders is het zelf de hoofdverwarming.
  Een kamer waarvan niet bekend is wat de hoofdverwarming is, mag SunArc niet
  regelen.
- **Uit:** een airco die helpt of op zon verwarmt, elke airco die koelt, en
  drogen en ventileren. **Een stekker op zon** gaat terug zoals hij was, maar een
  kachel, boiler, pomp of onbekend apparaat gaat nooit vanzelf aan. **Met de
  hand met een eindtijd** gaat pas op die eindtijd terug. Een wasmachine, droger
  of vaatwasser wordt nooit gestart of gestopt. Licht en schermen blijven zoals
  ze zijn. Laadpalen gaan pas mee als per merk is nagegaan wat veilig is. Easee
  loopt al vanzelf af.
- **De bewoner wint altijd** ([74]). Wijkt een stand af van wat SunArc het laatst
  zette, dan blijft hij zo, ook als dat tijdens de uitval veranderde.
- **De integratie kan bijna niets:** een klimaatapparaat uitzetten of laten
  verwarmen, een temperatuur kiezen binnen het bereik, en een schakelaar aan of
  uit. Alleen op entiteiten uit het plan. Al het andere weigert ze, ook als het
  in het plan staat. Lukt iets niet, dan probeert ze het een uur lang opnieuw,
  en bij een hoofdverwarming tot het lukt (zie de keuzes bij 0.264.0).
- **Weer verder** na 10 minuten met alleen goede tekens van leven, hooguit twee
  keer per dag. Daarna zet een bewoner hem aan.

*Tot de overstap schakelt het niets.* Besluit [310] houdt nieuwe functies tegen
tot januari, en echt regelen tot na de analyse. Dit is de enige uitzondering: het
moet een paar weken meedraaien voordat iemand erop vertrouwt ([64]). Daarom:

- De schakelaar staat vast op uit, en SunArc leest hem nog niet. De regeling, de
  besluiten en de logboeken van de wintertest veranderen niet. Stekkers op zon en
  met de hand werken zoals nu. Hun risico bij uitval blijft dus tot de overstap.
- De integratie bewaart wanneer ze zou ingrijpen en wat ze dan zou doen. SunArc
  haalt dat op en bewaart het apart, in `vangnet.ndjson`. Er zijn nog geen
  meldingen.
- Een vaste waarde in de code houdt uitvoeren dicht, en een test bewijst dat er
  geen enkele opdracht uitgaat. **Openzetten vraagt een nieuw besluit**, samen met
  echt regelen. De grens van [15] blijft gelden.
- De oude regeling wordt pas na de wintertest aangepast, met een kopie en na
  akkoord van Ricardo.

*Wat afviel:* een automatisering in Home Assistant (elk huis moet hem zelf
instellen, iemand kan hem per ongeluk veranderen, en SunArc moet er steeds voor
schrijven); een dodemansknop in SunArc of op dezelfde computer (valt mee uit);
alles laten staan (een airco blijft koelen, en een verwarming die uit stond blijft
uit); ingrijpen na 10 minuten (dan herstelt SunArc vaak zelf nog) of na 30
(dan draait een airco te lang door); de hoofdverwarming laten staan of altijd naar
de dagtemperatuur zetten; altijd vanzelf hervatten, of nooit.

*Kosten:* zonder de integratie kan een huis SunArc niet laten regelen. Valt Home
Assistant helemaal uit, dan kan niemand schakelen. Vallen SunArc en de integratie
tegelijk uit, dan neemt een oude regeling het over, maar zonder oude regeling
grijpt niemand in. Een eigen grens op een thermostaat of airco blijft daarom
verstandig. De integratie krijgt voor het eerst een taak bij veiligheid. Wie haar
aanpast, test alle situaties uit het ontwerp opnieuw.

*Aangevuld in 0.264.0 (30 november 2026): het terugplan en het teken van leven in
SunArc.* SunArc rekent het plan uit (`web/terugplan.ts`) en geeft het met het
teken van leven op `api/teken` (`web/teken.ts`). De integratie vraagt er nog niet
naar. De afspraak tussen die twee staat in hoofdstuk 4 van het ontwerp.

*Keuzes van Ricardo (30 november 2026):*

- **De buitentemperatuur tijdens de uitval telt, niet die van ervoor.** Een
  uitval kan dagen duren. Een airco die de hoofdverwarming is, een verwarmingsdoel
  heeft en door SunArc was uitgezet, staat daarom altijd in het plan, met de
  voorwaarde erbij. De integratie leest de temperatuur zelf in Home Assistant.
  Pas als het 10 minuten achter elkaar kouder is dan 16°, gaat hij aan. Een korte
  meetfout telt dus niet ([354](#354-de-buitentemperatuur-van-een-airco-met-het-weer-als-controle)).
- **Valt de meting tijdens de uitval weg** en was de laatste meting 16° of meer,
  dan gaat hij na een uur aan. Was de laatste meting al kouder, dan wacht hij
  niet op dat uur.
- **Heeft SunArc geen buitenmeter,** dan telt het weer uit Home Assistant. Is dat
  er ook niet, dan is de temperatuur onbekend.
- **Is de buitentemperatuur onbekend,** dan gaat hij aan op 18°. Een koud huis is
  erger dan even verwarmen.
- **Een verwarmingsdoel in elk gewoon dagdeel telt,** ook als het nu een ander
  dagdeel is. Een vakantiedoel telt alleen mee als vakantie aanstaat. Of van een
  kamer de hoofdverwarming bekend is, kijkt SunArc nog steeds bij elk doel na.
- **Kan het apparaat koelen en verwarmde het niet,** dan krijgt het precies 18°
  en niet minstens 18°. Het kan nog het doel van het koelen onthouden. Met
  minstens 18° ging het dan naar bijvoorbeeld 25° verwarmen.
- **Een eindtijd met de hand:** is verwarmen dan nodig, dan gaat de
  hoofdverwarming naar 18°. Anders gaat hij uit, en in de stand handmatig ook.

- **Wijkt de buitenmeter te ver af van het weer,** en is er geen weerentiteit in
  Home Assistant, dan gaat de airco aan op 18°.
- **Koelde een airco die de hoofdverwarming is,** dan gaat hij eerst uit. Daarna
  wacht hij ook op kou. Dat geldt alleen met een verwarmingsdoel, en alleen als
  de bewoner niets verandert.
- **Een airco op stand-by** is hetzelfde als een airco die uit staat.
- **Een huis met een oude regeling wacht niet op kou.** Na het ingrijpen beslist
  alleen die regeling over de airco. Het vangnet blijft daar ook niet eindeloos
  proberen: de grens is een uur, ook bij de hoofdverwarming.
- **Een hoofdverwarming die niet bereikbaar is, blijft het vangnet proberen.** Het
  stopt als het lukt, als SunArc weer verdergaat of als de bewoner iets
  verandert. Andere apparaten houden het uur.

Bij vakantie is het steeds het vakantiedoel in plaats van 18°.

*Bij het bouwen gekozen:*

- **Een oude regeling is er als de bewoner die instelde** met
  `migration.legacyExplanation`. Dat is hetzelfde kenmerk als in
  [312](#312-de-wintertest-is-van-dit-huis-een-nieuw-huis-leert-kijkt-mee-en-regelt-als-de-bewoner-dat-kiest).
  Andere automatiseringen ziet SunArc niet.
- **`blijf` in het plan** zegt dat het vangnet blijft proberen en wachten. SunArc
  zet dat alleen bij een opdracht om de hoofdverwarming aan te houden of aan te
  zetten, en nooit in een huis met een oude regeling.
- **Is het al koud of onbekend als een airco koelt,** dan gaat hij in één keer van
  koelen naar 18° verwarmen. Het resultaat is hetzelfde als eerst uit.
- **Is nog niet bekend waar het vangnet kan meten,** zoals vlak na een start van
  SunArc, dan is het plan niet volledig. Dat geldt alleen als een airco ervan
  afhangt. Eerst telde dat als "nergens te meten", en dan stond de airco zonder
  voorwaarde in een plan dat al telde.
- **Een gekozen weerentiteit** telt ook als alleen zijn stand nog ontbreekt, maar
  hij wel in de lijst met entiteiten staat. Zo wisselt de bron niet als Home
  Assistant opstart.
- **SunArc kiest waar het vangnet buiten meet:** de meter die hij zelf gebruikt.
  Gebruikt hij het weer, omdat de meter weg is of te ver afwijkt, dan is dat de
  weerentiteit van het huis. Dat is de gekozen weerentiteit, bij Buienradar die
  van Buienradar, en anders die van een andere weerdienst. Open-Meteo staat
  niet in Home Assistant. Is er geen weerentiteit, dan blijft het bij een meter
  die weg is die meter: hij kan terugkomen. Bij een meter die te ver afwijkt, is
  de temperatuur dan onbekend.
- **In het plan staat alleen waar er gemeten wordt, nooit de temperatuur zelf.**
  Anders kreeg het plan bij elke meting een ander nummer.
- **Wordt het pas na een eindtijd met de hand kouder,** dan gaat de airco eerst
  uit, en later alsnog naar 18°.
- **Kan een airco als hoofdverwarming niet verwarmen,** dan is het plan ook bij
  warm weer niet volledig. Het kan tijdens de uitval nog koud worden.
- **Verwarmen kan `heat`, `heat_cool` of `auto` heten.** Kan het apparaat ook
  koelen, dan alleen `heat`. Is er geen veilige stand, dan is het plan niet
  volledig. Is een apparaat even weg, dan gelden zijn laatst bekende standen.
- **Elektrisch is alleen wat de bewoner zo invulde.** Bij twijfel is het een
  hoofdverwarming, en elektrische verwarming gaat nooit omhoog.
- **Een stekker die SunArc op zon aanzette en de bewoner daarna aan hield,** gaat
  op de eindtijd uit. Zo stond hij vóór de zon.
- **Wat niet in het plan kan, staat er open in.** Een knop van de oude regeling
  en een stekker die niet vanzelf aan mag, houden het plan niet tegen. Een
  onbekende hoofdverwarming, stand of soort apparaat wel. Bij de overstap moet
  zo'n kamer buiten de regeling vallen. Nu telt het teken dan voor het hele huis
  niet.

*Ook opgelost:* de lijsten van met de hand en op zon werden pas bij het eerste
gebruik gelezen. Wie tijdens dat lezen iets vroeg, zag een lege lijst. Het plan
leek dan volledig, en een nieuwe eindtijd met de hand kon verloren gaan. Nu
wacht iedereen op dezelfde keer lezen, en is er tot dan geen plan.

*Grenzen:* het vangnet krijgt geen verbinding met Home Assistant mee, en de
regeling gebruikt het niet. Tests bewijzen dat. Met en zonder vangnet zijn elk
besluit, elk logboek en elk bericht aan Home Assistant gelijk, op
`vangnet.ndjson` na. Nog niet gebouwd: zelf stoppen na 5 minuten, wachten op de
bevestiging, en zelf terugzetten na 15 minuten. Die horen bij de overstap.

---

## 364. Zonder stroommeter telt alleen wat echt iets vraagt

*Onderwerp: kern en regeling · Status: geldig*

29 november 2026. Op Apparaten stond "De airco's 1,2 kW" terwijl beide airco's
5 W vroegen. Het was de badkamer: elektrisch, op zon en zonder meter, met
1.150 W ingevuld. Zijn thermostaat kent alleen uit en `heat_cool`, en meldt niet
of hij verwarmt. Hij stond op 18° en mat 19°, dus hij deed niets. Het hele huis
vroeg toen 432 W, maar de regeling zag in het donker 768 W om te verdelen.

[357] laat hem weg zolang zijn kamer om verwarmen vraagt. Is de kamer warm
genoeg, dan telde hij juist wel. In november stelde de schaduw 43 keer voor een
airco op zon te starten, en zonder die 1.150 W was er nooit genoeg. 26 keer
vroeg de kamer om verwarmen; dat voorkomt 357 sinds 28 november. De andere 17
keer niet, en die konden dus nog steeds gebeuren.

*Besluit, voor elk apparaat zonder stroommeter:*

- **Wat het apparaat zelf zegt, gaat voor.** Zegt `hvac_action` dat het
  niet verwarmt of koelt, dan telt het niet.
- **Zegt het niets en kan het alleen verwarmen**, dan telt het niet zodra het
  zijn ingestelde temperatuur meet. Voor een airco geldt dit niet: die regelt
  terug, maar stopt niet (besluit 359).
- **Het verbruik van het hele huis is de grens** (een idee van de bewoner):
  schattingen samen zijn nooit meer dan het huis vraagt naast wat gemeten is.
  Zo geven ze nooit meer ruimte dan er zon is, plus de tolerantie. Past een
  apparaat dat alleen verwarmt er niet voor de helft in, dan telt het niet.
  De helft en niet alles: een ingevuld vermogen is vaak te hoog, en dan zou
  iets dat echt verwarmt steeds aan en uit gaan. Een airco regelt terug, dus
  daar geldt alleen de grens.
- **Dat verbruik is de zon plus het net, min wat een thuisaccu laadt**
  (`houseDrawW`, uitgerekend in de adapter). Wat de accu levert, telt niet mee:
  dat is geen zon. Is de zon onder, dan is er geen zon, ook als de omvormer niets
  geeft of blijft hangen. Overdag zonder zonmeting, of zonder slimme meter, is
  het onbekend en geldt alleen wat het apparaat zelf laat zien.
- **Een meting blijft zoals ze is.**
- **"De airco's" op Apparaten** komt uit de meters van de airco's zelf, en niet
  meer uit de ruimte van het besluit. Zonder meter is het wat ingevuld is, als
  hij draait.

Het kan een apparaat zonder meter alleen minder laten meetellen, nooit meer.

*Anders dan besluit 47:* de opbrengst van de panelen was alleen een waarneming.
De kern leest die nog steeds niet, maar via `houseDrawW` begrenst hij nu wel
schattingen.

*Nagerekend* met de nieuwe functies en de besluiten van 15 tot en met
29 november (122.522, alleen gelezen): van de 43 starts op zon blijft er geen
over. Nergens werd de ruimte groter. De badkamer telde ongeveer 165 uur mee,
deels toen comfort hem aanhield, en met de nieuwe regel ongeveer 3 uur.
Verwarmde hij echt (stand 20°, gemeten 18,5°, huis 1.510 W), dan telt hij nog
voor 1.150 W. Dit zijn losse besluiten: de schaduw is niet opnieuw afgespeeld.

*Wat afviel:* de badkamer weer op 0 W zetten. Op zon mag hij boven zijn doel
verwarmen, en dan komt zijn verbruik echt vrij. Alleen naar het hele huis
kijken: staat de oven aan, dan zegt het totaal niets over de badkamer.

## Wat nog een besluit wacht

- **De ventilatie wordt deze winter geïnstalleerd, en dat verandert het huis.**
  Een centrale kast met afzuiging in wc, badkamer, zolder en woonkamer, één
  vochtsensor in de kast, geen kleppen per ruimte en geen warmteterugwinning.
  Afzuigen zonder terugwinning voert de hele winter verwarmde lucht af, dus het
  huis verliest daarna anders warmte dan ervoor. Voor het thermisch model (stap
  D) is de installatiedag een breukpunt. Op die dag: de datum hier vastleggen, en
  nagaan of de entiteiten in `recordOnly` (besluit 65) zo heten als in Home
  Assistant. Ze zijn al gekoppeld, maar bestonden op 1 oktober 2026 nog niet; de
  dienst legt ze vanzelf vast zodra ze er zijn. De stand of het debiet van de
  ventilator is daarbij belangrijker dan de temperaturen in de kast: daaruit
  volgt hoeveel lucht er naar buiten gaat. Later komen er misschien
  CO₂-sensoren bij, voor de luchtkwaliteit; die horen dan ook in `recordOnly`.

- **De badkamer verwarmt elektrisch; voor het budget was 0 W toch juist.**
  Deze waarschuwing kwam uit: op zon kreeg de badkamer wel 1.150 W als
  schatting, en die telde ook als hij niet verwarmde. Sinds [364] telt die alleen
  nog als hij echt iets kan vragen. Wat hieronder staat, is van daarvoor.

  Volgens de bewoner (2 oktober 2026): het hele huis heeft radiatoren op de cv,
  met water van 60 °C, geregeld door de Nest beneden. De badkamer niet: daar
  schakelt `climate.thermostaat_badkamer` elektrische vloerverwarming (450 W)
  en een infraroodpaneel in het plafond (700 W) tegelijk, samen 1.150 W.

  De configuratie geeft de badkamer `estimatedW: 0`, en dat blijft zo. Twee
  redenen. Comfort vraagt geen budget (`budgetW: 0`), maar `reclaimableW` telt
  het verbruik van elk draaiend apparaat als terug te winnen: met 1.150 W zou de
  regeling denken dat die ruimte vrij is voor een airco, terwijl de badkamer
  voor comfort nooit uitgaat. En de thermostaat meldt niet of hij werkelijk
  stookt (geen `hvac_action`): op "verwarmen" bij een warme badkamer trekt hij
  niets, maar zou er wel 1.150 W gerekend worden. Voor het budget hoort het
  verbruik van de badkamer bij de basislast, en daar staat het nu ook.

  Waar de 1.150 W wel voor nodig is: de beveiliging tegen overbelasting (78)
  en het thermisch model (D). Sinds besluit 178 is dat `power.ratedW`, los van
  `estimatedW`, en telt `reclaimableW` alleen wat de regeling terugschakelt.
  Voor het thermisch model blijft het hieronder gelden. Wanneer de badkamer echt stookt, leert het model uit de
  sprongen van ongeveer 1,15 kW in de P1-meter. Verder voor het model: een
  infraroodpaneel verwarmt vooral mensen en oppervlakken, niet de lucht, dus
  de thermostaat ziet die warmte later en minder dan de bewoner hem voelt. En
  radiatoren op 60 °C zijn hogetemperatuurverwarming: snel, maar een
  warmtepomp zou er later minder zuinig mee zijn.
- **Buitentemperatuur wordt vastgelegd, maar nog niet gebruikt.** Sinds
  10 september 2026 gaat `sensor.temperatuur` mee in `Explanation` en dus het
  logboek in (besluit 30). Een test bewaakt dat niets in `core/` hem leest;
  zodra een strategie dat wel wil, hoort daar een besluit bij.
- **`bufferBandC`** staat op 1,0 zonder onderbouwing. Zie besluit 14.
- **Heat-assist** mist de startvertraging niet meer, maar is nooit in de praktijk
  afgegaan: de Nest rapporteerde in het augustusvenster nooit `heating`.
- **`Automatisch koelen` is nog niet vertaald.** Onder die stand valt
  `pv_koelen_heeft_regie` ook weg — die eist `Pv koelen` — en draait het oude
  systeem `script.koelen_apply_per_ruimte`: koelen op setpoint met hysterese,
  zonder naar het PV-budget te kijken. Dat is géén overname door de bewoner maar
  een tweede automaat, dus `handmatig` is er het verkeerde antwoord voor en het
  is bewust niet toegevoegd. In de schaduwlogboeken van 5 tot 7 september komt
  de stand niet voor, dus er is nog niets om aan te meten. Zodra hij wel valt:
  verwacht divergentie in de richting "ik zou stoppen", en dan is de vraag of de
  arbiter die regeling moet nabootsen of vervangen.
- **`handmatig` is grofkorrelig.** Zie besluit 8b: de stand geldt bij ons voor de
  hele woning, in het oude systeem alleen voor de koelregeling.
  Besluit 74 maakt ingrijpen per apparaat mogelijk; de stand voor het hele huis
  blijft daarnaast bestaan.
- **De dagdoelen van de datasetmeter zijn op dit huis geijkt** — dertig
  winterdagen, en de seizoenen van Nederland. Zie besluit 27.
- **De start-vlaggen worden alleen aan het einde opgeruimd.**
  `script.klimaat_controller_apply` zet `input_boolean.zolder_started_now` en
  `..._woonkamer_started_now` aan tijdens de run en pas als laatste stap weer
  uit. Het script staat op `mode: queued`, dus een normale run maakt dat altijd
  af — het gat is kleiner dan het lijkt. Maar breekt een run af (een
  `climate.`-aanroep die faalt zonder `continue_on_error`, of een herstart van
  HA op het verkeerde moment), dan blijft de vlag `on` en blokkeert hij bij de
  vólgende run de woonkamer, stilzwijgend. Een `turn_off` van beide aan het
  *begin* van het script sluit dat af. Dit raakt alleen het oude systeem; de
  arbiter heeft de vlag niet nodig (besluit 3).
