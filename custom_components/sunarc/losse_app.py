"""SunArc als losse app, op het adres van Home Assistant zelf (proef, 24 december 2026).

``/sunarc`` geeft een lege startbladzijde: het teken, het inloggen en een vak.
Er staat niets van het huis in, dus hij mag zonder inlog open. Inloggen gaat
bij Home Assistant zelf, met de gewone gebruiker. Daarna vraagt de bladzijde
Home Assistant om dezelfde toegang (Ingress) die SunArc in de zijbalk ook
krijgt. Zo werkt hij op elk adres waarop Home Assistant te bereiken is, via
Nabu Casa, Tailscale of een eigen adres, zonder een extra poort.

SunArc krijgt hierdoor niets wat hij in Home Assistant niet al had: wie geen
account heeft komt niet verder dan de startbladzijde, en wat iemand mag
bepaalt de app, net als in de zijbalk.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

from aiohttp import web
import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.components.http import HomeAssistantView
from homeassistant.core import HomeAssistant, callback

from .config_flow import _addon_van
from .const import CONF_ADRES, DOMAIN

PAD = "/sunarc"
_MAP = Path(__file__).parent / "losse_app"
_AL_KLAAR = f"{DOMAIN}_losse_app"

#: Alleen deze bestanden, met hun soort; de naam uit de vraag wordt nooit een pad.
BESTANDEN = {
    "app.js": "text/javascript",
    "sw.js": "text/javascript",
    "app.webmanifest": "application/manifest+json",
    "icoon-180.png": "image/png",
    "icoon-192.png": "image/png",
    "icoon-512.png": "image/png",
    "icoon-512-maskable.png": "image/png",
}

#: De bladzijde laadt alleen van dit adres.
_REGELS = "default-src 'self'; connect-src 'self' ws: wss:; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'none'; object-src 'none'"


def lees() -> dict[str, bytes]:
    """De bestanden één keer van de schijf, bij het opzetten."""
    return {naam: (_MAP / naam).read_bytes() for naam in ("index.html", *BESTANDEN)}


class _Bladzijde(HomeAssistantView):
    """Open zonder inlog: er staat niets van het huis in. Staat SunArc uit, dan is hij er niet."""

    requires_auth = False

    def __init__(self, hass: HomeAssistant, bestanden: dict[str, bytes]) -> None:
        self._hass = hass
        self._bestanden = bestanden

    def _geef(self, naam: str, soort: str, kop: dict[str, str]) -> web.Response:
        # Een adres weer weghalen kan in Home Assistant niet; zonder SunArc geeft hij niets.
        if self._hass.data.get(DOMAIN) is None or naam not in self._bestanden:
            raise web.HTTPNotFound
        return web.Response(body=self._bestanden[naam], content_type=soort, charset="utf-8" if soort.startswith("text/") else None, headers=kop)


class StartView(_Bladzijde):
    """De startbladzijde; ook de plek waar het inloggen op terugkomt."""

    url = PAD
    extra_urls = [f"{PAD}/"]
    name = "sunarc:losse_app"

    async def get(self, request: web.Request) -> web.Response:
        return self._geef("index.html", "text/html", {"Cache-Control": "no-cache", "Content-Security-Policy": _REGELS})


class BestandView(_Bladzijde):
    """Het icoon, het manifest en de code van de startbladzijde."""

    url = f"{PAD}/{{naam}}"
    name = "sunarc:losse_app:bestand"

    async def get(self, request: web.Request, naam: str) -> web.Response:
        if naam not in BESTANDEN:
            raise web.HTTPNotFound
        kop = {"Cache-Control": "no-cache"}
        if naam == "sw.js":
            # Hij staat een map dieper dan de bladzijde waar hij voor is.
            kop["Service-Worker-Allowed"] = PAD
        return self._geef(naam, BESTANDEN[naam], kop)


@callback
@websocket_api.websocket_command({vol.Required("type"): "sunarc/losse_app"})
def _welke(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Welke add-on SunArc is, voor wie is ingelogd; of die mag openen beslist Home Assistant daarna zelf."""
    entry = next(iter(hass.config_entries.async_entries(DOMAIN)), None)
    connection.send_result(msg["id"], {"slug": _addon_van(entry.data.get(CONF_ADRES, "")) if entry else None})


async def zet_op(hass: HomeAssistant) -> None:
    """De bladzijde erbij; één keer per start van Home Assistant."""
    if hass.data.get(_AL_KLAAR):
        return
    hass.data[_AL_KLAAR] = True
    bestanden = await hass.async_add_executor_job(lees)
    hass.http.register_view(StartView(hass, bestanden))
    hass.http.register_view(BestandView(hass, bestanden))
    websocket_api.async_register_command(hass, _welke)
