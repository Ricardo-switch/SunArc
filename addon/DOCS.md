# SunArc

Klimaat en zon in één app. SunArc tekent je huis uit wat Home Assistant
al weet, regelt je verwarming en airco's per kamer als jij dat aanzet, en zegt
bij elk besluit waarom. Lampen, scènes en schermen bedien je vanuit de app.

**Wat het doet:** eerst kijkt SunArc mee en leert het je huis kennen, minstens
twee weken. Het zegt dan wat het zou doen. Kent het een kamer en is het vangnet
getest, dan zet jij die kamer aan bij **Klimaat › Automatisch regelen**. SunArc
regelt dan de verwarming en airco daar zelf. Alles staat uit tot jij het
aanzet, en stoppen kan altijd. Ook zonder dat kun je een airco of thermostaat
**met de hand** zetten, met een eindtijd, en start SunArc witgoed dat op zon
wacht.

**Het vangnet** zit in de integratie SunArc Link. Valt SunArc 15 minuten uit,
dan zet Home Assistant de kamers terug die SunArc regelde, en krijg je een
melding.

**Wat nog niet kan:** de auto vanzelf op zon laden, een boiler of jacuzzi
schakelen op zon, en een thuisaccu sturen. SunArc laat ze zien en zegt wat het
zou doen of wat een goed moment is.

## Wat je nodig hebt

- Home Assistant OS of Supervised, op een Raspberry Pi 4 of 5 of een pc
  (64 bit).
- Je apparaten al in Home Assistant: thermostaat, airco's, en het liefst een
  slimme meter (P1) en je omvormer. Hoe meer Home Assistant weet, hoe meer
  SunArc laat zien. Zonder meter of panelen werkt de app ook, met minder
  cijfers.
- Je gegevens blijven in je eigen huis. Er gaan maar twee dingen naar buiten:
  - het weerbericht van Open-Meteo, met je plek afgerond op zo'n tien
    kilometer;
  - alleen als je erom vraagt bij Je huis: de gebouwen en percelen in je buurt
    (OpenStreetMap, PDOK en 3D BAG). Die krijgen een vak van een halve tot twee
    kilometer, nooit je adres.

  Kies je zelf bij de assistent een taalmodel in de cloud, zoals Gemini, dan
  krijgt dat je vraag, het gesprek en hoe het huis ervoor staat. Een
  spraakdienst in de cloud krijgt je stem. Zonder die keuze blijft dat in huis.
  Eén keer, bij de eerste start, haalt SunArc twee bestanden voor het wekwoord
  op bij openWakeWord op GitHub; daarbij gaat niets over jou mee.
  Een melding via **Meld een probleem** plaats je zelf op GitHub. Naar updates
  zoekt Home Assistant zelf, zoals bij elke add-on.

## Beginnen

1. **Installeren** en **Starten**, en zet **In zijbalk tonen** aan.
2. Open **SunArc** in de zijbalk. Je huis staat er al: de etages, kamers
   en apparaten uit Home Assistant.
3. Wil je eerst rondkijken? Kies **Eerst rondkijken in een voorbeeldhuis**.
   Dat is een verzonnen huis met alles erin, met een dag om door te spelen
   (schuif de tijd, zomer of winter, of speel de dag af). Elke knop werkt
   daar, maar alleen in het voorbeeld: je eigen huis merkt er niets van.
4. Kies **Richt je huis in**. In zeven stappen kijk je na wat SunArc vond:
   je huis, meter en zekering, panelen, prijzen, verwarming, wie woont hier,
   en klaar. Reken op zo'n vijf minuten. De app werkt al, ook als je iets
   overslaat. Wat er nog mist, staat bovenaan bij **Instellingen › Wat je
   huis kan**.

## Wat je ziet

- **Thuis:** je huis als tekening, met wat er nu gebeurt. **Zo werkt het
  huis** start een korte rondleiding.
- **Vandaag:** de zon, het weer en wat er draait, van uur tot uur.
- **Te doen:** je lijsten, en wat er gepland staat of met de hand loopt.
- **Apparaten:** elk apparaat met zijn stand, per soort: klimaat, licht,
  zonwering, witgoed, de auto en meer. Een tik opent zijn blad: warmer of
  koeler, hoe lang, en bij witgoed hoe laat het klaar moet zijn. Met **+
  Toevoegen** zet je er een apparaat bij.
- **Energie:** wat je gebruikte, wat je panelen opleverden en wat het kostte,
  per dag, week, maand of jaar. Van daaruit ga je naar **Sluipverbruik**,
  **Aansluiting** (hoe dicht je bij je hoofdzekering kwam, per fase) en
  **Auto** (hoe vol hij is en of hij laadt).
- **Assistent:** vraag het huis wat er gebeurt, en waarom.
- **De bel:** meldingen, zoals een bijna lege batterij of een apparaat dat
  niet antwoordt. Ze gaan vanzelf weg als het weer goed is.
- **Meld een probleem:** schrijf wat er misging. Je ziet vooraf wat er
  meegaat, en je plaatst de melding zelf op GitHub.

### Plaatjes bij de scènes

SunArc tekent bij elke scène zelf een plaatje, uit de kleuren van de scène:
een scène die alleen wit zet als een gloed, een scène met kleur als een
landschap. Dezelfde scène krijgt altijd hetzelfde plaatje, ook een eigen
scène. Plaatjes uit de Hue-app gebruikt SunArc niet meer; staat er nog een
map `scene-plaatjes` in `/share/hems/`, dan mag die weg.

## Instellingen

Alles van je huis staat bij **Instellingen**, met een zoekveld bovenaan. Wat
nog mist, staat bovenaan; **Wat je huis kan** toont alles wat werkt, leert of
nog ontbreekt.

- **Je huis:** de vorm, het dak, de etages en kamers, het erf en waar elk
  apparaat staat. De vorm haal je **Van de kaart**, je tekent hem **Zelf**, of
  je neemt het **Standaardhuis** dat bij je soort woning past. Bij **Etages en
  kamers** trek je een vak voor een kamer en schuif je een muur door hem te
  pakken. Heb je een plattegrond, leg er dan een foto van onder en trek de
  kamers over; die foto blijft op je eigen SunArc.
- **Klimaat:** of SunArc een kamer automatisch regelt, de dagdelen, en dan per
  kamer hoe warm, met bij voorverwarmen alleen de cv of de airco erbij. Ook
  welke kamer voorgaat, hoe er gemeten wordt, je verwarming en of de airco's
  helpen bij de cv. Stelde iemand een apparaat zelf bij, dan staat bij die kamer
  de knop **Weer automatisch**.
- **Energie:** je panelen, wie de zon krijgt, je zekering en aansluiting, je
  meters en je contract.
- **App en bewoners:** wie hier woont en inlogt, de assistent, de extra's
  (ook **Te doen**: welke lijsten en agenda's), **Je gegevens** en de
  **Versie**. Het adres en de sleutel voor de koppeling met Home Assistant
  staan bij **Home Assistant**.

### Je gegevens en versie

- **Zoek naar updates:** SunArc kijkt elke drie uur of er een nieuwe versie
  is; met de knop meteen. Staat er een klaar, dan werkt een beheerder hem bij
  met **Bijwerken**, in de app of bij Instellingen › Updates van Home
  Assistant.
- **Back-up downloaden:** je instellingen en wat het huis leerde, in één klein
  bestand, zonder het logboek. Met **Terugzetten** zet je hem terug; wat er nu
  staat, gaat dan eerst zelf in een back-up.
- **Opnieuw beginnen:** een leeg huis. Er komt eerst een back-up. Het
  logboek blijft, tenzij je kiest voor **Begin opnieuw zonder logboek**; dat
  komt niet terug.

## Op je telefoon en aan de wand

Open SunArc in de app van Home Assistant, via de zijbalk. Je logt in met
je eigen account; elke bewoner heeft zo zijn eigen comfort, kaarten en
agenda's. Een tablet aan de wand richt je in op dat scherm zelf, bij **Profiel**,
bovenaan **Instellingen**.

De app is er in het Nederlands en het Engels. **Automatisch** volgt de taal
van je telefoon of browser.

## "Hé huis"

SunArc zet bij de eerste start het wekwoord **Hé huis** klaar. Om met je
stem te praten heb je in Home Assistant de add-ons Whisper, Piper en
openWakeWord nodig, en een spraakassistent. In de app helpt **Instellingen ›
App en bewoners › Assistent › Stem en luisteren** je daarbij, en bij
Klaarzetten › De assistent in huis staat één knop, **Stem klaarzetten**: die
opent in Home Assistant de add-on die aan de beurt is. Installeren doe je zelf;
SunArc kijkt een uur mee, bevestigt wat Home Assistant van de add-ons vindt en
maakt aan het eind de spraakassistent. Heb je al een eigen spraakassistent die
in huis verstaat, dan kiest SunArc die.

## Assist van Home Assistant

Wil je ook via Assist vragen stellen ("waarom draait de zolder?"), dan
koppel je SunArc aan Home Assistant. Dat is de eerste stap van Inrichten, met
één knop: SunArc zet de integratie SunArc Link neer, Home Assistant start één keer
opnieuw (zo'n minuut) en SunArc voegt hem toe. Sla je het over, dan kan het
later bij **Instellingen › App en bewoners › Home Assistant**. Komt er een
nieuwe versie van de integratie met een update van de add-on, dan zegt de bel
het, met dezelfde knop.

Iets op je lijst zetten ("zet melk op de boodschappenlijst") doet de
assistent van SunArc in de app. Via Assist gaat dat het best met de eigen
lijsten van Home Assistant: zet in je spraakassistent **Opdrachten bij
voorkeur lokaal afhandelen** aan.

## SunArc op je telefoon

SunArc kan met een eigen icoon op je telefoon staan, zonder Home Assistant
eromheen. Zet het klaar bij **Instellingen › App en bewoners › SunArc op je
telefoon**. Je hebt daar een veilig adres (https) voor nodig: via **Nabu Casa**,
via **Tailscale** of een eigen adres. SunArc ziet wat er al klaarstaat en zegt
wat er nog mist. Het adres is dat van Home Assistant met `/sunarc` erachter, en
je logt in met je gewone account van Home Assistant.

Laat de app van Home Assistant op je telefoon staan: daaraan ziet het huis of
je thuis bent, en daarmee komen de meldingen.

## Instellingen van de add-on

- **Lampen, scènes en schermen bedienen**: aan is bedienen vanuit de app, uit
  is alleen kijken.
- **Adres van Home Assistant op je telefoon**: alleen als je SunArc
  via de eigen poort van de add-on opent (de oudere manier). Voor SunArc op je
  telefoon hierboven is dit niet nodig. Laat het anders leeg.
- De drie technische getallen staan onder "ongebruikte opties". Leeg laten is
  goed.

## Als iets niet werkt

- **De app blijft leeg of zegt dat hij wacht op Home Assistant:** kijk bij
  het tabblad **Logboek** van de add-on. Daar staat in gewone woorden wat er
  mist, in de taal van Home Assistant (Nederlands, anders Engels).
  Herstarten van de add-on helpt vaak na een update van Home Assistant.
- **Een apparaat ontbreekt of staat in de verkeerde kamer:** zet het in Home
  Assistant in de goede ruimte, of in de app bij **Instellingen › Je huis ›
  Waar elk apparaat staat**. Ontbreekt het helemaal, voeg het dan toe bij
  **Apparaten**, met de knop **+**.
- **Een vraag of een fout:** meld hem op
  [GitHub](https://github.com/Ricardo-switch/SunArc/issues), het
  liefst met wat er in het logboek staat.

## Bijwerken, en weer terug

Een nieuwe versie zie je in de app en bij de add-ons van Home Assistant. In
de app staat daarna wat er nieuw is. Werk je bij in Home Assistant, zet dan
**Bewaar een back-up van de laatste versie** aan: die staat standaard uit.
Bevalt de nieuwe versie niet, dan zet je die back-up terug bij Instellingen ›
Systeem › Back-ups, en heb je de vorige versie weer. Je instellingen en wat het
huis leerde staan in `/share/hems` en blijven dan zoals ze zijn. Ze zitten niet
in die back-up; een kopie maak je met **Back-up downloaden** bij Je gegevens.

## Rechten, en waarom

Home Assistant toont bij een add-on welke rechten hij vraagt. SunArc vraagt
er zo weinig mogelijk (beveiligingscijfer 8, het hoogste):

- **Ingress:** de app zit achter de inlog van Home Assistant, en neemt alleen
  aan wat via Home Assistant binnenkomt; een andere add-on komt er niet in. De
  eigen poort voor Tailscale staat dicht tot je hem zelf opent.
- **Toegang tot Home Assistant:** om je huis te lezen. Home Assistant kent
  geen variant die alleen leest. SunArc schrijft alleen via smalle deuren:
  lampen, scènes, schermen, meldingen, je lijsten, de startknop van witgoed
  dat op zon wacht, en met de hand het klimaat, een stekker en het laden
  (als je dat bij het apparaat toeliet), altijd met een eindtijd. De volledige
  lijst staat in `SECURITY.md`. Je verwarming en airco's regelt SunArc alleen
  in de kamers waar jij dat aanzette.
- **De Supervisor (alleen lezen):** voor Klaarzetten, om te zien hoe Whisper
  staat en of Tailscale draait. Installeren of iets veranderen mag deze rol
  niet; dat doe je zelf in Home Assistant.
- **De configuratie van Home Assistant (schrijven):** alleen voor de
  integratie SunArc Link, na jouw tik, in `custom_components/sunarc`.
- **`share` (schrijven):** het beslislogboek in `/share/hems`, en het
  wekwoord in `/share/openwakeword`.
- **Een eigen AppArmor-profiel:** de dienst mag alleen in deze mappen
  schrijven, en wat erbuiten valt, houdt het tegen.

De add-on staat als **experimenteel**: zelf regelen is nieuw, en SunArc draait
nog in weinig huizen.

## In English

SunArc shows your home, climate and solar in one app, built from what Home
Assistant already knows, and explains every decision. First it watches for at
least two weeks and says what it would do. Once it knows a room and the safety
net is tested, you turn that room on at **Climate › Automatic control**, and
SunArc controls its heating and air conditioning. Everything is off until you
turn it on, and you can stop at any time. If SunArc fails for 15 minutes, Home
Assistant puts those rooms back and notifies you (this needs the SunArc Link
integration). Not there yet: charging the car on solar by itself, switching a
water heater or hot tub on solar, and steering a home battery.

1. **Install**, **Start**, and turn on **Show in sidebar**.
2. Open **SunArc** from the sidebar. Want to look around first? Choose
   **Look around an example home**: every button works there, only in the
   example.
3. Choose **Set up your home**: seven steps, about five minutes.

**Updating:** turn on the back-up option in Home Assistant, it is off by
default. Restore that back-up to return to the previous version. Your settings
are in `/share/hems` and stay as they are; they are not in that back-up.

The app speaks Dutch and English; **Automatic** follows your phone or
browser. The add-on log is in the language of Home Assistant.

**Pictures for scenes.** SunArc draws a picture for every scene from the
scene's colours: a scene that only sets white as a glow, a scene with colour
as a landscape. Pictures from the Hue app are no longer used; an old
`scene-plaatjes` folder in `/share/hems/` can be removed. Questions or bugs:
[GitHub](https://github.com/Ricardo-switch/SunArc/issues).

Meer: [github.com/Ricardo-switch/SunArc](https://github.com/Ricardo-switch/SunArc).
