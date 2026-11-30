"""Het vangnet in Home Assistant (besluit 363): de regels staan in ``vangnet.py``.

Hier krijgt het wat het nodig heeft: de klok, de standen, de vraag aan SunArc
en een eigen bestand. Het krijgt ``hass`` zelf niet, en niets waarmee het een
apparaat kan schakelen.
"""

from __future__ import annotations

import asyncio
import logging
import time

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.start import async_at_started
from homeassistant.util import dt as dt_util

from . import vangnet
from .api import SunArcApi

_LOGGER = logging.getLogger(__name__)


def bestand(hass: HomeAssistant) -> str:
    return hass.config.path(".storage", vangnet.BESTAND)


def toestand(hass: HomeAssistant, entiteit: str) -> vangnet.Toestand | None:
    """Hoe dit apparaat nu staat, of None als Home Assistant het niet kent."""
    s = hass.states.get(entiteit)
    if s is None:
        return None
    a = s.attributes
    return vangnet.Toestand(
        stand=str(s.state),
        doel=vangnet.getal(a.get("temperature")),
        standen=tuple(str(m) for m in a.get("hvac_modes") or ()),
        laagste=vangnet.getal(a.get("min_temp")),
        hoogste=vangnet.getal(a.get("max_temp")),
    )


def buitentemperatuur(hass: HomeAssistant, entiteit: str) -> vangnet.Meting:
    """De temperatuur van een sensor of weerentiteit, en wanneer die zich het laatst meldde."""
    s = hass.states.get(entiteit)
    if s is None or s.state in ("unavailable", "unknown"):
        return vangnet.Meting(None)
    if entiteit.startswith("weather."):
        c = vangnet.graden(s.attributes.get("temperature"), s.attributes.get("temperature_unit"))
    else:
        c = vangnet.graden(s.state, s.attributes.get("unit_of_measurement"))
    # last_reported verandert ook bij een melding met dezelfde waarde, als de koppeling die doorgeeft.
    return vangnet.Meting(c, s.last_reported.timestamp())


def omgeving(hass: HomeAssistant, api: SunArcApi) -> vangnet.Omgeving:
    async def bewaar(staat: dict) -> bool:
        return await hass.async_add_executor_job(vangnet.schrijf_bestand, bestand(hass), staat)

    return vangnet.Omgeving(
        stel=api.teken,
        lees=lambda entiteit: toestand(hass, entiteit),
        buiten=lambda entiteit: buitentemperatuur(hass, entiteit),
        bewaar=bewaar,
        slaap=asyncio.sleep,
        mono=time.monotonic,
        nu_ms=lambda: int(time.time() * 1000),
        dag=lambda: dt_util.now().date().isoformat(),
    )


def start_vangnet(hass: HomeAssistant, entry: ConfigEntry, api: SunArcApi) -> None:
    """Begint zodra Home Assistant klaar is met starten; dan pas beginnen ook de 15 minuten."""
    if vangnet.UITVOEREN:
        _LOGGER.error("Het vangnet start niet: uitvoeren is nog niet gebouwd, en vraagt eerst een nieuw besluit")
        return

    async def werk() -> None:
        staat = await hass.async_add_executor_job(vangnet.lees_bestand, bestand(hass))
        await vangnet.draai(vangnet.Vangnet(staat, time.monotonic()), omgeving(hass, api))

    @callback
    def begin(_: HomeAssistant) -> None:
        # Stopt vanzelf als de integratie stopt of opnieuw laadt.
        entry.async_create_background_task(hass, werk(), "sunarc-vangnet")

    entry.async_on_unload(async_at_started(hass, begin))
