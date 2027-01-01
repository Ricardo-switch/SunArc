# De ochtend van de uitgave

Eén keer aflopen, van boven naar beneden, op de dag dat de bevroren beta naar `main` gaat (besluit 398). Niet rond
06:00, 07:00, 08:00 of 22:00: dan draait de regeling haar vaste momenten.

## Vooraf (de avond ervoor)

- [ ] Beta is bevroren: sinds 31-12 alleen reparaties, CI op de laatste commit groen.
- [ ] Beelden en film van de nieuwe versie, zonder feestdag (`model.feest = null`): `node design/app2/github-beelden.cjs <poort> nl`
      en `en`, in `docs/beelden/`. Na 26-12, zodat er geen kerst in beeld is.
- [ ] Het wijzigingslog leest als één verhaal per onderdeel, niet als een lijst van versies.
- [ ] Het bord (project SunArc) is klaar om leeg te gaan: wat bij Gepland en Ideeën staat, heeft een keuze (na de
      uitgave, een mijlpaal, of dicht met een antwoord); open issues staan op het bord.
- [ ] Geen privégegevens in de repository: zoek op adressen, namen, sleutels en tokens (`git grep -nI` op de bekende woorden).

## De uitgave

- [ ] Pull request van `beta` naar `main`, alle vijf controles groen; samenvoegen door Ricardo.
- [ ] `OP_MAIN` in `backend/src/version.ts` bijgewerkt, de tag `v0.x.y` gezet op de samengevoegde commit.
- [ ] Een gewone uitgave op GitHub (geen voorproef) met het wijzigingslog in twee talen. Bovenaan: zet bij het bijwerken
      **Bewaar een back-up van de laatste versie** aan, want die staat in Home Assistant standaard uit.
- [ ] Het add-on-image op ghcr voor amd64 én aarch64, anoniem op te halen:
      `docker manifest inspect ghcr.io/ricardo-switch/hems-climate:<versie>` toont beide (één naam, besluit 242).
- [ ] De koppeling (integratie) 2.3.0, titel "SunArc Link 2.3.0": HACS ziet hem.

## Daarna

- [ ] De add-on in een schone Home Assistant toevoegen en starten (de NUC of een proefhuis): de app opent, Inrichten begint.
- [ ] Kwetsbaarheden op `main`: 0 kritiek en 0 hoog (Security › Dependabot).
- [ ] Melden staat weer aan (`MELDEN_PAUZE = false` in `version.ts`), meldcodes in `nieuw.json`; #168 en #170 dicht met hun meldcode.
- [ ] Het bord leeg: alles bij Op beta naar Uitgebracht, Bezig leeg; wat na de uitgave komt, staat bij Gepland met een
      mijlpaal. Issues gesloten of beantwoord, de mijlpaal dicht.
- [ ] Discussions: het welkomstbericht bijgewerkt, de aankondiging geplaatst.
- [ ] README: alle links werken, de beelden zijn de nieuwe.
