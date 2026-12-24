"""De startbladzijde van SunArc als losse app, in een echte Home Assistant (besluit 441)."""

from unittest.mock import patch

import pytest

from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component

from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.sunarc.api import SunArcFout
from custom_components.sunarc.const import DOMAIN
from custom_components.sunarc.losse_app import BESTANDEN


@pytest.fixture
async def sunarc(hass: HomeAssistant):
    """SunArc staat erin, via de add-on; de dienst zelf antwoordt niet."""
    assert await async_setup_component(hass, "homeassistant", {})
    entry = MockConfigEntry(domain=DOMAIN, data={"adres": "http://abcd1234-hems-climate:8099", "sleutel": "geheim-woord"})
    entry.add_to_hass(hass)
    with patch("custom_components.sunarc.start_vangnet"), patch("custom_components.sunarc.SunArcApi.info", side_effect=SunArcFout("uit")):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
        yield entry
        if entry.state.recoverable:
            await hass.config_entries.async_unload(entry.entry_id)
        await hass.async_block_till_done()


async def test_bladzijde_zonder_inlog(sunarc, hass_client_no_auth) -> None:
    """Open zonder inlog, met zijn bestanden, en zonder iets van het huis of de sleutel."""
    client = await hass_client_no_auth()
    res = await client.get("/sunarc")
    assert res.status == 200
    assert res.content_type == "text/html"
    assert "default-src 'self'" in res.headers["Content-Security-Policy"]
    tekst = await res.text()
    assert "geheim-woord" not in tekst and "abcd1234" not in tekst
    for naam, soort in BESTANDEN.items():
        res = await client.get(f"/sunarc/{naam}")
        assert (res.status, res.content_type) == (200, soort), naam
    assert (await client.get("/sunarc/sw.js")).headers["Service-Worker-Allowed"] == "/sunarc"
    for vreemd in ("index.html", "iets.js"):
        assert (await client.get(f"/sunarc/{vreemd}")).status == 404, vreemd
    # Een pad naar buiten weigert Home Assistant zelf al (400), nog voor SunArc het ziet; anders is het hier 404.
    for buiten in ("..%2F__init__.py", "..%2Flosse_app.py"):
        res = await client.get(f"/sunarc/{buiten}")
        assert res.status in (400, 404), buiten
        assert "homeassistant" not in await res.text(), buiten


async def test_welke_addon_alleen_na_inloggen(sunarc, hass_ws_client) -> None:
    """Pas na het inloggen zegt Home Assistant welke add-on het is."""
    ws = await hass_ws_client()
    await ws.send_json({"id": 1, "type": "sunarc/losse_app"})
    antwoord = await ws.receive_json()
    assert antwoord["success"] and antwoord["result"] == {"slug": "abcd1234_hems_climate"}


async def test_weg_met_sunarc(hass: HomeAssistant, sunarc, hass_client_no_auth) -> None:
    """Zonder SunArc is de bladzijde er ook niet."""
    client = await hass_client_no_auth()
    await hass.config_entries.async_unload(sunarc.entry_id)
    assert (await client.get("/sunarc")).status == 404
    assert (await client.get("/sunarc/app.js")).status == 404
