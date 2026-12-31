"""Vaste waarden van de integratie SunArc (besluit 184)."""

DOMAIN = "sunarc"
#: De versie uit manifest.json; een test houdt ze gelijk. SunArc kiest er de naam van de intentie mee.
VERSIE = "2.3.0"

#: Het adres van SunArc, zoals ``http://abcd1234-hems-climate:8099``.
CONF_ADRES = "adres"
#: De sleutel voor de vragen (Instellingen › Bewoners en inloggen › Sleutel voor de assistent).
CONF_SLEUTEL = "sleutel"

#: Zo vaak kijkt de integratie of de kamers veranderden, voor de zinnen.
KAMERS_ELKE_MINUTEN = 30

#: Lukte het de eerste keer niet (SunArc start misschien nog), dan eerder opnieuw.
KAMERS_OPNIEUW_SECONDEN = 60

#: Wat Assist zegt als SunArc niet antwoordt.
GEEN_ANTWOORD = {"nl": "SunArc geeft nu geen antwoord.", "en": "SunArc is not answering right now."}

#: Wat het vangnet in Home Assistant en op de telefoons meldt (besluit 451).
MELDING = {
    "nl": {
        "ingrijpen": "SunArc antwoordt al 15 minuten niet. Home Assistant zette terug wat SunArc regelde: {kamers}.",
        "verder": "SunArc werkt weer en regelt weer: {kamers}.",
        "wacht": "SunArc werkt weer, maar viel vandaag vaker uit. Zet hem zelf weer aan als het goed blijft gaan. Tot dan regelt SunArc hier niets: {kamers}.",
        "uit": "SunArc regelt niets meer, omdat je hem uitzette. Dit ging over: {kamers}.",
    },
    "en": {
        "ingrijpen": "SunArc has not answered for 15 minutes. Home Assistant put back what SunArc was controlling: {kamers}.",
        "verder": "SunArc is working and in control again: {kamers}.",
        "wacht": "SunArc is working again, but it failed more than once today. Turn it back on yourself if it stays well. Until then SunArc controls nothing here: {kamers}.",
        "uit": "SunArc no longer controls anything, because you turned it off. This was about: {kamers}.",
    },
}
MELDING_MISLUKT = {"nl": "Niet gelukt, dus kijk dit zelf na: {apparaten}.", "en": "This did not work, so check it yourself: {apparaten}."}
