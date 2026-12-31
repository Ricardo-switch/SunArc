"""Het vangnet in Home Assistant (besluit 363 en 451): de regels staan in ``vangnet.py``.

Hier krijgt het wat het nodig heeft: de klok, de standen, de vraag aan SunArc,
een eigen bestand, en precies één deur naar buiten: een stand of een doel op één
klimaatapparaat. Alleen het vangnet gebruikt die, en alleen in een kamer die de
bewoner in SunArc aanzette.
"""

from __future__ import annotations

import asyncio
import logging
import time
from typing import Any

from homeassistant.components import persistent_notification
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.start import async_at_started
from homeassistant.util import dt as dt_util

from . import vangnet
from .api import SunArcApi
from .const import DOMAIN, MELDING, MELDING_MISLUKT

_LOGGER = logging.getLogger(__name__)

#: Zo lang krijgt een apparaat om een opdracht aan te nemen.
ZET_TIJD = 20
#: Zo lang wacht een bewoner hooguit tot SunArc weet wat hij koos.
VERTEL_TIJD = 5
#: Er kan iets veranderd zijn aan wie er regelt.
SEIN = f"{DOMAIN}_regelt"
MERK = f"{DOMAIN}-vangnet"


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


async def zet(hass: HomeAssistant, entiteit: str, dienst: str, data: dict[str, Any]) -> None:
    """De enige deur naar een apparaat: één stand of één doel, op één klimaatapparaat."""
    if not entiteit.startswith("climate.") or (dienst, set(data)) not in (("set_hvac_mode", {"hvac_mode"}), ("set_temperature", {"temperature"})):
        raise ValueError(f"het vangnet mag dit niet: {dienst} op {entiteit}")
    async with asyncio.timeout(ZET_TIJD):
        await hass.services.async_call("climate", dienst, {"entity_id": entiteit, **data}, blocking=True)


def omgeving(hass: HomeAssistant, api: SunArcApi, v: vangnet.Vangnet | None = None) -> vangnet.Omgeving:
    async def bewaar(staat: dict) -> bool:
        return await hass.async_add_executor_job(vangnet.schrijf_bestand, bestand(hass), staat)

    async def meld(m: dict[str, Any]) -> None:
        if v is not None:
            await vertel(hass, m, v.taal, v.telefoons)

    return vangnet.Omgeving(
        stel=api.teken,
        lees=lambda entiteit: toestand(hass, entiteit),
        buiten=lambda entiteit: buitentemperatuur(hass, entiteit),
        bewaar=bewaar,
        slaap=asyncio.sleep,
        mono=time.monotonic,
        nu_ms=lambda: int(time.time() * 1000),
        dag=lambda: dt_util.now().date().isoformat(),
        zet=lambda entiteit, dienst, data: zet(hass, entiteit, dienst, data),
        meld=meld,
        toon=lambda: async_dispatcher_send(hass, SEIN),
    )


async def vertel(hass: HomeAssistant, m: dict[str, Any], taal: str, telefoons: list[str]) -> None:
    """Een melding in Home Assistant, en op de telefoons die de bewoner in SunArc koos."""
    if m["soort"] == "uit" and not m["mislukt"]:
        # De bewoner deed het zelf, en het lukte.
        return
    tekst = MELDING[taal][m["soort"]].format(kamers=", ".join(m["kamers"]))
    if m["mislukt"]:
        namen = [s.name if (s := hass.states.get(e)) else e for e in m["mislukt"]]
        tekst = f"{tekst} {MELDING_MISLUKT[taal].format(apparaten=', '.join(namen))}"
    persistent_notification.async_create(hass, tekst, "SunArc", MERK)
    for telefoon in telefoons:
        if hass.services.has_service("notify", telefoon):
            await hass.services.async_call("notify", telefoon, {"title": "SunArc", "message": tekst, "data": {"tag": MERK}}, blocking=False)


class Bewaker:
    """Het vangnet zoals het nu draait, voor de schakelaar en de kamers."""

    def __init__(self, hass: HomeAssistant, api: SunArcApi) -> None:
        self._hass = hass
        self._api = api
        self._slot = asyncio.Lock()
        self._o: vangnet.Omgeving | None = None
        self.vangnet: vangnet.Vangnet | None = None

    async def draai(self) -> None:
        staat = await self._hass.async_add_executor_job(vangnet.lees_bestand, bestand(self._hass))
        v = vangnet.Vangnet(staat, time.monotonic())
        self._o = omgeving(self._hass, self._api, v)
        self.vangnet = v
        async_dispatcher_send(self._hass, SEIN)
        await vangnet.draai(v, self._o, self._slot)

    async def stop(self) -> None:
        """Een bewoner zet *SunArc regelt* uit: eerst weet SunArc het, dan gaat alles terug."""
        if self.vangnet is None or self._o is None or not self.vangnet.aangezet:
            return
        self.vangnet.zet_stop()
        await self._vertel_sunarc()
        async with self._slot:
            await vangnet.verwerk(self.vangnet, self._o)

    async def verder(self) -> bool:
        """Een bewoner zet het weer aan. False als SunArc nu niet goed antwoordt."""
        if self.vangnet is None or self._o is None or not self.vangnet.zet_verder():
            return False
        async with self._slot:
            await vangnet.verwerk(self.vangnet, self._o)
        await self._vertel_sunarc()
        return True

    async def _vertel_sunarc(self) -> None:
        assert self.vangnet is not None
        try:
            async with asyncio.timeout(VERTEL_TIJD):
                await self._api.teken(self.vangnet.tussendoor())
        except TimeoutError:
            # Dan hoort hij het bij de volgende vraag.
            pass


def start_vangnet(hass: HomeAssistant, entry: ConfigEntry, bewaker: Bewaker) -> None:
    """Begint zodra Home Assistant klaar is met starten; dan pas beginnen ook de 15 minuten."""

    @callback
    def begin(_: HomeAssistant) -> None:
        # Stopt vanzelf als de integratie stopt of opnieuw laadt.
        entry.async_create_background_task(hass, bewaker.draai(), "sunarc-vangnet")

    entry.async_on_unload(async_at_started(hass, begin))
