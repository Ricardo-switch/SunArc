"""Het vangnet in een echte Home Assistant (besluit 363 en 451). De regels zelf staan in test_vangnet.py.

Het start ook zonder SunArc, en zet alleen terug in een kamer die SunArc regelt.
SunArc en de apparaten zijn nagebootst.
"""

import asyncio
import json
import time
from dataclasses import replace
from pathlib import Path

import pytest

from homeassistant.config_entries import ConfigEntryState
from homeassistant.const import EVENT_CALL_SERVICE, EVENT_HOMEASSISTANT_STARTED
from homeassistant.core import CoreState, HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.setup import async_setup_component

from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.sunarc import vangnet
from custom_components.sunarc.api import SunArcApi
from custom_components.sunarc.bewaker import bestand, buitentemperatuur, omgeving, zet
from custom_components.sunarc.const import DOMAIN

ADRES = "http://abcd1234-hems-climate:8099"
SLEUTEL = "een-lange-sleutel-voor-de-assistent"
SCHAKELAAR = "switch.sunarc_regelt"
PLAN = {
    "nr": "a" * 12,
    "opdrachten": [
        {"entiteit": "climate.airco", "gezet": {"standen": ["cool"], "doelC": 23}, "doe": {"stand": "off"}, "vanafMs": None, "waarom": "airco-uit"},
        {"entiteit": "climate.knop", "gezet": {"standen": ["heat"], "doelC": 15}, "doe": {"stand": "heat", "minstensC": 18}, "vanafMs": None, "waarom": "hoofdverwarming"},
        {"entiteit": "climate.weg", "gezet": {"standen": ["heat"]}, "doe": {"stand": "off"}, "vanafMs": None, "waarom": "airco-uit"},
        {"entiteit": "light.lamp", "gezet": {"standen": ["on"]}, "doe": {"stand": "off"}, "vanafMs": None, "waarom": "airco-uit"},
        {"entiteit": "switch.stekker", "gezet": {"standen": ["on"]}, "doe": {"stand": "off"}, "vanafMs": None, "waarom": "stekker-op-zon"},
    ],
    "open": [],
    "volledig": True,
}
TEKEN = {"versie": 1, "gezien": "start.plan", "goed": True, "redenen": [], "besluitOudS": 5, "plan": PLAN, "bevestigd": None, "ontvangen": [], "geweigerd": []}


@pytest.fixture(autouse=True)
async def basis(hass: HomeAssistant):
    configuratie = Path(hass.config.path("configuration.yaml"))
    if not configuratie.exists():
        await hass.async_add_executor_job(configuratie.write_text, "", "utf-8")
    await hass.async_add_executor_job(vangnet.wis_bestand, bestand(hass))
    assert await async_setup_component(hass, "homeassistant", {})
    yield
    await hass.async_block_till_done()
    for entry in hass.config_entries.async_entries(DOMAIN):
        if entry.state.recoverable:
            await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
    await hass.async_add_executor_job(vangnet.wis_bestand, bestand(hass))


def _vragen(aioclient_mock) -> list:
    return [c for c in aioclient_mock.mock_calls if c[0].upper() == "POST"]


async def _tot(waar) -> bool:
    for _ in range(200):
        if waar():
            return True
        await asyncio.sleep(0.01)
    return False


async def _opzetten(hass: HomeAssistant) -> MockConfigEntry:
    entry = MockConfigEntry(domain=DOMAIN, data={"adres": ADRES, "sleutel": SLEUTEL}, unique_id=DOMAIN)
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


async def test_start_ook_als_sunarc_niet_bereikbaar_is(hass: HomeAssistant, aioclient_mock) -> None:
    aioclient_mock.get(f"{ADRES}/api/assist", exc=TimeoutError())
    aioclient_mock.post(f"{ADRES}/api/teken", exc=TimeoutError())
    entry = await _opzetten(hass)
    assert entry.state is ConfigEntryState.LOADED
    assert await _tot(lambda: _vragen(aioclient_mock))


async def test_vraagt_met_de_sleutel_in_de_kop_en_bewaart_het_plan(hass: HomeAssistant, aioclient_mock) -> None:
    aioclient_mock.get(f"{ADRES}/api/assist", status=500)
    aioclient_mock.post(f"{ADRES}/api/teken", json=TEKEN)
    await _opzetten(hass)
    assert await _tot(lambda: Path(bestand(hass)).exists())
    _, adres, vraag, kop = _vragen(aioclient_mock)[0]
    assert kop["Authorization"] == f"Bearer {SLEUTEL}"
    assert SLEUTEL not in str(adres)
    assert vraag == {
        "gezien": None,
        "bevestigd": None,
        "wachtS": 30,
        "meekijken": [],
        "integratie": {"vangnet": "goed", "regelt": [], "stop": False, "proef": None},
    }
    bewaard = json.loads(await hass.async_add_executor_job(Path(bestand(hass)).read_text, "utf-8"))
    assert bewaard["plan"]["nr"] == PLAN["nr"]


async def test_begint_pas_als_home_assistant_gestart_is(hass: HomeAssistant, aioclient_mock) -> None:
    aioclient_mock.get(f"{ADRES}/api/assist", status=500)
    aioclient_mock.post(f"{ADRES}/api/teken", json=TEKEN)
    hass.set_state(CoreState.starting)
    await _opzetten(hass)
    await asyncio.sleep(0.1)
    assert not _vragen(aioclient_mock)
    hass.set_state(CoreState.running)
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)
    assert await _tot(lambda: _vragen(aioclient_mock))


async def test_stopt_met_de_integratie_en_ruimt_bij_verwijderen_op(hass: HomeAssistant, aioclient_mock) -> None:
    aioclient_mock.get(f"{ADRES}/api/assist", status=500)
    aioclient_mock.post(f"{ADRES}/api/teken", json=TEKEN)
    entry = await _opzetten(hass)
    assert await _tot(lambda: Path(bestand(hass)).exists())
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
    aantal = len(_vragen(aioclient_mock))
    await asyncio.sleep(1.5)
    assert len(_vragen(aioclient_mock)) == aantal
    # Uitzetten bewaart het plan, verwijderen haalt het weg.
    assert Path(bestand(hass)).exists()
    assert await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()
    assert not Path(bestand(hass)).exists()


async def test_zonder_kamer_blijft_de_schakelaar_uit(hass: HomeAssistant, aioclient_mock) -> None:
    aioclient_mock.get(f"{ADRES}/api/assist", status=500)
    aioclient_mock.post(f"{ADRES}/api/teken", json=TEKEN)
    await _opzetten(hass)
    assert await _tot(lambda: Path(bestand(hass)).exists())
    assert hass.states.get(SCHAKELAAR).state == "off"
    for dienst in ("turn_on", "toggle"):
        with pytest.raises(ServiceValidationError):
            await hass.services.async_call("switch", dienst, {"entity_id": SCHAKELAAR}, blocking=True)
        assert hass.states.get(SCHAKELAAR).state == "off"
    await hass.services.async_call("switch", "turn_off", {"entity_id": SCHAKELAAR}, blocking=True)
    assert hass.states.get(SCHAKELAAR).state == "off"


KAMER_PLAN = {
    "nr": "c" * 12,
    "opdrachten": [
        {"entiteit": "climate.knop", "gezet": {"standen": ["heat"], "doelC": 21}, "doe": {"stand": "heat", "doelC": 16}, "vanafMs": None, "waarom": "hoofdverwarming", "echt": True},
        {"entiteit": "climate.airco", "gezet": {"standen": ["cool"], "doelC": 23}, "doe": {"stand": "off"}, "vanafMs": None, "waarom": "airco-uit"},
    ],
    "open": [],
    "volledig": True,
}


def _regelen(aan: bool = True, **meer) -> dict:
    kamers = [{"id": "kamer-1", "naam": "Badkamer", "aan": aan}, {"id": "zolder", "naam": "Zolder", "aan": False}]
    return {"kamers": kamers, "verder": None, "proef": None, "telefoons": ["mobile_app_telefoon", "mobile_app_weg"], "taal": "nl", **meer}


def _apparaten(hass: HomeAssistant) -> list:
    """Twee klimaatapparaten die doen wat Home Assistant vraagt, en een telefoon."""
    gedaan: list = []
    bereik = {"min_temp": 5, "max_temp": 30, "hvac_modes": ["off", "heat", "cool"]}
    hass.states.async_set("climate.knop", "heat", {**bereik, "temperature": 21})
    hass.states.async_set("climate.airco", "cool", {**bereik, "temperature": 23})

    async def zet(call) -> None:
        gedaan.append((call.service, dict(call.data)))
        s = hass.states.get(call.data["entity_id"])
        stand = call.data.get("hvac_mode", s.state)
        hass.states.async_set(s.entity_id, stand, {**s.attributes, **({"temperature": call.data["temperature"]} if "temperature" in call.data else {})})

    async def telefoon(call) -> None:
        gedaan.append(("telefoon", call.data["message"]))

    for dienst in ("set_hvac_mode", "set_temperature"):
        hass.services.async_register("climate", dienst, zet)
    hass.services.async_register("notify", "mobile_app_telefoon", telefoon)
    return gedaan


async def test_uitzetten_in_home_assistant_zet_de_kamer_terug_ook_zonder_sunarc(hass: HomeAssistant, aioclient_mock) -> None:
    gedaan = _apparaten(hass)
    antwoord = {**TEKEN, "plan": KAMER_PLAN, "regelen": _regelen()}
    aioclient_mock.get(f"{ADRES}/api/assist", status=500)
    aioclient_mock.post(f"{ADRES}/api/teken", json=antwoord)
    await _opzetten(hass)
    kamer = "binary_sensor.sunarc_regelt_kamer_1"
    assert await _tot(lambda: (s := hass.states.get(kamer)) is not None and s.state == "on")
    assert hass.states.get("binary_sensor.sunarc_regelt_zolder").state == "off"
    assert hass.states.get(SCHAKELAAR).state == "on"
    assert gedaan == []

    aioclient_mock.clear_requests()
    aioclient_mock.get(f"{ADRES}/api/assist", status=500)
    aioclient_mock.post(f"{ADRES}/api/teken", exc=TimeoutError())
    await hass.services.async_call("switch", "turn_off", {"entity_id": SCHAKELAAR}, blocking=True)
    await hass.async_block_till_done()
    assert gedaan == [("set_temperature", {"entity_id": "climate.knop", "temperature": 16})]
    assert hass.states.get(SCHAKELAAR).state == "off"
    assert hass.states.get(kamer).state == "off"
    # SunArc hoorde het voordat er iets terugging.
    assert _vragen(aioclient_mock)[0][2]["integratie"]["stop"] is True

    # Zonder antwoord van SunArc kan hij niet aan; de kamer blijft zoals hij was.
    await hass.config_entries.async_reload(hass.config_entries.async_entries(DOMAIN)[0].entry_id)
    await hass.async_block_till_done()
    entry = hass.config_entries.async_entries(DOMAIN)[0]
    assert entry.state is ConfigEntryState.LOADED
    assert await _tot(lambda: entry.runtime_data.vangnet is not None)
    assert hass.states.get(SCHAKELAAR).state == "off"
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call("switch", "turn_on", {"entity_id": SCHAKELAAR}, blocking=True)

    aioclient_mock.clear_requests()
    aioclient_mock.get(f"{ADRES}/api/assist", status=500)
    aioclient_mock.post(f"{ADRES}/api/teken", json=antwoord)
    await hass.config_entries.async_reload(hass.config_entries.async_entries(DOMAIN)[0].entry_id)
    await hass.async_block_till_done()
    assert await _tot(lambda: entry.runtime_data.vangnet is not None and entry.runtime_data.vangnet._goed_sinds is not None)
    # Alleen een bewoner zet hem weer aan.
    assert hass.states.get(SCHAKELAAR).state == "off"
    await hass.services.async_call("switch", "turn_on", {"entity_id": SCHAKELAAR}, blocking=True)
    assert hass.states.get(SCHAKELAAR).state == "on"
    assert hass.states.get(kamer).state == "on"


async def test_een_uitval_zet_alleen_de_geregelde_kamer_terug_en_meldt_het(hass: HomeAssistant, aioclient_mock) -> None:
    gedaan = _apparaten(hass)
    antwoord = {**TEKEN, "plan": KAMER_PLAN, "regelen": _regelen()}
    aioclient_mock.post(f"{ADRES}/api/teken", json=antwoord)
    tijd = {"t": time.monotonic()}
    api = SunArcApi(aioclient_mock.create_session(hass.loop), ADRES, SLEUTEL)
    v = vangnet.Vangnet(None, tijd["t"])
    o = replace(omgeving(hass, api, v), mono=lambda: tijd["t"])

    async def loop(minuten: int) -> None:
        for _ in range(minuten):
            tijd["t"] += 60
            await vangnet.ronde(v, o)
        await hass.async_block_till_done()

    await loop(2)
    aioclient_mock.clear_requests()
    aioclient_mock.post(f"{ADRES}/api/teken", exc=TimeoutError())
    await loop(14)
    assert gedaan == []
    await loop(3)
    assert gedaan == [
        ("set_temperature", {"entity_id": "climate.knop", "temperature": 16}),
        ("telefoon", "SunArc antwoordt al 15 minuten niet. Home Assistant zette terug wat SunArc regelde: Badkamer."),
    ]
    assert hass.states.get("climate.airco").state == "cool"
    aioclient_mock.clear_requests()
    aioclient_mock.post(f"{ADRES}/api/teken", json=antwoord)
    await loop(12)
    assert v.regelt
    assert gedaan[2:] == [("telefoon", "SunArc werkt weer en regelt weer: Badkamer.")]


async def test_de_deur_laat_alleen_een_stand_of_een_doel_door(hass: HomeAssistant) -> None:
    gedaan = _apparaten(hass)
    for entiteit, dienst, data in (
        ("switch.stekker", "set_hvac_mode", {"hvac_mode": "off"}),
        ("climate.knop", "turn_off", {}),
        ("climate.knop", "set_temperature", {"temperature": 20, "hvac_mode": "heat"}),
        ("climate.knop", "set_temperature", {"entity_id": "all"}),
    ):
        with pytest.raises(ValueError):
            await zet(hass, entiteit, dienst, data)
    assert gedaan == []


async def test_zonder_geregelde_kamer_gaat_er_bij_uitval_geen_enkele_opdracht_uit(hass: HomeAssistant, aioclient_mock) -> None:
    """Een hele uitval met echte standen, en daarna hervatten, zonder één opdracht of andere stand."""
    aanroepen: list = []
    hass.bus.async_listen(EVENT_CALL_SERVICE, lambda e: aanroepen.append(e.data))
    for domein in ("climate", "switch", "light", "homeassistant"):
        for dienst in ("turn_on", "turn_off", "set_hvac_mode", "set_temperature"):
            if not hass.services.has_service(domein, dienst):
                hass.services.async_register(domein, dienst, lambda call: aanroepen.append(call))
    bereik = {"min_temp": 5, "max_temp": 30}
    hass.states.async_set("climate.airco", "cool", {**bereik, "temperature": 23, "hvac_modes": ["off", "cool", "heat"]})
    hass.states.async_set("climate.knop", "heat", {**bereik, "temperature": 15, "hvac_modes": ["off", "heat"]})
    hass.states.async_set("light.lamp", "on")
    hass.states.async_set("switch.stekker", "on")
    voor = {s.entity_id: (s.state, dict(s.attributes)) for s in hass.states.async_all()}

    mono = time.monotonic()
    aioclient_mock.post(f"{ADRES}/api/teken", json=TEKEN)
    api = SunArcApi(aioclient_mock.create_session(hass.loop), ADRES, SLEUTEL)
    tijd = {"t": mono}
    o = replace(omgeving(hass, api), mono=lambda: tijd["t"])
    v = vangnet.Vangnet(None, mono)

    async def loop(minuten: int) -> None:
        for _ in range(minuten):
            tijd["t"] += 60
            await vangnet.ronde(v, o)

    await loop(2)
    aioclient_mock.clear_requests()
    aioclient_mock.post(f"{ADRES}/api/teken", exc=TimeoutError())
    # Een kwartier, en dan een uur voor het apparaat dat er niet is.
    await loop(15 + 61)
    regels = (await hass.async_add_executor_job(vangnet.lees_bestand, bestand(hass)))["regels"]
    assert [r["soort"] for r in regels] == ["ingrijpen"]
    assert {x["entiteit"]: x["uitkomst"] for x in regels[0]["opdrachten"]} == {
        "climate.airco": "zou-doen",
        "climate.knop": "zou-doen",
        "climate.weg": "onbereikbaar",
        "switch.stekker": "zou-doen",
    }
    aioclient_mock.clear_requests()
    aioclient_mock.post(f"{ADRES}/api/teken", json=TEKEN)
    await loop(12)
    assert v.zou_regelen
    await hass.async_block_till_done()

    assert aanroepen == []
    assert {s.entity_id: (s.state, dict(s.attributes)) for s in hass.states.async_all()} == voor


async def test_leest_de_buitentemperatuur_van_een_sensor_en_het_weer(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.celsius", "15.9", {"unit_of_measurement": "°C"})
    hass.states.async_set("sensor.fahrenheit", "60.8", {"unit_of_measurement": "°F"})
    hass.states.async_set("sensor.weg", "unavailable", {"unit_of_measurement": "°C"})
    hass.states.async_set("sensor.onbekend", "unknown")
    hass.states.async_set("sensor.tekst", "koud")
    hass.states.async_set("sensor.vocht", "50", {"unit_of_measurement": "%"})
    hass.states.async_set("weather.huis", "cloudy", {"temperature": 12.5, "temperature_unit": "°C"})
    hass.states.async_set("weather.vs", "sunny", {"temperature": 50, "temperature_unit": "°F"})
    hass.states.async_set("weather.weg", "unavailable", {"temperature": 12.5, "temperature_unit": "°C"})
    hass.states.async_set("weather.leeg", "cloudy")
    assert buitentemperatuur(hass, "sensor.celsius").c == 15.9
    assert buitentemperatuur(hass, "sensor.fahrenheit").c == 16.0
    assert buitentemperatuur(hass, "weather.huis").c == 12.5
    assert buitentemperatuur(hass, "weather.vs").c == 10.0
    for entiteit in ("sensor.weg", "sensor.onbekend", "sensor.tekst", "sensor.vocht", "sensor.bestaat_niet", "weather.weg", "weather.leeg"):
        assert buitentemperatuur(hass, entiteit).c is None, entiteit


async def test_een_melding_met_dezelfde_waarde_is_ook_een_melding(hass: HomeAssistant) -> None:
    """Zo ziet het vangnet dat een meter niet hangt, ook als de temperatuur gelijk blijft."""
    for entiteit, stand, attributen in (
        ("sensor.buiten", "20.0", {"unit_of_measurement": "°C"}),
        ("weather.huis", "cloudy", {"temperature": 20.0, "temperature_unit": "°C"}),
    ):
        hass.states.async_set(entiteit, stand, attributen)
        eerst = buitentemperatuur(hass, entiteit)
        assert buitentemperatuur(hass, entiteit) == eerst
        gewijzigd = hass.states.get(entiteit).last_updated
        await asyncio.sleep(0.01)
        hass.states.async_set(entiteit, stand, attributen)
        daarna = buitentemperatuur(hass, entiteit)
        assert daarna.c == eerst.c == 20.0
        assert daarna.melding != eerst.melding
        # Alleen de melding is nieuw, de stand niet.
        assert hass.states.get(entiteit).last_updated == gewijzigd


async def test_een_airco_die_op_kou_wacht_geeft_alleen_een_regel(hass: HomeAssistant, aioclient_mock) -> None:
    aanroepen: list = []
    hass.bus.async_listen(EVENT_CALL_SERVICE, lambda e: aanroepen.append(e.data))
    opdracht = {
        "entiteit": "climate.airco",
        "gezet": {"standen": ["off"]},
        "doe": {"stand": "heat", "doelC": 18},
        "vanafMs": None,
        "waarom": "weer-aan",
        "buiten": {"entiteit": "sensor.buiten", "onderC": 16},
        "blijf": True,
    }
    plan = {"nr": "b" * 12, "opdrachten": [opdracht], "open": [], "volledig": True}
    hass.states.async_set("climate.airco", "off", {"min_temp": 16, "max_temp": 30, "hvac_modes": ["off", "cool", "heat"]})
    hass.states.async_set("sensor.buiten", "68", {"unit_of_measurement": "°F"})

    aioclient_mock.post(f"{ADRES}/api/teken", json={**TEKEN, "plan": plan})
    tijd = {"t": time.monotonic()}
    api = SunArcApi(aioclient_mock.create_session(hass.loop), ADRES, SLEUTEL)
    o = replace(omgeving(hass, api), mono=lambda: tijd["t"])
    v = vangnet.Vangnet(None, tijd["t"])

    async def loop(minuten: int) -> list:
        for _ in range(minuten):
            tijd["t"] += 60
            await vangnet.ronde(v, o)
        staat = await hass.async_add_executor_job(vangnet.lees_bestand, bestand(hass))
        return [(r["soort"], r["opdrachten"][0]["uitkomst"], r["opdrachten"][0]["buiten"]) for r in staat["regels"]]

    await loop(2)
    aioclient_mock.clear_requests()
    aioclient_mock.post(f"{ADRES}/api/teken", exc=TimeoutError())
    eerst = ("ingrijpen", "wacht", {"c": 20.0, "waarom": "wacht"})
    assert await loop(180) == [eerst]
    hass.states.async_set("sensor.buiten", "41", {"unit_of_measurement": "°F"})
    assert await loop(10) == [eerst]
    assert await loop(2) == [eerst, ("later", "zou-doen", {"c": 5.0, "waarom": "koud"})]
    await hass.async_block_till_done()
    assert aanroepen == []
    assert hass.states.get("climate.airco").state == "off"
