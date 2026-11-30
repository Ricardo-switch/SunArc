"""De schakelaar *SunArc regelt* (besluit 363).

Tot de overstap staat hij vast op uit en kan niemand hem aanzetten. SunArc leest
hem nog niet, en er hangt niets aan.
"""

from __future__ import annotations

from typing import Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    async_add_entities([SunArcRegelt()])


class SunArcRegelt(SwitchEntity):
    """Vast op uit."""

    _attr_has_entity_name = True
    _attr_translation_key = "regelt"
    _attr_unique_id = f"{DOMAIN}_regelt"
    _attr_should_poll = False
    _attr_icon = "mdi:home-thermometer-outline"

    def __init__(self) -> None:
        # Vast, in elke taal: na de overstap kijkt een oude regeling naar deze naam.
        self.entity_id = f"switch.{DOMAIN}_regelt"

    @property
    def is_on(self) -> bool:
        return False

    async def async_turn_on(self, **kwargs: Any) -> None:
        raise ServiceValidationError(translation_domain=DOMAIN, translation_key="regelt_nog_niet")

    async def async_turn_off(self, **kwargs: Any) -> None:
        """Hij staat al uit."""
