"""Per kamer: regelt SunArc hier? (besluit 451)

Een oude regeling in Home Assistant kijkt hiernaar en laat de kamer los zolang
de sensor aan staat. Elke andere stand, ook onbekend of niet beschikbaar,
betekent: SunArc regelt deze kamer niet.
"""

from __future__ import annotations

from homeassistant.components.binary_sensor import BinarySensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.util import slugify

from .bewaker import SEIN, Bewaker
from .const import DOMAIN


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    bewaker: Bewaker = entry.runtime_data
    bekend: set[str] = set()

    @callback
    def nieuwe_kamers() -> None:
        kamers = bewaker.vangnet.kamers if bewaker.vangnet is not None else []
        nieuw = [k for k in kamers if k["id"] not in bekend]
        if nieuw:
            bekend.update(k["id"] for k in nieuw)
            async_add_entities([KamerGeregeld(bewaker, k["id"], k["naam"]) for k in nieuw])

    entry.async_on_unload(async_dispatcher_connect(hass, SEIN, nieuwe_kamers))
    nieuwe_kamers()


class KamerGeregeld(BinarySensorEntity):
    """Regelt SunArc deze kamer?"""

    _attr_has_entity_name = True
    _attr_translation_key = "kamer"
    _attr_should_poll = False
    _attr_icon = "mdi:home-thermometer-outline"

    def __init__(self, bewaker: Bewaker, kamer: str, naam: str) -> None:
        self._bewaker = bewaker
        self._kamer = kamer
        self._attr_unique_id = f"{DOMAIN}_regelt_{kamer}"
        self._attr_translation_placeholders = {"kamer": naam}
        # Vast, in elke taal: een oude regeling kijkt naar deze naam.
        self.entity_id = f"binary_sensor.{DOMAIN}_regelt_{slugify(kamer)}"

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(async_dispatcher_connect(self.hass, SEIN, self.async_write_ha_state))

    def _nu(self) -> dict | None:
        v = self._bewaker.vangnet
        return next((k for k in v.kamers if k["id"] == self._kamer), None) if v is not None else None

    @property
    def available(self) -> bool:
        return self._nu() is not None

    @property
    def is_on(self) -> bool:
        k = self._nu()
        return k is not None and k["regelt"]
