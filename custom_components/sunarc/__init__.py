"""SunArc in Home Assistant (besluit 184): Assist vraagt SunArc, zonder YAML.

De add-on meldt zich aan ("Nieuw apparaat gevonden: SunArc"); met één
klik staat de integratie erin. Dan:

- registreert hij de vraag voor Assist in code (``SunArcVraag``), in
  plaats van een ``intent_script`` en ``rest_command`` in de configuratie;
- schrijft hij één eigen bestand met de zinnen in ``custom_sentences/<taal>/``,
  zoals SunArc het maakt (met de kamers van dit huis), en werkt het bij
  als het verandert. Bij verwijderen haalt hij het weer weg.

Daarnaast draait het vangnet mee (besluit 363 en 451, ``vangnet.py``): het
bewaart wat er terug moet als SunArc uitvalt, en zet dat terug in de kamers die
de bewoner SunArc laat regelen. In elke andere kamer kijkt het alleen mee. Het
start ook als SunArc niet bereikbaar is, want dan is het juist nodig.
"""

from __future__ import annotations

import logging
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import intent
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.event import async_call_later, async_track_time_interval

from . import losse_app, vangnet
from .api import SunArcApi, SunArcFout
from .bewaker import Bewaker, bestand as vangnet_bestand, start_vangnet
from .const import CONF_ADRES, CONF_SLEUTEL, DOMAIN, GEEN_ANTWOORD, KAMERS_ELKE_MINUTEN, KAMERS_OPNIEUW_SECONDEN
from .zinnen import BESTAND, INTENTIE, INTENTIE_OUD, KOP, talen

_LOGGER = logging.getLogger(__name__)

PLATFORMS = [Platform.BINARY_SENSOR, Platform.SWITCH]


def _zinnenpad(hass: HomeAssistant, taal: str) -> Path:
    return Path(hass.config.path("custom_sentences", taal, BESTAND))


def _van_sunarc(pad: Path) -> bool:
    """Is dit bestand van SunArc? Alleen als het met onze kopregel begint (tip van de HACS-beoordeling, 4 november 2026)."""
    try:
        with pad.open(encoding="utf-8") as f:
            return f.readline() == KOP.splitlines(keepends=True)[0]
    except OSError:
        return False


def _schrijf(pad: Path, inhoud: str) -> bool:
    """Schrijf het bestand als het anders is; True als er iets veranderde."""
    if pad.exists() and pad.read_text(encoding="utf-8") == inhoud:
        return False
    pad.parent.mkdir(parents=True, exist_ok=True)
    pad.write_text(inhoud, encoding="utf-8")
    return True


async def _zinnen_bij(hass: HomeAssistant, api: SunArcApi) -> SunArcFout | OSError | None:
    """De zinnen zoals SunArc ze nu maakt; Assist leest ze opnieuw als er iets veranderde. Geeft de fout als het niet lukte."""
    try:
        info = await api.info()
        veranderd = False
        for taal, inhoud in talen(info).items():
            veranderd |= await hass.async_add_executor_job(_schrijf, _zinnenpad(hass, taal), inhoud)
    except (SunArcFout, OSError) as fout:
        _LOGGER.debug("De zinnen bijwerken lukte niet: %s", fout)
        return fout
    if veranderd:
        await _herlaad(hass)
    return None


async def _herlaad(hass: HomeAssistant) -> None:
    """Assist leest de zinnen opnieuw. Lukt dat niet, dan bij de volgende start; het opzetten gaat door."""
    try:
        await hass.services.async_call("conversation", "reload", {}, blocking=True)
    except Exception as fout:  # noqa: BLE001
        _LOGGER.warning("Assist kon de zinnen niet opnieuw lezen: %s", fout)


class VraagHandler(intent.IntentHandler):
    """Een vraag van Assist aan SunArc; het antwoord om uit te spreken."""

    def __init__(self, intent_type: str = INTENTIE) -> None:
        # Ook onder de oude naam: een add-on van voor 2.0.1 maakt de zinnen nog zo.
        self.intent_type = intent_type

    description = "Vraagt SunArc wat het huis doet, waarom, wat straks komt, of wat het zou doen."
    slot_schema = {
        vol.Required("vraag"): cv.string,
        vol.Optional("kamer"): cv.string,
        vol.Optional("wens"): cv.string,
        vol.Optional("temperatuur"): vol.Coerce(int),
    }

    async def async_handle(self, intent_obj: intent.Intent) -> intent.IntentResponse:
        slots = self.async_validate_slots(intent_obj.slots)
        waarde = lambda naam: slots.get(naam, {}).get("value")  # noqa: E731
        taal = "en" if (intent_obj.language or "nl").startswith("en") else "nl"
        api: SunArcApi | None = intent_obj.hass.data.get(DOMAIN)
        zin = GEEN_ANTWOORD[taal]
        if api is not None:
            try:
                zin = await api.vraag(str(waarde("vraag")), taal, waarde("kamer") or None, waarde("wens") or None, waarde("temperatuur"))
            except SunArcFout as fout:
                _LOGGER.warning("SunArc antwoordde niet: %s", fout)
        antwoord = intent_obj.create_response()
        antwoord.async_set_speech(zin or GEEN_ANTWOORD[taal])
        return antwoord


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    api = SunArcApi(async_get_clientsession(hass), entry.data[CONF_ADRES], entry.data[CONF_SLEUTEL])
    hass.data[DOMAIN] = api
    for naam in (INTENTIE, INTENTIE_OUD):
        intent.async_register(hass, VraagHandler(naam))
    entry.runtime_data = Bewaker(hass, api)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    # Wacht niet op SunArc: het vangnet moet ook starten als hij uit staat.
    start_vangnet(hass, entry, entry.runtime_data)
    try:
        await losse_app.zet_op(hass)
    except Exception as fout:  # noqa: BLE001 - de losse app is extra: Assist en het vangnet gaan door.
        _LOGGER.warning("SunArc als losse app opzetten lukte niet: %s", fout)

    async def elke_keer(_: datetime) -> None:
        await _zinnen_bij(hass, api)

    entry.async_on_unload(async_track_time_interval(hass, elke_keer, timedelta(minutes=KAMERS_ELKE_MINUTEN)))

    # De eerste keer tot het lukt, elke minuut.
    straks: list[CALLBACK_TYPE] = []

    async def eerste_keer(opnieuw: datetime | None = None) -> None:
        straks.clear()
        fout = await _zinnen_bij(hass, api)
        if fout is not None and hass.data.get(DOMAIN) is api:
            if opnieuw is None:
                _LOGGER.warning("SunArc geeft nog geen zinnen voor Assist; de integratie probeert het elke minuut opnieuw: %s", fout)
            straks.append(async_call_later(hass, KAMERS_OPNIEUW_SECONDEN, eerste_keer))

    @callback
    def niet_meer() -> None:
        for stop in straks:
            stop()

    entry.async_on_unload(niet_meer)
    await eerste_keer()
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    if not await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        return False
    hass.data.pop(DOMAIN, None)
    if hasattr(intent, "async_remove"):
        for naam in (INTENTIE, INTENTIE_OUD):
            intent.async_remove(hass, naam)
    return True


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Weg met de integratie, weg met zijn zinnen en het bestand van het vangnet."""

    def weg() -> bool:
        vangnet.wis_bestand(vangnet_bestand(hass))
        weggehaald = False
        for pad in Path(hass.config.path("custom_sentences")).glob(f"*/{BESTAND}"):
            # Alleen ons eigen bestand: een bestand met dezelfde naam van iemand anders blijft staan.
            if _van_sunarc(pad):
                pad.unlink()
                weggehaald = True
        return weggehaald

    if await hass.async_add_executor_job(weg):
        await _herlaad(hass)
