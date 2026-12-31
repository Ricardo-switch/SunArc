"""De schakelaar *SunArc regelt* (besluit 363 en 451).

Aan als SunArc minstens één kamer regelt. Welke kamers dat zijn, kiest de
bewoner in SunArc. Uitzetten kan hier altijd, ook als SunArc niet antwoordt: het
vangnet zet dan alles terug. Daarna zet alleen een bewoner hem weer aan.
"""

from __future__ import annotations

from typing import Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .bewaker import SEIN, Bewaker
from .const import DOMAIN


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    async_add_entities([SunArcRegelt(entry.runtime_data)])


class SunArcRegelt(SwitchEntity):
    """Regelt SunArc ergens in huis?"""

    _attr_has_entity_name = True
    _attr_translation_key = "regelt"
    _attr_unique_id = f"{DOMAIN}_regelt"
    _attr_should_poll = False
    _attr_icon = "mdi:home-thermometer-outline"

    def __init__(self, bewaker: Bewaker) -> None:
        self._bewaker = bewaker
        # Vast, in elke taal: een automatisering kijkt naar deze naam.
        self.entity_id = f"switch.{DOMAIN}_regelt"

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(async_dispatcher_connect(self.hass, SEIN, self.async_write_ha_state))

    @property
    def is_on(self) -> bool:
        v = self._bewaker.vangnet
        return v is not None and v.regelt

    async def async_turn_on(self, **kwargs: Any) -> None:
        v = self._bewaker.vangnet
        if v is not None and not v.aangezet:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="geen_kamer")
        if v is None or not v.regelt and not await self._bewaker.verder():
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="geen_antwoord")

    async def async_turn_off(self, **kwargs: Any) -> None:
        await self._bewaker.stop()
