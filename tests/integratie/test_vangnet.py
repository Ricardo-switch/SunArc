"""Het vangnet in de integratie (besluit 363): de regels, zonder Home Assistant.

Draaien: ``python -m unittest discover -s tests/integratie -p "test_vangnet.py"``.
"""

import ast
import asyncio
import json
import logging
import sys
import tempfile
import unittest
from dataclasses import replace
from pathlib import Path
from unittest import mock

MAP = Path(__file__).resolve().parents[2] / "custom_components" / "sunarc"
sys.path.insert(0, str(MAP))

import vangnet  # noqa: E402
from vangnet import Meting, Omgeving, Toestand, Vangnet, beoordeel, mag  # noqa: E402

MIN = 60
EERSTE = "a" * 12
TWEEDE = "b" * 12
#: Een vaste klok, ver van middernacht.
START_MS = 1_796_000_000_000

KNOP = Toestand("heat", 20.0, ("off", "heat"), 5.0, 30.0)
AIRCO = Toestand("cool", 23.0, ("off", "cool", "heat", "heat_cool"), 16.0, 30.0)
#: Uit, en hij onthoudt nog het doel van het koelen.
AIRCO_UIT = Toestand("off", 25.0, AIRCO.standen, 16.0, 30.0)
AIRCO_HAND = Toestand("heat", 22.0, AIRCO.standen, 16.0, 30.0)
METER = "sensor.buiten"


def setUpModule() -> None:
    logging.disable(logging.CRITICAL)


def tearDownModule() -> None:
    logging.disable(logging.NOTSET)


def opdracht(entiteit="climate.knop", standen=("heat",), gezet_c=20.0, doe=None, vanaf=None):
    gezet = {"standen": list(standen)}
    if gezet_c is not None:
        gezet["doelC"] = gezet_c
    return {"entiteit": entiteit, "gezet": gezet, "doe": doe or {"stand": "heat", "minstensC": 18}, "vanafMs": vanaf, "waarom": "hoofdverwarming"}


def airco_uit(entiteit="climate.airco", vanaf=None):
    return opdracht(entiteit, ("cool",), 23.0, {"stand": "off"}, vanaf)


def airco_aan(entiteit="climate.airco", meter=METER, **meer):
    """Een airco als hoofdverwarming die SunArc uitzette: pas weer aan als het buiten kouder is."""
    return {**opdracht(entiteit, ("off",), None, {"stand": "heat", "doelC": 18}), "buiten": {"entiteit": meter, "onderC": 16}, "blijf": True, **meer}


def oud(o):
    """Dezelfde opdracht in een huis met een oude regeling: niet wachten en niet blijven proberen."""
    return {k: x for k, x in o.items() if k != "blijf"}


def koelde(**meer):
    """Een airco als hoofdverwarming die koelde: eerst uit, en dan wachten op kou."""
    return airco_aan(gezet={"standen": ["cool"], "doelC": 23.0}, anders={"stand": "off"}, **meer)


def hand_airco(vanaf, **meer):
    """Met de hand op 22 graden: op de eindtijd naar 18 als het koud is, en anders uit."""
    return airco_aan(gezet={"standen": ["heat"], "doelC": 22.0}, vanafMs=vanaf, anders={"stand": "off"}, **meer)


def plan(*opdrachten, nr=EERSTE, **meer):
    return {"nr": nr, "opdrachten": list(opdrachten), "open": [], "volledig": True, **meer}


def teken(p, **meer):
    return {"versie": 1, "gezien": "start.plan", "goed": True, "redenen": [], "besluitOudS": 5, "plan": p, "bevestigd": None, "ontvangen": [], "geweigerd": [], **meer}


def nu(coro):
    """Een coroutine die nergens echt op wacht, zonder eigen eventloop."""
    try:
        coro.send(None)
    except StopIteration as klaar:
        return klaar.value
    raise AssertionError("deze coroutine wacht ergens op")


class Huis:
    """Home Assistant en SunArc, nagebootst: de klok, de standen en het antwoord zijn te kiezen."""

    def __init__(self, staat=None):
        self.t = 1000.0
        self.ms = START_MS
        self.dag = "2026-12-08"
        self.standen = {"climate.knop": KNOP, "climate.airco": AIRCO, "switch.stekker": Toestand("on")}
        #: Wat elke buitenmeting nu geeft, in graden Celsius; weg of onleesbaar is None.
        self.buiten = {METER: 20.0}
        #: Wie hier staat, meldt zich niet meer: zijn laatste melding blijft dit kenmerk. Een ander meldt zich elke keer.
        self.hangt = {}
        self.gelezen = []
        self.keer_bewaard = 0
        #: Een antwoord, of een functie die er een geeft. SunArc weg is (None, None).
        self.sunarc = (None, None)
        self.vragen = []
        self.schijf = json.loads(json.dumps(staat)) if staat else None
        self.kan_bewaren = True
        #: Wat SunArc bewaarde, net als vangnet.ndjson.
        self.boek = []
        self.v = Vangnet(self.schijf, self.t)
        self.o = Omgeving(stel=self._stel, lees=lambda e: self.standen.get(e), buiten=self._buiten, bewaar=self._bewaar, slaap=None, mono=lambda: self.t, nu_ms=lambda: self.ms, dag=lambda: self.dag)

    async def _stel(self, vraag):
        self.vragen.append(json.loads(json.dumps(vraag)))
        status, inhoud = self.sunarc(vraag) if callable(self.sunarc) else self.sunarc
        if status == 200 and isinstance(inhoud, dict) and inhoud.get("neemt", True):
            for r in vraag["meekijken"]:
                if r["id"] not in [x["id"] for x in self.boek]:
                    self.boek.append(json.loads(json.dumps(r)))
            inhoud = {**inhoud, "ontvangen": [r["id"] for r in vraag["meekijken"]]}
        return status, inhoud

    def _buiten(self, entiteit):
        self.gelezen.append(entiteit)
        return Meting(self.buiten.get(entiteit), self.hangt.get(entiteit, float(len(self.gelezen))))

    async def _bewaar(self, staat):
        self.keer_bewaard += 1
        if self.kan_bewaren:
            self.schijf = json.loads(json.dumps(staat))
        return self.kan_bewaren

    def ronde(self):
        return nu(vangnet.ronde(self.v, self.o))

    def loop(self, minuten, stap=30):
        """Laat de tijd lopen, met elke halve minuut een ronde."""
        for _ in range(int(minuten * MIN / stap)):
            self.t += stap
            self.ms += stap * 1000
            self.ronde()

    def weer_goed(self, p):
        self.sunarc = (200, teken(p))

    def herstart(self):
        self.t += 5
        self.ms += 5000
        self.v = Vangnet(self.schijf, self.t)

    def alle(self):
        """Elke regel één keer: wat SunArc heeft, en wat nog wacht."""
        ids = {r["id"] for r in self.boek}
        return self.boek + [r for r in self.v._regels if r["id"] not in ids]

    def soorten(self):
        return [r["soort"] for r in self.alle()]


class OpdrachtTest(unittest.TestCase):
    def test_het_plan_van_sunarc_mag(self):
        for o in (
            opdracht(),
            opdracht(doe={"stand": "heat", "doelC": 18}),
            opdracht(doe={"stand": "heat_cool", "doelC": 16}),
            opdracht(doe={"stand": "auto", "minstensC": 18}),
            opdracht(standen=(), doe={"doelC": 19.5}, vanaf=START_MS),
            airco_uit(),
            opdracht("switch.stekker", ("on",), None, {"stand": "off"}),
            opdracht("switch.stekker", ("off",), None, {"stand": "on"}, START_MS),
            airco_aan(),
            airco_aan(meter="weather.huis"),
            hand_airco(START_MS),
            koelde(),
            oud(airco_aan()),
            {**opdracht(), "blijf": True},
        ):
            self.assertTrue(mag(o), o)

    def test_weigert_al_het_andere_ook_als_het_in_het_plan_staat(self):
        for o in (
            None,
            [],
            "climate.knop",
            {},
            opdracht("light.lamp", ("on",), None, {"stand": "off"}),
            opdracht("lock.voordeur", ("locked",), None, {"stand": "off"}),
            opdracht("climate.knop\nswitch.x"),
            opdracht("all"),
            opdracht(doe={"stand": "cool"}),
            opdracht(doe={"stand": "cool", "doelC": 18}),
            opdracht(doe={"stand": "dry"}),
            opdracht(doe={"stand": "on"}),
            opdracht(doe={"stand": "off", "doelC": 18}),
            opdracht(doe={"stand": "heat", "doelC": 18, "minstensC": 18}),
            opdracht(doe={"stand": "heat", "fan_mode": "high"}),
            opdracht(doe={"service": "climate.turn_off"}),
            opdracht(doe={"stand": ["heat"]}),
            opdracht(doe={"doelC": True}),
            opdracht(doe={"doelC": float("nan")}),
            opdracht(doe={"doelC": 10**400}),
            opdracht(doe={"doelC": "18"}),
            opdracht("switch.stekker", ("on",), None, {"stand": "heat"}),
            opdracht("switch.stekker", ("on",), None, {"stand": "on", "doelC": 20}),
            opdracht("switch.stekker", ("on",), None, {"doelC": 20}),
            opdracht(gezet_c=None, standen=()),
            opdracht(gezet_c="20"),
            opdracht(vanaf="straks"),
            airco_aan(meter="switch.buiten"),
            airco_aan(meter="sensor.buiten\nswitch.x"),
            airco_aan(meter=None),
            airco_aan(buiten=None),
            airco_aan(buiten={"entiteit": METER}),
            airco_aan(buiten={"entiteit": METER, "onderC": "16"}),
            airco_aan(buiten={"entiteit": METER, "onderC": True}),
            airco_aan(buiten={"entiteit": METER, "onderC": 16, "boven": 5}),
            # Alleen verwarmen kan van buiten afhangen, en anders kan alleen uit.
            airco_aan(doe={"stand": "off"}),
            airco_aan(doe={"doelC": 18}),
            airco_aan("switch.kachel", doe={"stand": "on"}),
            hand_airco(START_MS, doe={"stand": "off"}),
            oud(airco_aan(doe={"stand": "off"})),
            oud(airco_aan(doe={"doelC": 18})),
            oud(airco_aan("switch.kachel", doe={"stand": "on"})),
            airco_aan(anders={"stand": "cool"}),
            airco_aan(anders={"stand": "heat", "doelC": 30}),
            airco_aan(anders=None),
            {**opdracht(), "anders": {"stand": "off"}},
            # Blijven proberen kan alleen met een verwarming die aan moet.
            {**opdracht(), "blijf": False},
            {**opdracht(), "blijf": "ja"},
            {**opdracht(), "blijf": 1},
            {**airco_uit(), "blijf": True},
            {**opdracht(doe={"doelC": 18}), "blijf": True},
            {**opdracht("switch.kachel", ("off",), None, {"stand": "on"}), "blijf": True},
            {**opdracht(), "gezet": None},
            {**opdracht(), "gezet": {"standen": "heat"}},
            {**opdracht(), "doe": {}},
        ):
            self.assertFalse(mag(o), o)
            self.assertEqual(beoordeel(o, KNOP), "geweigerd")

    def test_doet_alleen_iets_als_het_staat_zoals_sunarc_het_zette(self):
        o = airco_uit()
        self.assertEqual(beoordeel(o, AIRCO), "zou-doen")
        # De bewoner koos iets anders: de stand, of alleen het doel.
        self.assertEqual(beoordeel(o, Toestand("heat", 23.0, AIRCO.standen, 16, 30)), "bewoner")
        self.assertEqual(beoordeel(o, Toestand("cool", 22.0, AIRCO.standen, 16, 30)), "bewoner")
        # Zonder doel is niet te zien of de bewoner iets veranderde.
        self.assertEqual(beoordeel(o, Toestand("cool", None, AIRCO.standen, 16, 30)), "bewoner")
        # Een kleine afronding is geen keuze van de bewoner.
        self.assertEqual(beoordeel(o, Toestand("cool", 23.2, AIRCO.standen, 16, 30)), "zou-doen")
        self.assertEqual(beoordeel(o, Toestand("cool", 23.25, AIRCO.standen, 16, 30)), "bewoner")

    def test_al_goed_gaat_voor_want_dan_hoeft_er_niets(self):
        self.assertEqual(beoordeel(airco_uit(), Toestand("off", 23.0, AIRCO.standen, 16, 30)), "al-goed")
        # Minstens 18: hoger blijft zo, lager niet.
        self.assertEqual(beoordeel(opdracht(), KNOP), "al-goed")
        laag = opdracht(gezet_c=15.0)
        self.assertEqual(beoordeel(laag, Toestand("heat", 15.0, KNOP.standen, 5, 30)), "zou-doen")
        # De bewoner zette hem zelf hoger dan 18: ook goed.
        self.assertEqual(beoordeel(laag, Toestand("heat", 21.0, KNOP.standen, 5, 30)), "al-goed")
        # De bewoner zette hem lager: de bewoner wint.
        self.assertEqual(beoordeel(laag, Toestand("heat", 12.0, KNOP.standen, 5, 30)), "bewoner")

    def test_precies_18_laat_een_onthouden_koeldoel_niet_staan(self):
        uit = opdracht("climate.airco", ("off",), None, {"stand": "heat", "doelC": 18})
        self.assertEqual(beoordeel(uit, Toestand("off", 25.0, AIRCO.standen, 16, 30)), "zou-doen")
        self.assertEqual(beoordeel(uit, Toestand("heat", 25.0, AIRCO.standen, 16, 30)), "bewoner")
        self.assertEqual(beoordeel(uit, Toestand("heat", 18.0, AIRCO.standen, 16, 30)), "al-goed")

    def test_een_lege_lijst_standen_kijkt_alleen_naar_het_doel(self):
        o = opdracht(standen=(), gezet_c=22.0, doe={"doelC": 19.5}, vanaf=START_MS)
        self.assertEqual(beoordeel(o, Toestand("auto", 22.0, ("auto",), 5, 30)), "zou-doen")
        self.assertEqual(beoordeel(o, Toestand("auto", 21.0, ("auto",), 5, 30)), "bewoner")
        self.assertEqual(beoordeel(o, Toestand("auto", 19.5, ("auto",), 5, 30)), "al-goed")

    def test_onbereikbaar_is_geen_keuze_van_de_bewoner(self):
        for t in (None, Toestand("unavailable"), Toestand("unknown")):
            self.assertEqual(beoordeel(airco_uit(), t), "onbereikbaar")

    def test_alleen_wat_het_apparaat_kan_en_binnen_zijn_bereik(self):
        uit = opdracht(standen=("off",), gezet_c=None)
        self.assertEqual(beoordeel(uit, Toestand("off", None, ("off", "heat"), 5, 30)), "zou-doen")
        self.assertEqual(beoordeel(uit, Toestand("off", None, ("off", "auto"), 5, 30)), "geweigerd")
        self.assertEqual(beoordeel(uit, Toestand("off", None, ("off", "heat"), 19, 30)), "geweigerd")
        self.assertEqual(beoordeel(uit, Toestand("off", None, ("off", "heat"), 5, 17)), "geweigerd")
        # Het bereik is niet bekend: dan niet.
        self.assertEqual(beoordeel(uit, Toestand("off", None, ("off", "heat"))), "geweigerd")

    def test_heat_cool_en_auto_alleen_op_iets_dat_niet_kan_koelen(self):
        for stand in ("heat_cool", "auto"):
            o = opdracht("climate.badkamer", ("off",), None, {"stand": stand, "doelC": 16})
            self.assertEqual(beoordeel(o, Toestand("off", 18.0, ("off", stand), 5, 30)), "zou-doen")
            self.assertEqual(beoordeel(o, Toestand("off", 18.0, ("off", stand, "cool"), 5, 30)), "geweigerd")

    def test_een_schakelaar(self):
        o = opdracht("switch.stekker", ("on",), None, {"stand": "off"})
        self.assertEqual(beoordeel(o, Toestand("on")), "zou-doen")
        self.assertEqual(beoordeel(o, Toestand("off")), "al-goed")


class TekenTest(unittest.TestCase):
    def test_bevestigt_een_plan_pas_als_het_op_schijf_staat(self):
        h = Huis()
        h.weer_goed(plan(airco_uit()))
        h.kan_bewaren = False
        pauze = h.ronde()
        self.assertGreaterEqual(pauze, vangnet.PAUZE_FOUT_S)
        h.t += 10
        h.ronde()
        self.assertEqual([v["bevestigd"] for v in h.vragen], [None, None])
        # Niet open laten staan zolang het plan niet bewaard is.
        self.assertEqual(h.vragen[-1]["wachtS"], 0)
        h.kan_bewaren = True
        h.t += 10
        self.assertEqual(h.ronde(), vangnet.PAUZE_S)
        h.t += 1
        h.ronde()
        self.assertEqual(h.vragen[-1]["bevestigd"], EERSTE)
        self.assertEqual(h.vragen[-1]["wachtS"], 30)
        self.assertEqual(h.vragen[-1]["gezien"], "start.plan")

    def test_een_nieuw_plan_dat_niet_bewaard_kan_worden_laat_het_oude_bevestigd(self):
        h = Huis()
        h.weer_goed(plan(airco_uit()))
        h.ronde()
        h.kan_bewaren = False
        h.weer_goed(plan(opdracht(), nr=TWEEDE))
        h.loop(1)
        self.assertEqual(h.vragen[-1]["bevestigd"], EERSTE)
        self.assertEqual(h.schijf["plan"]["nr"], EERSTE)

    def test_na_een_herstart_is_het_plan_van_de_schijf_meteen_bevestigd(self):
        h = Huis()
        h.weer_goed(plan(airco_uit()))
        h.ronde()
        h.herstart()
        h.ronde()
        self.assertEqual(h.vragen[-1]["bevestigd"], EERSTE)

    def test_wacht_altijd_minstens_een_seconde(self):
        for antwoord in ((None, None), (401, None), (404, None), (503, None), (200, None), (200, teken(plan())), (200, teken(plan(), gezien=None)), (200, teken(plan(), goed=False))):
            h = Huis()
            h.sunarc = antwoord
            self.assertGreaterEqual(h.ronde(), 1, antwoord)

    def test_wat_geen_goed_teken_is(self):
        p = plan(airco_uit())
        slecht = {
            "geen antwoord": ((None, None), "geen-antwoord"),
            "SunArc stopt": ((503, None), "geen-antwoord"),
            "tussenstation kan er niet bij": ((502, None), "geen-antwoord"),
            "verkeerde sleutel": ((401, None), "sleutel"),
            "doorgestuurd": ((302, None), "telt-niet"),
            "een oude SunArc": ((404, None), "telt-niet"),
            "een inlogpagina": ((200, None), "telt-niet"),
            "geen object": ((200, ["goed"]), "telt-niet"),
            "SunArc zegt zelf van niet": ((200, teken(p, goed=False, redenen=["besluit-oud"])), "telt-niet"),
            "goed is geen ja": ((200, teken(p, goed="ja")), "telt-niet"),
            "een andere afspraak": ((200, teken(p, versie=2)), "telt-niet"),
            "geen afspraak": ((200, teken(p, versie=True)), "telt-niet"),
            "een oud besluit": ((200, teken(p, besluitOudS=120)), "telt-niet"),
            "geen leeftijd": ((200, teken(p, besluitOudS=None)), "telt-niet"),
            "een leeftijd die niet kan": ((200, teken(p, besluitOudS=-1)), "telt-niet"),
            "geen plan": ((200, teken(None)), "telt-niet"),
            "een onvolledig plan": ((200, teken(plan(airco_uit(), volledig=False))), "telt-niet"),
            "een raar plannummer": ((200, teken(plan(airco_uit(), nr="../../x"))), "telt-niet"),
            "te veel opdrachten": ((200, teken(plan(*[airco_uit(f"climate.a{i}") for i in range(101)]))), "telt-niet"),
        }
        for naam, (antwoord, reden) in slecht.items():
            with self.subTest(naam):
                h = Huis()
                h.weer_goed(p)
                h.ronde()
                h.sunarc = antwoord
                h.loop(16, stap=60)
                self.assertEqual(h.soorten(), ["ingrijpen"])
                self.assertEqual(h.alle()[0]["reden"], reden)
                # Het plan van het laatste goede teken blijft gelden.
                self.assertEqual(h.v.plan_nr, EERSTE)

    def test_zonder_ooit_een_goed_teken_gebeurt_er_niets(self):
        # Een SunArc van voor het vangnet, of een huis zonder regeling.
        h = Huis()
        h.sunarc = (404, None)
        h.loop(60 * 24, stap=60)
        self.assertEqual(h.soorten(), [])
        self.assertIsNone(h.schijf)


class UitvalTest(unittest.TestCase):
    def huis(self, *opdrachten):
        h = Huis()
        h.weer_goed(plan(*(opdrachten or (airco_uit(), opdracht()))))
        h.loop(5)
        return h

    def test_grijpt_na_15_minuten_een_keer_in(self):
        h = self.huis()
        laatst = h.ms
        h.sunarc = (None, None)
        h.loop(14.5)
        self.assertEqual(h.soorten(), [])
        h.loop(0.5)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.loop(13 * 60)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        r = h.v._regels[0]
        self.assertEqual(r["laatstGoedMs"], laatst)
        self.assertEqual(r["opMs"], laatst + 15 * MIN * 1000)
        self.assertEqual((r["reden"], r["plan"]), ("geen-antwoord", EERSTE))
        self.assertEqual(
            r["opdrachten"],
            [
                {"entiteit": "climate.airco", "doe": {"stand": "off"}, "uitkomst": "zou-doen", "stand": "cool", "doelC": 23.0},
                {"entiteit": "climate.knop", "doe": {"stand": "heat", "minstensC": 18}, "uitkomst": "al-goed", "stand": "heat", "doelC": 20.0},
            ],
        )

    def test_een_korte_stilte_telt_niet(self):
        h = self.huis()
        for _ in range(5):
            h.sunarc = (None, None)
            h.loop(14.5)
            h.weer_goed(plan(airco_uit()))
            h.loop(0.5)
        self.assertEqual(h.soorten(), [])

    def test_wat_de_bewoner_tijdens_de_uitval_veranderde_blijft(self):
        h = self.huis()
        h.sunarc = (None, None)
        h.loop(10)
        h.standen["climate.airco"] = Toestand("cool", 21.0, AIRCO.standen, 16, 30)
        h.loop(5)
        self.assertEqual(h.v._regels[0]["opdrachten"][0]["uitkomst"], "bewoner")
        self.assertEqual(h.v._regels[0]["opdrachten"][0]["doelC"], 21.0)

    def test_weigert_een_opdracht_en_doet_de_rest_wel(self):
        h = self.huis(opdracht("light.lamp", ("on",), None, {"stand": "off"}), opdracht(doe={"stand": "cool", "doelC": 16}), airco_uit())
        h.sunarc = (None, None)
        h.loop(15)
        # Een lamp past niet eens in het bestand van SunArc; die staat alleen in het log.
        self.assertEqual([(o["entiteit"], o["uitkomst"], o["doe"]) for o in h.v._regels[0]["opdrachten"]], [("climate.knop", "geweigerd", {"doelC": 16}), ("climate.airco", "zou-doen", {"stand": "off"})])

    def test_na_een_start_van_home_assistant_beginnen_de_15_minuten_opnieuw(self):
        h = self.huis()
        h.sunarc = (None, None)
        h.loop(14)
        h.herstart()
        h.loop(14)
        self.assertEqual(h.soorten(), [])
        h.loop(1)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        # Van voor de start is niet bekend wanneer het laatste goede teken was.
        self.assertIsNone(h.v._regels[0]["laatstGoedMs"])

    def test_een_herstart_halverwege_geeft_geen_tweede_ingreep(self):
        h = self.huis()
        h.sunarc = (None, None)
        h.loop(20)
        h.herstart()
        h.loop(60)
        self.assertEqual(h.soorten(), ["ingrijpen"])

    def test_een_stilstand_van_home_assistant_zelf_is_geen_uitval(self):
        h = self.huis()
        h.sunarc = (None, None)
        h.t += 40 * MIN
        h.ms += 40 * MIN * 1000
        h.ronde()
        self.assertEqual(h.soorten(), [])
        h.loop(14.5)
        self.assertEqual(h.soorten(), [])
        h.loop(0.5)
        self.assertEqual(h.soorten(), ["ingrijpen"])

    def test_een_sprong_van_de_gewone_klok_verandert_niets_aan_de_15_minuten(self):
        h = self.huis()
        h.sunarc = (None, None)
        h.ms += 6 * 3600 * 1000
        h.loop(14.5)
        self.assertEqual(h.soorten(), [])
        h.ms -= 12 * 3600 * 1000
        h.loop(0.5)
        self.assertEqual(h.soorten(), ["ingrijpen"])

    def test_ook_de_langzaamste_rondes_zien_een_uitval(self):
        # Een vraag van 45 seconden en dan de langste pauze.
        h = self.huis()
        h.sunarc = (401, None)
        h.loop(21, stap=105)
        self.assertEqual(h.soorten(), ["ingrijpen"])

    def test_een_onverwachte_fout_is_ook_geen_antwoord(self):
        h = self.huis()

        def stuk(_):
            raise RuntimeError("stuk")

        h.sunarc = stuk
        h.loop(15)
        self.assertEqual(h.soorten(), ["ingrijpen"])

    def test_een_raar_apparaat_houdt_de_rest_niet_tegen(self):
        h = self.huis()

        def lees(e):
            if e == "climate.airco":
                raise ValueError("raar")
            return h.standen[e]

        h.o = Omgeving(**{**h.o.__dict__, "lees": lees})
        h.sunarc = (None, None)
        h.loop(15 + 61)
        self.assertEqual([o["uitkomst"] for o in h.v._regels[0]["opdrachten"]], ["onbereikbaar", "al-goed"])


class EindtijdTest(unittest.TestCase):
    def test_met_de_hand_pas_op_de_eindtijd_en_een_keer(self):
        straks = START_MS + 60 * MIN * 1000
        h = Huis()
        h.weer_goed(plan(airco_uit(), opdracht("switch.stekker", ("on",), None, {"stand": "off"}, straks)))
        h.ronde()
        h.sunarc = (None, None)
        h.loop(59)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        self.assertEqual([o["entiteit"] for o in h.v._regels[0]["opdrachten"]], ["climate.airco"])
        # Een herstart verandert de eindtijd niet, maar eerst moeten de 15 minuten voorbij zijn.
        h.herstart()
        h.loop(14)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.loop(120)
        self.assertEqual(h.soorten(), ["ingrijpen", "eindtijd"])
        self.assertEqual([(o["entiteit"], o["uitkomst"]) for o in h.v._regels[1]["opdrachten"]], [("switch.stekker", "zou-doen")])

    def test_is_de_eindtijd_al_voorbij_dan_gaat_hij_mee_met_ingrijpen(self):
        h = Huis()
        h.weer_goed(plan(opdracht("switch.stekker", ("on",), None, {"stand": "off"}, START_MS + 5 * MIN * 1000)))
        h.ronde()
        h.sunarc = (None, None)
        h.loop(60)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        self.assertEqual(len(h.v._regels[0]["opdrachten"]), 1)

    def test_werkt_sunarc_weer_dan_zet_hij_het_zelf_terug(self):
        h = Huis()
        p = plan(airco_uit(), opdracht("switch.stekker", ("on",), None, {"stand": "off"}, START_MS + 30 * MIN * 1000))
        h.weer_goed(p)
        h.ronde()
        h.sunarc = (None, None)
        h.loop(20)
        h.weer_goed(p)
        h.loop(60)
        self.assertNotIn("eindtijd", h.soorten())


class OnbereikbaarTest(unittest.TestCase):
    def huis(self):
        h = Huis()
        h.weer_goed(plan(airco_uit(), opdracht()))
        h.ronde()
        h.standen["climate.airco"] = Toestand("unavailable")
        h.sunarc = (None, None)
        h.loop(15)
        return h

    def test_probeert_het_een_uur_en_geeft_dan_een_regel(self):
        h = self.huis()
        self.assertEqual(h.soorten(), [])
        h.loop(59)
        self.assertEqual(h.soorten(), [])
        h.loop(1)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        self.assertEqual([o["uitkomst"] for o in h.v._regels[0]["opdrachten"]], ["onbereikbaar", "al-goed"])
        h.loop(120)
        self.assertEqual(h.soorten(), ["ingrijpen"])

    def test_komt_het_terug_dan_telt_wat_er_dan_staat(self):
        for terug, uitkomst in ((AIRCO, "zou-doen"), (Toestand("cool", 19.0, AIRCO.standen, 16, 30), "bewoner"), (Toestand("off", 23.0, AIRCO.standen, 16, 30), "al-goed")):
            with self.subTest(uitkomst):
                h = self.huis()
                op = h.ms
                h.loop(20)
                h.standen["climate.airco"] = terug
                h.loop(0.5)
                self.assertEqual(h.soorten(), ["ingrijpen"])
                r = h.v._regels[0]
                self.assertEqual([o["uitkomst"] for o in r["opdrachten"]], [uitkomst, "al-goed"])
                self.assertEqual(r["opdrachten"][0]["stand"], terug.stand)
                # Het moment van ingrijpen blijft het moment van ingrijpen.
                self.assertEqual(r["opMs"], op)

    def test_een_open_regel_overleeft_een_herstart(self):
        h = self.huis()
        h.herstart()
        h.standen["climate.airco"] = AIRCO
        h.loop(0.5)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        self.assertEqual(h.v._regels[0]["opdrachten"][0]["uitkomst"], "zou-doen")

    def test_bij_hervatten_stopt_het_proberen(self):
        h = self.huis()
        h.weer_goed(plan(airco_uit(), opdracht()))
        h.loop(11)
        self.assertEqual(h.soorten(), ["ingrijpen", "hervatten"])
        h.standen["climate.airco"] = AIRCO
        h.loop(5)
        self.assertEqual(h.boek[0]["opdrachten"][0]["uitkomst"], "onbereikbaar")


class HervattenTest(unittest.TestCase):
    P = plan(airco_uit())

    def uitval(self, h, minuten=16):
        h.sunarc = (None, None)
        h.loop(minuten)
        h.weer_goed(self.P)

    def huis(self):
        h = Huis()
        h.weer_goed(self.P)
        h.loop(1)
        return h

    def test_na_10_minuten_alleen_goede_tekens(self):
        h = self.huis()
        self.uitval(h)
        h.loop(10)
        self.assertFalse(h.v.zou_regelen)
        h.loop(0.5)
        self.assertTrue(h.v.zou_regelen)
        self.assertEqual(h.soorten(), ["ingrijpen", "hervatten"])

    def test_een_slecht_teken_ertussen_begint_de_10_minuten_opnieuw(self):
        h = self.huis()
        self.uitval(h)
        for slecht in ((None, None), (200, teken(self.P, goed=False)), (401, None)):
            h.loop(9)
            h.sunarc = slecht
            h.loop(0.5)
            h.weer_goed(self.P)
        h.loop(10)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.loop(0.5)
        self.assertEqual(h.soorten(), ["ingrijpen", "hervatten"])

    def test_een_herstart_ertussen_begint_ook_opnieuw(self):
        h = self.huis()
        self.uitval(h)
        h.loop(9)
        h.herstart()
        h.loop(10)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.loop(0.5)
        self.assertEqual(h.soorten(), ["ingrijpen", "hervatten"])

    def test_hooguit_twee_keer_per_dag_en_daarna_ziet_het_elke_uitval_nog(self):
        h = self.huis()
        for _ in range(3):
            self.uitval(h)
            h.loop(11)
        self.assertEqual(h.soorten(), ["ingrijpen", "hervatten"] * 2 + ["ingrijpen", "niet-hervatten"])
        # Een herstart vergeet de teller niet.
        h.herstart()
        self.uitval(h)
        h.loop(11)
        self.assertEqual(h.soorten()[-2:], ["ingrijpen", "niet-hervatten"])
        # De volgende dag in het huis mag het weer.
        h.dag = "2026-12-09"
        self.uitval(h)
        h.loop(11)
        self.assertEqual(h.soorten()[-2:], ["ingrijpen", "hervatten"])

    def test_een_tweede_uitval_voor_het_hervatten_raakt_het_klimaat_niet_aan(self):
        # De oude regeling stuurt het klimaat dan. Een schakelaar kan wel van SunArc zijn.
        h = self.huis()
        self.P = plan(
            airco_uit(),
            opdracht("climate.knop", ("heat",), 20.0, {"stand": "off"}, START_MS),
            opdracht("switch.stekker", ("on",), None, {"stand": "off"}),
        )
        self.uitval(h)
        h.loop(5)
        self.uitval(h)
        self.assertEqual(h.soorten(), ["ingrijpen", "ingrijpen"])
        self.assertEqual([[o["entiteit"] for o in r["opdrachten"]] for r in h.alle()], [["climate.airco"], ["climate.knop", "switch.stekker"]])


class GradenTest(unittest.TestCase):
    def test_rekent_fahrenheit_om_en_leest_een_getal_als_tekst(self):
        for waarde, eenheid, c in (
            ("15.9", "°C", 15.9),
            (15.9, None, 15.9),
            ("60.8", "°F", 16.0),
            (60.7, "°F", 15.94),
            (32, "°F", 0.0),
            ("0.0", "°C", 0.0),
            ("-12.5", "°C", -12.5),
        ):
            self.assertEqual(vangnet.graden(waarde, eenheid), c, (waarde, eenheid))

    def test_wat_geen_temperatuur_is_telt_niet(self):
        for waarde, eenheid in (
            ("unavailable", "°C"),
            ("unknown", "°C"),
            ("", "°C"),
            ("koud", "°C"),
            (None, "°C"),
            (True, "°C"),
            ("nan", "°C"),
            ("inf", "°C"),
            (10**400, "°C"),
            ([5], "°C"),
            ("5", "K"),
            ("5", "%"),
            ("5", 5),
            ("-127", "°C"),
            ("85", "°C"),
        ):
            self.assertIsNone(vangnet.graden(waarde, eenheid), (waarde, eenheid))


class BuitenTest(unittest.TestCase):
    """Een airco als hoofdverwarming wacht op kou (keuzes van Ricardo, besluit 363)."""

    def huis(self, *opdrachten, buiten=20.0, minuten=5):
        h = Huis()
        h.standen["climate.airco"] = AIRCO_UIT
        h.buiten[METER] = buiten
        h.weer_goed(plan(*(opdrachten or (airco_aan(),))))
        h.loop(minuten)
        return h

    def uitval(self, *opdrachten, buiten=20.0):
        """Een huis waar het vangnet net ingreep."""
        h = self.huis(*opdrachten, buiten=buiten)
        h.sunarc = (None, None)
        h.loop(15)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        return h

    def laatste(self, h):
        (o,) = h.alle()[-1]["opdrachten"]
        return o["uitkomst"], o["buiten"]["waarom"], o["buiten"]["c"]

    # ---- koud of niet

    def test_is_het_al_koud_dan_gaat_hij_meteen_aan(self):
        h = self.uitval(buiten=5.0)
        self.assertEqual(
            h.alle()[0]["opdrachten"],
            [{"entiteit": "climate.airco", "doe": {"stand": "heat", "doelC": 18}, "uitkomst": "zou-doen", "stand": "off", "doelC": 25.0, "buiten": {"c": 5.0, "waarom": "koud"}}],
        )
        h.loop(120)
        self.assertEqual(h.soorten(), ["ingrijpen"])

    def test_wordt_het_dagen_later_kouder_dan_gaat_hij_dan_aan(self):
        h = self.uitval()
        self.assertEqual(self.laatste(h), ("wacht", "wacht", 20.0))
        h.loop(3 * 24 * 60)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.buiten[METER] = 12.0
        h.ronde()
        h.loop(9.5)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.loop(0.5)
        self.assertEqual(h.soorten(), ["ingrijpen", "later"])
        self.assertEqual(self.laatste(h), ("zou-doen", "koud", 12.0))
        r = h.alle()[-1]
        self.assertEqual((r["opMs"], r["plan"], r["reden"]), (h.ms, EERSTE, "geen-antwoord"))
        self.assertEqual(r["opdrachten"][0]["doe"], {"stand": "heat", "doelC": 18})
        h.loop(24 * 60)
        self.assertEqual(h.soorten(), ["ingrijpen", "later"])

    def test_precies_16_graden_is_niet_koud(self):
        h = self.uitval(buiten=16.0)
        h.loop(120)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.buiten[METER] = 15.99
        h.loop(11)
        self.assertEqual(self.laatste(h), ("zou-doen", "koud", 15.99))

    def test_kou_van_voor_het_ingrijpen_telt_mee(self):
        for voor, waarom in ((9, "wacht"), (10, "koud")):
            with self.subTest(voor):
                h = self.huis()
                h.sunarc = (None, None)
                h.loop(15 - voor - 0.5)
                h.buiten[METER] = 5.0
                h.loop(voor + 0.5)
                self.assertEqual(h.soorten(), ["ingrijpen"])
                self.assertEqual(self.laatste(h)[1], waarom)

    def test_even_warmer_begint_de_10_minuten_opnieuw(self):
        h = self.uitval()
        for _ in range(4):
            h.buiten[METER] = 10.0
            h.loop(9.5)
            h.buiten[METER] = 16.0
            h.loop(0.5)
        self.assertEqual(h.soorten(), ["ingrijpen"])

    def test_stond_home_assistant_stil_dan_beginnen_de_tijden_opnieuw(self):
        h = self.uitval()
        h.buiten[METER] = 10.0
        h.loop(8)
        h.t += 10 * MIN
        h.ms += 10 * MIN * 1000
        h.ronde()
        h.loop(9.5)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.loop(0.5)
        self.assertEqual(h.soorten(), ["ingrijpen", "later"])

    # ---- storingen

    def test_een_paar_minuten_precies_nul_telt_niet(self):
        h = self.uitval()
        for _ in range(5):
            h.buiten[METER] = 0.0
            h.loop(8)
            h.buiten[METER] = 20.0
            h.loop(2)
        # Ook een andere rare waarde die kort duurt, telt niet.
        h.buiten[METER] = -8.0
        h.loop(8)
        h.buiten[METER] = 20.0
        h.loop(30)
        self.assertEqual(h.soorten(), ["ingrijpen"])

    def test_blijft_hij_op_nul_hangen_dan_is_dat_een_meting_die_weg_is(self):
        h = self.uitval()
        h.buiten[METER] = 0.0
        h.loop(60)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.loop(0.5)
        self.assertEqual(self.laatste(h), ("zou-doen", "meting-weg", 20.0))

    def test_valt_hij_van_nul_weg_dan_was_de_laatste_meting_nog_warm(self):
        h = self.uitval()
        h.buiten[METER] = 0.0
        h.loop(5)
        h.buiten[METER] = None
        h.loop(55)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.loop(0.5)
        self.assertEqual(self.laatste(h)[1], "meting-weg")

    def test_nul_is_wel_een_meting_als_het_al_koud_was(self):
        h = self.uitval()
        h.buiten[METER] = 1.0
        h.loop(5)
        h.buiten[METER] = 0.0
        h.loop(5.5)
        self.assertEqual(self.laatste(h), ("zou-doen", "koud", 0.0))

    # ---- geen meting

    def test_valt_een_warme_meting_weg_dan_na_een_uur(self):
        h = self.uitval()
        h.buiten[METER] = None
        h.ronde()
        h.loop(59.5)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.loop(0.5)
        self.assertEqual(self.laatste(h), ("zou-doen", "meting-weg", 20.0))

    def test_komt_de_meting_binnen_het_uur_terug_dan_begint_het_uur_opnieuw(self):
        h = self.uitval()
        for _ in range(3):
            h.buiten[METER] = None
            h.loop(59)
            h.buiten[METER] = 18.0
            h.loop(0.5)
        self.assertEqual(h.soorten(), ["ingrijpen"])

    def test_was_de_laatste_meting_al_koud_dan_niet_wachten_op_het_uur(self):
        h = self.uitval()
        h.buiten[METER] = 14.0
        h.loop(3)
        h.buiten[METER] = None
        h.loop(7)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.loop(0.5)
        self.assertEqual(self.laatste(h), ("zou-doen", "koud", 14.0))

    def test_was_er_nooit_een_meting_dan_gaat_hij_aan(self):
        self.assertEqual(self.laatste(self.uitval(buiten=None)), ("zou-doen", "onbekend", None))

    def test_zonder_voorwaarde_hangt_er_niets_van_buiten_af(self):
        h = self.uitval({k: x for k, x in airco_aan().items() if k != "buiten"}, buiten=30.0)
        self.assertEqual(h.alle()[0]["opdrachten"][0]["uitkomst"], "zou-doen")
        self.assertNotIn("buiten", h.alle()[0]["opdrachten"][0])
        self.assertEqual(h.gelezen, [])

    def test_een_fout_bij_het_lezen_is_geen_meting(self):
        h = self.uitval()

        def stuk(_):
            raise ValueError("raar")

        h.o = Omgeving(**{**h.o.__dict__, "buiten": stuk})
        h.loop(61)
        self.assertEqual(self.laatste(h)[1], "meting-weg")

    def test_leest_alleen_de_meting_uit_het_plan_en_nooit_iets_anders(self):
        h = self.huis(airco_aan(), airco_aan("climate.boven", "weather.huis"), airco_aan("climate.raar", "lock.voordeur"))
        h.standen["climate.boven"] = h.standen["climate.raar"] = AIRCO_UIT
        h.sunarc = (None, None)
        h.loop(15)
        self.assertEqual(set(h.gelezen), {METER, "weather.huis"})
        self.assertEqual([(o["entiteit"], o["uitkomst"]) for o in h.alle()[0]["opdrachten"]][-1], ("climate.raar", "geweigerd"))

    def test_twee_airco_s_op_dezelfde_meting_gaan_samen(self):
        h = self.huis(airco_aan(), airco_aan("climate.boven"))
        h.standen["climate.boven"] = AIRCO_UIT
        h.sunarc = (None, None)
        h.loop(15)
        h.buiten[METER] = 3.0
        h.loop(30)
        self.assertEqual(h.soorten(), ["ingrijpen", "later"])
        self.assertEqual([o["entiteit"] for o in h.alle()[-1]["opdrachten"]], ["climate.airco", "climate.boven"])

    # ---- een meter die hangt

    def hangend(self, buiten=20.0):
        """Het vangnet wacht, en de meter meldde zich net voor het laatst."""
        h = self.uitval(buiten=buiten)
        h.hangt[METER] = -1.0
        h.ronde()
        return h

    def test_meldt_de_meter_zich_6_uur_niet_dan_is_de_meting_weg_en_na_7_uur_gaat_de_airco_aan(self):
        h = self.hangend()
        h.loop(7 * 60 - 0.5)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.loop(0.5)
        self.assertEqual(h.soorten(), ["ingrijpen", "later"])
        self.assertEqual(self.laatste(h), ("zou-doen", "meting-weg", 20.0))

    def test_net_onder_6_uur_telt_de_meting_nog_en_precies_op_6_uur_niet_meer(self):
        for onder, c in ((0.5, 4.0), (0, 20.0)):
            # Een andere waarde met dezelfde melding kan niet echt, maar laat zien of de waarde nog telt.
            with self.subTest(onder):
                h = self.hangend()
                h.loop(6 * 60 - onder - 0.5)
                h.buiten[METER] = 4.0
                h.loop(0.5)
                (b,) = h.v.staat()["buiten"]
                self.assertEqual(b["c"], c)

    def test_een_melding_met_dezelfde_waarde_begint_de_6_uur_opnieuw(self):
        h = self.hangend()
        for n in range(4):
            h.loop(5.9 * 60, stap=60)
            h.hangt[METER] = float(-2 - n)
            h.ronde()
        self.assertEqual(h.soorten(), ["ingrijpen"])
        # Ook tijdens het uur erna.
        h.loop(6.9 * 60, stap=60)
        h.hangt[METER] = -9.0
        h.ronde()
        h.loop(6.9 * 60, stap=60)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.loop(7)
        self.assertEqual(self.laatste(h)[1], "meting-weg")

    def test_een_andere_waarde_begint_de_6_uur_opnieuw_en_telt_meteen(self):
        h = self.hangend()
        h.loop(6.5 * 60)
        h.hangt[METER], h.buiten[METER] = -2.0, 18.0
        h.ronde()
        h.loop(6.9 * 60)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.hangt[METER], h.buiten[METER] = -3.0, 9.0
        h.ronde()
        h.loop(10)
        self.assertEqual(self.laatste(h), ("zou-doen", "koud", 9.0))

    def test_een_koude_waarde_die_hangt_wacht_niet_op_het_uur(self):
        h = self.hangend()
        h.hangt[METER], h.buiten[METER] = -2.0, 8.0
        h.ronde()
        h.loop(9.5)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.loop(0.5)
        self.assertEqual(self.laatste(h), ("zou-doen", "koud", 8.0))

        # Ook niet als de airco pas na de 6 uur weer bereikbaar is.
        h = self.hangend()
        h.hangt[METER], h.buiten[METER] = -2.0, 8.0
        h.standen["climate.airco"] = Toestand("unavailable")
        h.loop(6.2 * 60)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.standen["climate.airco"] = AIRCO_UIT
        h.loop(0.5)
        self.assertEqual(self.laatste(h), ("zou-doen", "koud", 8.0))

    def test_hing_de_meter_al_voor_de_uitval_dan_telt_die_tijd_mee(self):
        h = self.huis()
        h.hangt[METER] = -1.0
        h.loop(7.5 * 60)
        h.sunarc = (None, None)
        h.loop(15)
        self.assertEqual((h.soorten(), self.laatste(h)), (["ingrijpen"], ("zou-doen", "meting-weg", 20.0)))

    def test_een_herstart_begint_de_6_uur_en_het_uur_opnieuw(self):
        # Home Assistant zet elke stand dan opnieuw, en dat ziet er ook uit als een melding.
        for voor in (5.9, 6.9):
            for melding in (-1.0, -2.0):
                with self.subTest(f"{voor} {melding}"):
                    h = self.hangend()
                    h.loop(voor * 60)
                    h.herstart()
                    h.hangt[METER] = melding
                    h.ronde()
                    h.loop(7 * 60 - 0.5)
                    self.assertEqual(h.soorten(), ["ingrijpen"])
                    h.loop(0.5)
                    self.assertEqual(self.laatste(h), ("zou-doen", "meting-weg", 20.0))

    def test_een_stilstand_van_home_assistant_begint_de_6_uur_ook_opnieuw(self):
        h = self.hangend()
        h.loop(5.9 * 60)
        h.t += 10 * MIN
        h.ms += 10 * MIN * 1000
        h.ronde()
        h.loop(7 * 60 - 0.5)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.loop(0.5)
        self.assertEqual(h.soorten(), ["ingrijpen", "later"])

    def test_een_klok_die_verspringt_maakt_een_meter_niet_hangend_of_vers(self):
        for sprong in (48, -48):
            with self.subTest(sprong):
                # De meter meldt zich gewoon, ook met een tijd die ineens veel eerder of later is.
                h = self.uitval()
                for n in range(8):
                    h.hangt[METER] = h.ms / 1000
                    h.ronde()
                    h.loop(60)
                    h.ms += (sprong if n == 3 else 0) * 3600 * 1000
                self.assertEqual(h.soorten(), ["ingrijpen"])
                # En een meter die hangt, blijft hangen.
                h = self.hangend()
                h.loop(3 * 60)
                h.ms += sprong * 3600 * 1000
                h.loop(4 * 60 - 0.5)
                self.assertEqual(h.soorten(), ["ingrijpen"])
                h.loop(0.5)
                self.assertEqual(self.laatste(h)[1], "meting-weg")

    def test_met_een_oude_regeling_telt_een_meter_die_hangt_ook_als_weg(self):
        h = self.huis(oud(airco_aan()))
        h.hangt[METER] = -1.0
        h.loop(7.5 * 60)
        h.sunarc = (None, None)
        h.loop(15)
        self.assertEqual(self.laatste(h), ("zou-doen", "meting-weg", 20.0))

    # ---- de bewoner en het apparaat

    def test_verandert_de_bewoner_iets_tijdens_het_wachten_dan_blijft_dat_zo(self):
        for nieuw, uitkomst in ((Toestand("cool", 23.0, AIRCO.standen, 16, 30), "bewoner"), (Toestand("heat", 18.0, AIRCO.standen, 16, 30), "al-goed")):
            with self.subTest(uitkomst):
                h = self.uitval()
                h.loop(90)
                h.standen["climate.airco"] = nieuw
                h.loop(0.5)
                self.assertEqual(self.laatste(h), (uitkomst, "wacht", 20.0))
                # Ook als hij hem later weer uitzet: het blijft zijn keuze.
                h.standen["climate.airco"] = AIRCO_UIT
                h.buiten[METER] = 0.5
                h.loop(120)
                self.assertEqual(h.soorten(), ["ingrijpen", "later"])

    def test_had_de_bewoner_al_iets_veranderd_dan_wacht_er_niets(self):
        h = self.huis()
        h.standen["climate.airco"] = AIRCO_HAND
        h.sunarc = (None, None)
        h.loop(15)
        self.assertEqual(self.laatste(h)[0], "bewoner")
        h.standen["climate.airco"] = AIRCO_UIT
        h.buiten[METER] = 2.0
        h.loop(120)
        self.assertEqual(h.soorten(), ["ingrijpen"])

    def test_kijkt_vlak_voor_het_aanzetten_opnieuw(self):
        h = self.uitval()
        h.buiten[METER] = 5.0
        h.ronde()
        h.loop(9.5)
        h.standen["climate.airco"] = AIRCO_HAND
        h.loop(0.5)
        self.assertEqual(self.laatste(h), ("bewoner", "koud", 5.0))

    def test_wachten_vervalt_niet_na_een_uur_ook_niet_als_de_airco_weg_is(self):
        for al_weg in (True, False):
            with self.subTest(al_weg):
                h = self.huis()
                if al_weg:
                    h.standen["climate.airco"] = Toestand("unavailable")
                h.sunarc = (None, None)
                h.loop(15)
                self.assertEqual(self.laatste(h)[0], "wacht")
                h.standen["climate.airco"] = Toestand("unavailable")
                h.loop(180)
                h.buiten[METER] = 5.0
                h.loop(180)
                self.assertEqual(h.soorten(), ["ingrijpen"])
                h.standen["climate.airco"] = AIRCO_UIT
                h.loop(0.5)
                self.assertEqual(self.laatste(h), ("zou-doen", "koud", 5.0))

    def test_kan_hij_niet_verwarmen_dan_wordt_dat_geweigerd_als_het_zover_is(self):
        h = self.uitval()
        h.standen["climate.airco"] = Toestand("off", 25.0, ("off", "cool"), 16, 30)
        h.loop(60)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.buiten[METER] = 5.0
        h.loop(11)
        self.assertEqual(self.laatste(h)[0], "geweigerd")

    def test_is_hij_koud_maar_onbereikbaar_dan_blijft_het_vangnet_proberen(self):
        h = self.huis(buiten=5.0)
        h.standen["climate.airco"] = Toestand("unavailable")
        h.sunarc = (None, None)
        h.loop(15)
        self.assertEqual(self.laatste(h), ("onbereikbaar", "koud", 5.0))
        h.loop(300)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        # Is het intussen weer te warm, dan wacht hij eerst op kou.
        h.buiten[METER] = 19.0
        h.loop(5)
        h.standen["climate.airco"] = AIRCO_UIT
        h.loop(60)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.buiten[METER] = 5.0
        h.loop(11)
        self.assertEqual(h.soorten(), ["ingrijpen", "later"])
        self.assertEqual(self.laatste(h), ("zou-doen", "koud", 5.0))

    # ---- hervatten, een tweede uitval en een nieuw plan

    def test_vervalt_als_sunarc_hervat(self):
        h = self.uitval()
        h.weer_goed(plan(airco_aan()))
        h.loop(11)
        self.assertEqual(h.soorten(), ["ingrijpen", "hervatten"])
        self.assertEqual((h.schijf["wacht"], h.schijf["buiten"]), ([], []))
        h.buiten[METER] = 2.0
        h.loop(60)
        self.assertEqual(h.soorten(), ["ingrijpen", "hervatten"])

    def test_ook_bij_niet_hervatten(self):
        h = self.uitval()
        for _ in range(2):
            h.weer_goed(plan(airco_aan()))
            h.loop(11)
            h.sunarc = (None, None)
            h.loop(16)
        h.weer_goed(plan(airco_aan()))
        h.loop(11)
        self.assertEqual(h.soorten()[-1], "niet-hervatten")
        h.buiten[METER] = 2.0
        h.loop(60)
        self.assertEqual(h.soorten()[-1], "niet-hervatten")

    def test_een_tweede_uitval_voor_het_hervatten_laat_hem_wachten_en_geeft_hem_niet_dubbel(self):
        h = self.uitval()
        h.weer_goed(plan(airco_aan()))
        h.loop(5)
        h.sunarc = (None, None)
        h.loop(16)
        self.assertEqual([(r["soort"], len(r["opdrachten"])) for r in h.alle()], [("ingrijpen", 1), ("ingrijpen", 0)])
        h.buiten[METER] = 2.0
        h.loop(60)
        self.assertEqual(h.soorten(), ["ingrijpen", "ingrijpen", "later"])

    def test_een_nieuw_plan_voor_het_hervatten_telt_zoals_bij_vakantie(self):
        h = self.uitval()
        h.weer_goed(plan(airco_aan(doe={"stand": "heat", "doelC": 16}, meter="weather.huis"), nr=TWEEDE))
        h.buiten["weather.huis"] = 19.0
        h.loop(5)
        self.assertEqual(h.schijf["wacht"][0]["opdracht"]["doe"], {"stand": "heat", "doelC": 16})
        h.sunarc = (None, None)
        h.buiten["weather.huis"] = 3.0
        h.loop(14)
        self.assertEqual(h.soorten(), ["ingrijpen", "later"])
        self.assertEqual(h.alle()[-1]["opdrachten"][0]["doe"], {"stand": "heat", "doelC": 16})

    def test_een_andere_meting_die_nog_niets_gaf_is_niet_meteen_onbekend(self):
        h = self.uitval()
        h.weer_goed(plan(airco_aan(meter="weather.huis"), nr=TWEEDE))
        h.loop(1)
        h.sunarc = (None, None)
        h.loop(9)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.loop(1)
        self.assertEqual(self.laatste(h), ("zou-doen", "onbekend", None))

    def test_staat_hij_niet_in_het_nieuwe_plan_dan_blijft_hij_wachten(self):
        # Na een lange stilte begint de boekhouding van SunArc leeg.
        h = self.uitval()
        h.weer_goed(plan(nr=TWEEDE))
        h.loop(5)
        h.sunarc = (None, None)
        h.buiten[METER] = 3.0
        h.loop(11)
        self.assertEqual(h.soorten(), ["ingrijpen", "later"])

    # ---- een herstart

    def test_wachten_overleeft_een_herstart_en_de_10_minuten_beginnen_opnieuw(self):
        h = self.uitval()
        h.buiten[METER] = 5.0
        h.loop(9)
        h.herstart()
        h.ronde()
        h.loop(9.5)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.loop(0.5)
        self.assertEqual(h.soorten(), ["ingrijpen", "later"])

    def test_na_een_herstart_is_een_meter_die_nog_niet_geladen_is_niet_onbekend(self):
        h = self.uitval()
        h.buiten[METER] = None
        h.herstart()
        h.loop(59.5)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.buiten[METER] = 21.0
        h.loop(120)
        self.assertEqual(h.soorten(), ["ingrijpen"])

    def test_na_een_herstart_weet_hij_nog_of_het_warm_of_koud_was(self):
        h = self.uitval()
        h.buiten[METER] = None
        h.herstart()
        h.ronde()
        h.loop(59.5)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.loop(0.5)
        self.assertEqual(self.laatste(h), ("zou-doen", "meting-weg", 20.0))

        # De airco was weg toen het koud werd, en daarna valt ook de meter weg.
        h = self.uitval()
        h.standen["climate.airco"] = Toestand("unavailable")
        h.buiten[METER] = 4.0
        h.loop(12)
        h.buiten[METER] = None
        h.standen["climate.airco"] = AIRCO_UIT
        h.herstart()
        h.ronde()
        h.loop(9.5)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.loop(0.5)
        self.assertEqual(self.laatste(h), ("zou-doen", "koud", 4.0))

    def test_een_kapotte_lijst_met_wachtende_opdrachten_is_leeg(self):
        goed = {"opdracht": airco_aan(), "uit": False}
        kapot = [5, {}, {"opdracht": airco_aan()}, {"opdracht": opdracht(), "uit": False}, {"opdracht": airco_aan(meter="lock.x"), "uit": False}, {"opdracht": oud(airco_aan()), "uit": False}, {"opdracht": airco_aan(), "uit": "nee"}]
        staat = {"versie": 1, "wacht": [*kapot, goed], "buiten": [5, {}, {"entiteit": METER, "onderC": 16}, {"entiteit": METER, "onderC": "x", "c": 5}, {"entiteit": METER, "onderC": 16, "c": True}]}
        v = Vangnet(staat, 0)
        self.assertEqual((v.staat()["wacht"], v.staat()["buiten"]), ([goed], []))
        self.assertEqual(Vangnet({"versie": 1, "wacht": 5, "buiten": "x"}, 0).staat()["wacht"], [])

    def test_schrijft_niet_bij_elke_meting_naar_schijf(self):
        h = self.uitval()
        h.loop(1)
        voor = h.keer_bewaard
        for n in range(600):
            h.buiten[METER] = 17.0 + (n % 50) / 10
            h.loop(0.5)
        self.assertEqual(h.keer_bewaard, voor)
        # Schommelt het om 16 graden, dan hooguit eens per 10 minuten.
        for n in range(600):
            h.buiten[METER] = 15.9 if n % 2 else 16.1
            h.loop(0.5)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        self.assertLessEqual(h.keer_bewaard - voor, 31)

    # ---- met de hand, met een eindtijd

    def hand(self, buiten, stand=AIRCO_HAND, **meer):
        """Met de hand tot een uur na de start, en SunArc valt uit."""
        h = Huis()
        h.standen["climate.airco"] = stand
        h.buiten[METER] = buiten
        h.weer_goed(plan(hand_airco(START_MS + 60 * MIN * 1000, **meer)))
        h.ronde()
        h.sunarc = (None, None)
        h.loop(59)
        self.assertEqual([(r["soort"], r["opdrachten"]) for r in h.alle()], [("ingrijpen", [])])
        return h

    def test_is_het_koud_op_de_eindtijd_dan_naar_18(self):
        h = self.hand(5.0)
        h.loop(2)
        self.assertEqual(h.soorten(), ["ingrijpen", "eindtijd"])
        self.assertEqual(self.laatste(h), ("zou-doen", "koud", 5.0))
        self.assertEqual(h.alle()[-1]["opdrachten"][0]["doe"], {"stand": "heat", "doelC": 18})
        h.loop(120)
        self.assertEqual(h.soorten(), ["ingrijpen", "eindtijd"])

    def test_is_het_warm_dan_uit_en_wordt_het_later_koud_dan_alsnog_naar_18(self):
        # Na de overstap staat hij dan echt uit. Tijdens het meekijken kan hij nog staan zoals hij was.
        for daarna in (AIRCO_HAND, AIRCO_UIT):
            with self.subTest(daarna.stand):
                h = self.hand(20.0)
                h.loop(2)
                self.assertEqual(h.soorten(), ["ingrijpen", "eindtijd"])
                self.assertEqual(h.alle()[-1]["opdrachten"], [{"entiteit": "climate.airco", "doe": {"stand": "off"}, "uitkomst": "zou-doen", "stand": "heat", "doelC": 22.0, "buiten": {"c": 20.0, "waarom": "wacht"}}])
                h.standen["climate.airco"] = daarna
                h.loop(300)
                self.assertEqual(h.soorten(), ["ingrijpen", "eindtijd"])
                h.buiten[METER] = 4.0
                h.loop(11)
                self.assertEqual(self.laatste(h), ("zou-doen", "koud", 4.0))
                self.assertEqual(h.alle()[-1]["opdrachten"][0]["doe"], {"stand": "heat", "doelC": 18})

    def test_zette_de_bewoner_hem_zelf_al_uit_dan_gaat_hij_niet_meer_aan(self):
        h = self.hand(20.0)
        h.standen["climate.airco"] = AIRCO_UIT
        h.loop(2)
        self.assertEqual(self.laatste(h)[0], "al-goed")
        h.buiten[METER] = 1.0
        h.loop(120)
        self.assertEqual(h.soorten(), ["ingrijpen", "eindtijd"])

    def test_is_hij_op_de_eindtijd_onbereikbaar_dan_telt_wat_er_dan_nodig_is(self):
        for buiten, doe in ((4.0, {"stand": "heat", "doelC": 18}), (20.0, {"stand": "off"})):
            with self.subTest(buiten):
                h = self.hand(20.0)
                h.standen["climate.airco"] = Toestand("unavailable")
                h.loop(2)
                self.assertEqual(h.soorten(), ["ingrijpen", "eindtijd"])
                self.assertEqual(self.laatste(h)[0], "onbereikbaar")
                h.loop(180)
                h.buiten[METER] = buiten
                h.loop(30)
                self.assertEqual(h.soorten(), ["ingrijpen", "eindtijd"])
                h.standen["climate.airco"] = AIRCO_HAND
                h.loop(30)
                self.assertEqual(h.soorten(), ["ingrijpen", "eindtijd", "later"])
                self.assertEqual((self.laatste(h)[0], h.alle()[-1]["opdrachten"][0]["doe"]), ("zou-doen", doe))
                self.assertEqual(len(h.v.staat()["wacht"]), 0 if buiten < 16 else 1)

    def test_komt_hij_terug_dan_telt_uit_alleen_als_het_vangnet_dat_deed(self):
        for terug, uitkomsten in ((AIRCO_HAND, ["onbereikbaar", "zou-doen", "zou-doen"]), (AIRCO_UIT, ["onbereikbaar", "al-goed"])):
            with self.subTest(terug.stand):
                h = self.hand(20.0)
                h.standen["climate.airco"] = Toestand("unavailable")
                h.loop(10)
                h.standen["climate.airco"] = terug
                h.loop(1)
                h.herstart()
                h.standen["climate.airco"] = AIRCO_UIT
                h.buiten[METER] = 4.0
                h.loop(30)
                self.assertEqual([r["opdrachten"][0]["uitkomst"] for r in h.alle() if r["opdrachten"]], uitkomsten)

    def test_de_eindtijd_overleeft_een_herstart_en_het_wachten_daarna_ook(self):
        h = self.hand(20.0)
        h.herstart()
        h.loop(20)
        self.assertEqual(h.soorten(), ["ingrijpen", "eindtijd"])
        h.standen["climate.airco"] = AIRCO_UIT
        h.herstart()
        h.loop(60)
        self.assertEqual(h.soorten(), ["ingrijpen", "eindtijd"])
        h.buiten[METER] = 4.0
        h.loop(11)
        self.assertEqual(h.soorten(), ["ingrijpen", "eindtijd", "later"])

    def test_dezelfde_eindtijd_in_een_tweede_uitval_vervangt_wat_wachtte(self):
        h = self.hand(20.0)
        h.loop(2)
        h.weer_goed(h.schijf["plan"])
        h.loop(5)
        h.sunarc = (None, None)
        h.loop(16)
        self.assertEqual(h.soorten(), ["ingrijpen", "eindtijd", "ingrijpen"])
        self.assertEqual(len(h.v.staat()["wacht"]), 1)
        h.buiten[METER] = 4.0
        h.loop(60)
        self.assertEqual(h.soorten(), ["ingrijpen", "eindtijd", "ingrijpen", "later"])
        self.assertEqual(len(h.alle()[-1]["opdrachten"]), 1)


    # ---- na koelen

    def koelen(self, buiten, stand=AIRCO, o=None):
        h = self.huis(o or koelde(), buiten=buiten)
        h.standen["climate.airco"] = stand
        h.sunarc = (None, None)
        h.loop(15)
        return h

    def test_koelde_hij_dan_eerst_uit_en_daarna_wachten_op_kou(self):
        # Na de overstap staat hij dan echt uit. Tijdens het meekijken kan hij nog koelen.
        for daarna in (AIRCO, AIRCO_UIT):
            with self.subTest(daarna.stand):
                h = self.koelen(25.0)
                self.assertEqual((self.laatste(h), h.alle()[0]["opdrachten"][0]["doe"]), (("zou-doen", "wacht", 25.0), {"stand": "off"}))
                h.standen["climate.airco"] = daarna
                h.loop(24 * 60)
                self.assertEqual(h.soorten(), ["ingrijpen"])
                h.buiten[METER] = 9.0
                h.loop(11)
                self.assertEqual(h.soorten(), ["ingrijpen", "later"])
                self.assertEqual((self.laatste(h), h.alle()[-1]["opdrachten"][0]["doe"]), (("zou-doen", "koud", 9.0), {"stand": "heat", "doelC": 18}))

    def test_is_het_dan_al_koud_dan_gaat_hij_in_een_keer_naar_18(self):
        h = self.koelen(9.0)
        self.assertEqual((self.laatste(h), h.alle()[0]["opdrachten"][0]["doe"]), (("zou-doen", "koud", 9.0), {"stand": "heat", "doelC": 18}))

    def test_na_koelen_wint_de_bewoner_voor_en_tijdens_het_wachten(self):
        for stand, uitkomst in ((AIRCO_UIT, "al-goed"), (Toestand("cool", 20.0, AIRCO.standen, 16, 30), "bewoner")):
            h = self.koelen(25.0, stand)
            self.assertEqual(self.laatste(h)[0], uitkomst)
            h.standen["climate.airco"] = AIRCO_UIT
            h.buiten[METER] = 5.0
            h.loop(60)
            self.assertEqual(h.soorten(), ["ingrijpen"])
        h = self.koelen(25.0)
        h.standen["climate.airco"] = Toestand("cool", 20.0, AIRCO.standen, 16, 30)
        h.buiten[METER] = 5.0
        h.loop(60)
        self.assertEqual((h.soorten(), self.laatste(h)[0]), (["ingrijpen", "later"], "bewoner"))

    # ---- een huis met een oude regeling

    def test_met_een_oude_regeling_kijkt_hij_een_keer_en_wacht_hij_niet(self):
        h = self.uitval(oud(airco_aan()))
        self.assertEqual(self.laatste(h), ("niet-koud", "wacht", 20.0))
        self.assertEqual((h.schijf["wacht"], h.schijf["buiten"]), ([], []))
        h.buiten[METER] = 2.0
        h.loop(24 * 60)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        # Is het al koud of onbekend, dan gaat hij wel aan.
        self.assertEqual(self.laatste(self.uitval(oud(airco_aan()), buiten=2.0)), ("zou-doen", "koud", 2.0))
        self.assertEqual(self.laatste(self.uitval(oud(airco_aan()), buiten=None)), ("zou-doen", "onbekend", None))

    def test_met_een_oude_regeling_wint_de_bewoner_ook(self):
        h = self.huis(oud(airco_aan()))
        h.standen["climate.airco"] = AIRCO_HAND
        h.sunarc = (None, None)
        h.loop(15)
        self.assertEqual(self.laatste(h)[0], "bewoner")

    def test_met_een_oude_regeling_gaat_hij_na_koelen_en_op_de_eindtijd_alleen_uit(self):
        h = self.koelen(25.0, o=oud(koelde()))
        self.assertEqual((self.laatste(h)[0], h.alle()[0]["opdrachten"][0]["doe"]), ("zou-doen", {"stand": "off"}))
        h.standen["climate.airco"] = AIRCO_UIT
        h.buiten[METER] = 2.0
        h.loop(120)
        self.assertEqual(h.soorten(), ["ingrijpen"])

        h = Huis()
        h.standen["climate.airco"] = AIRCO_HAND
        h.weer_goed(plan(oud(hand_airco(START_MS + 30 * MIN * 1000))))
        h.ronde()
        h.sunarc = (None, None)
        h.loop(31)
        self.assertEqual((h.soorten(), h.alle()[-1]["opdrachten"][0]["doe"]), (["ingrijpen", "eindtijd"], {"stand": "off"}))
        h.standen["climate.airco"] = AIRCO_UIT
        h.buiten[METER] = 2.0
        h.loop(120)
        self.assertEqual(h.soorten(), ["ingrijpen", "eindtijd"])

    def test_met_een_oude_regeling_blijft_het_uur_de_grens_ook_bij_de_hoofdverwarming(self):
        for o in (oud(airco_aan()), opdracht("climate.airco", ("off",), None)):
            h = self.huis(o, buiten=5.0)
            h.standen["climate.airco"] = Toestand("unavailable")
            h.sunarc = (None, None)
            h.loop(15 + 60)
            self.assertEqual(h.soorten(), ["ingrijpen"])
            self.assertEqual(h.alle()[0]["opdrachten"][0]["uitkomst"], "onbereikbaar")
            h.standen["climate.airco"] = AIRCO_UIT
            h.loop(120)
            self.assertEqual(h.soorten(), ["ingrijpen"])

    def test_komt_hij_met_een_oude_regeling_binnen_het_uur_terug_dan_blijft_de_reden_staan(self):
        h = self.huis(oud(airco_aan()), buiten=5.0)
        h.standen["climate.airco"] = Toestand("unavailable")
        h.sunarc = (None, None)
        h.loop(40)
        self.assertEqual(h.soorten(), [])
        h.standen["climate.airco"] = AIRCO_UIT
        h.loop(0.5)
        self.assertEqual((h.soorten(), self.laatste(h)), (["ingrijpen"], ("zou-doen", "koud", 5.0)))

    def test_komt_hij_met_een_oude_regeling_warm_terug_dan_gaat_hij_alleen_uit(self):
        h = self.koelen(25.0, Toestand("unavailable"), oud(koelde()))
        self.assertEqual(h.soorten(), [])
        h.loop(20)
        # Ook als het intussen koud is: de keuze viel bij het ingrijpen.
        h.buiten[METER] = 3.0
        h.loop(15)
        h.standen["climate.airco"] = AIRCO
        h.loop(0.5)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        self.assertEqual((self.laatste(h), h.alle()[0]["opdrachten"][0]["doe"]), (("zou-doen", "wacht", 25.0), {"stand": "off"}))

    def test_komt_er_een_oude_regeling_bij_dan_stopt_het_wachten(self):
        h = self.uitval()
        self.assertEqual(len(h.v.staat()["wacht"]), 1)
        h.weer_goed(plan(oud(airco_aan()), nr=TWEEDE))
        h.loop(5)
        self.assertEqual(h.schijf["wacht"], [])


class BlijfTest(unittest.TestCase):
    """Een hoofdverwarming die niet bereikbaar is, blijft het vangnet proberen (keuze van Ricardo, besluit 363)."""

    CV = {**opdracht(gezet_c=15.0), "blijf": True}
    LAAG = Toestand("heat", 15.0, KNOP.standen, 5.0, 30.0)

    def uitval(self, *meer):
        h = Huis()
        h.standen["climate.knop"] = self.LAAG
        h.weer_goed(plan(self.CV, *meer))
        h.ronde()
        h.standen["climate.knop"] = Toestand("unavailable")
        h.sunarc = (None, None)
        h.loop(15)
        return h

    def test_blijft_proberen_tot_het_lukt(self):
        h = self.uitval()
        self.assertEqual([(r["soort"], r["opdrachten"][0]["uitkomst"]) for r in h.alle()], [("ingrijpen", "onbereikbaar")])
        h.loop(26 * 60)
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h.standen["climate.knop"] = self.LAAG
        h.loop(0.5)
        self.assertEqual(h.soorten(), ["ingrijpen", "later"])
        self.assertEqual(
            h.alle()[-1]["opdrachten"],
            [{"entiteit": "climate.knop", "doe": {"stand": "heat", "minstensC": 18}, "uitkomst": "zou-doen", "stand": "heat", "doelC": 15.0}],
        )
        self.assertEqual(h.alle()[-1]["opMs"], h.ms)
        h.loop(120)
        self.assertEqual(h.soorten(), ["ingrijpen", "later"])

    def test_stopt_als_de_bewoner_hem_veranderde_of_het_al_goed_is(self):
        for terug, uitkomst in ((Toestand("heat", 12.0, KNOP.standen, 5, 30), "bewoner"), (KNOP, "al-goed"), (Toestand("off", None, KNOP.standen, 5, 30), "bewoner")):
            with self.subTest(uitkomst):
                h = self.uitval()
                h.loop(120)
                h.standen["climate.knop"] = terug
                h.loop(0.5)
                self.assertEqual(h.alle()[-1]["opdrachten"][0]["uitkomst"], uitkomst)
                self.assertEqual(h.v.staat()["wacht"], [])

    def test_stopt_als_sunarc_verdergaat(self):
        h = self.uitval()
        h.weer_goed(plan(self.CV))
        h.loop(11)
        self.assertEqual(h.soorten(), ["ingrijpen", "hervatten"])
        h.standen["climate.knop"] = self.LAAG
        h.loop(60)
        self.assertEqual(h.soorten(), ["ingrijpen", "hervatten"])

    def test_overleeft_een_herstart_ook_na_meer_dan_een_uur(self):
        h = self.uitval()
        h.loop(120)
        h.herstart()
        h.loop(120)
        h.standen["climate.knop"] = self.LAAG
        h.loop(0.5)
        self.assertEqual((h.soorten(), h.alle()[-1]["opdrachten"][0]["uitkomst"]), (["ingrijpen", "later"], "zou-doen"))

    def test_een_tweede_uitval_geeft_hem_niet_dubbel(self):
        h = self.uitval()
        h.weer_goed(plan(self.CV))
        h.loop(5)
        h.sunarc = (None, None)
        h.loop(90)
        h.standen["climate.knop"] = self.LAAG
        h.loop(60)
        self.assertEqual([(r["soort"], len(r["opdrachten"])) for r in h.alle()], [("ingrijpen", 1), ("ingrijpen", 0), ("later", 1)])

    def test_een_ander_apparaat_houdt_het_uur(self):
        h = self.uitval(airco_uit())
        self.assertEqual(h.soorten(), ["ingrijpen"])
        h = Huis()
        h.weer_goed(plan(self.CV, airco_uit()))
        h.ronde()
        h.standen = {"climate.knop": Toestand("unavailable"), "climate.airco": Toestand("unavailable")}
        h.sunarc = (None, None)
        h.loop(15 + 61)
        self.assertEqual([o["uitkomst"] for o in h.alle()[0]["opdrachten"]], ["onbereikbaar", "onbereikbaar"])
        h.standen = {"climate.knop": self.LAAG, "climate.airco": AIRCO}
        h.loop(5)
        self.assertEqual(h.soorten(), ["ingrijpen", "later"])
        self.assertEqual([o["entiteit"] for o in h.alle()[-1]["opdrachten"]], ["climate.knop"])

    def test_leest_zonder_voorwaarde_geen_buitenmeting(self):
        h = self.uitval()
        h.loop(120)
        self.assertEqual((h.gelezen, h.schijf["buiten"]), ([], []))


class RegelsTest(unittest.TestCase):
    def huis_met_regel(self):
        h = Huis()
        h.weer_goed(plan(airco_uit()))
        h.ronde()
        h.sunarc = (None, None)
        h.loop(16)
        self.assertEqual(len(h.v._regels), 1)
        return h

    def test_wist_pas_als_sunarc_het_bewaarde(self):
        h = self.huis_met_regel()
        h.weer_goed(plan(airco_uit()))
        h.loop(6)
        self.assertEqual([r["soort"] for r in h.boek], ["ingrijpen"])
        self.assertEqual(h.v._regels, [])
        self.assertEqual(h.schijf["regels"], [])

    def test_bewaart_sunarc_niets_dan_rustig_opnieuw_met_hetzelfde_id(self):
        h = self.huis_met_regel()
        h.sunarc = (200, teken(plan(airco_uit()), neemt=False))
        h.vragen.clear()
        h.loop(16, stap=10)
        ids = [r["id"] for v in h.vragen for r in v["meekijken"] if r["soort"] == "ingrijpen"]
        self.assertEqual(len(set(ids)), 1)
        self.assertLessEqual(len(ids), 4)
        self.assertGreaterEqual(len(ids), 3)
        self.assertEqual(h.v._regels[0]["id"], ids[0])

    def test_wist_alleen_wat_het_zelf_stuurde(self):
        h = self.huis_met_regel()
        h.sunarc = (200, teken(plan(airco_uit()), neemt=False, ontvangen=["iets-anders", 5, None], geweigerd=[7, -1, True, "0"]))
        h.loop(6)
        self.assertEqual(len(h.v._regels), 1)

    def test_een_geweigerde_regel_gaat_weg(self):
        h = self.huis_met_regel()
        h.sunarc = (200, teken(plan(airco_uit()), neemt=False, geweigerd=[0]))
        h.loop(6)
        self.assertEqual(h.v._regels, [])

    def test_een_vraag_die_om_de_regels_wordt_geweigerd_lijkt_geen_uitval(self):
        for status in (400, 413, 500):
            with self.subTest(status):
                h = self.huis_met_regel()
                goed = teken(plan(airco_uit()))
                h.sunarc = lambda v, status=status, goed=goed: (status, None) if v["meekijken"] else (200, goed)
                h.loop(60)
                self.assertEqual(h.soorten(), ["ingrijpen"])
                self.assertTrue(h.v._regels)

    def test_het_id_en_de_velden_zijn_zoals_sunarc_ze_wil(self):
        r = self.huis_met_regel().v._regels[0]
        self.assertEqual(set(r), {"id", "soort", "opMs", "laatstGoedMs", "reden", "plan", "opdrachten"})
        self.assertRegex(r["id"], r"^[a-z0-9-]{8,64}$")

    def test_hooguit_vijf_regels_per_vraag_en_tweehonderd_bewaard(self):
        h = Huis()
        for _ in range(250):
            h.v._klaar(h.v._regel("hervatten", START_MS, None))
        self.assertEqual(len(h.v._regels), 200)
        self.assertEqual(len(h.v.vraag(h.t)["meekijken"]), 5)


class BestandTest(unittest.TestCase):
    def setUp(self):
        tijdelijk = tempfile.TemporaryDirectory()
        self.addCleanup(tijdelijk.cleanup)
        self.pad = Path(tijdelijk.name) / ".storage" / vangnet.BESTAND

    def test_schrijven_lezen_en_wissen(self):
        self.assertIsNone(vangnet.lees_bestand(self.pad))
        for n in (1, 2):
            self.assertTrue(vangnet.schrijf_bestand(self.pad, {"versie": 1, "n": n}))
            self.assertEqual(vangnet.lees_bestand(self.pad), {"versie": 1, "n": n})
        self.assertEqual([p.name for p in self.pad.parent.iterdir()], [vangnet.BESTAND])
        vangnet.wis_bestand(self.pad)
        vangnet.wis_bestand(self.pad)
        self.assertFalse(self.pad.exists())

    def test_een_mislukte_schrijfactie_meldt_dat_en_laat_het_oude_staan(self):
        vangnet.schrijf_bestand(self.pad, {"versie": 1, "n": 1})
        for wat in ("fsync", "replace"):
            with mock.patch.object(vangnet.os, wat, side_effect=OSError("schijf vol")):
                self.assertFalse(vangnet.schrijf_bestand(self.pad, {"versie": 1, "n": 2}))
            self.assertEqual(vangnet.lees_bestand(self.pad), {"versie": 1, "n": 1})

    def test_een_kapot_of_vreemd_bestand_is_een_schone_start(self):
        self.pad.parent.mkdir(parents=True)
        for inhoud in ("", "{half", "[]", "null", "\x00\x00"):
            self.pad.write_text(inhoud, encoding="utf-8")
            self.assertIsNone(vangnet.lees_bestand(self.pad))
        self.pad.write_bytes(b"\xff\xfe")
        self.assertIsNone(vangnet.lees_bestand(self.pad))
        for staat in ({"versie": 2, "aan": True}, {"versie": 1, "plan": 5, "aan": "ja", "gedaan": 1, "hervat": [], "regels": {}, "open": "x"}, {"versie": 1, "regels": [5, {}], "open": [5, {"regel": {}, "open": []}], "hervat": {"dag": 1, "keer": "x"}}):
            v = Vangnet(staat, 0)
            self.assertIsNone(v.plan_nr)
            self.assertFalse(v.zou_regelen)
            self.assertEqual(v.vraag(0)["meekijken"], [])
            self.assertIsNone(v.vraag(0)["bevestigd"])


class LusTest(unittest.TestCase):
    def test_een_fout_stopt_het_vangnet_niet(self):
        h = Huis()
        gedaan = []

        class Genoeg(BaseException):
            pass

        async def slaap(s):
            gedaan.append(s)
            if len(gedaan) == 3:
                raise Genoeg

        async def stuk(_):
            raise RuntimeError("stuk")

        h.weer_goed(plan(airco_uit()))
        with self.assertRaises(Genoeg):
            nu(vangnet.draai(h.v, Omgeving(**{**h.o.__dict__, "bewaar": stuk, "slaap": slaap})))
        self.assertEqual(len(h.vragen), 3)
        self.assertTrue(all(s >= vangnet.PAUZE_FOUT_S for s in gedaan))


class HuisDatRegelt(Huis):
    """Hetzelfde huis, met een deur naar de apparaten en een kamer die SunArc regelt (besluit 451)."""

    def __init__(self, staat=None):
        super().__init__(staat)
        self.opdrachten = []
        self.gemeld = []
        #: Deze apparaten weigeren de opdracht.
        self.weigert = set()
        #: Deze nemen hem aan, en doen niets.
        self.doof = set()
        self.o = Omgeving(**{**self.o.__dict__, "zet": self._zet, "meld": self._meld, "slaap": self._slaap})

    def ronde(self):
        return asyncio.run(vangnet.ronde(self.v, self.o))

    async def _slaap(self, s):
        self.t += s

    async def _zet(self, entiteit, dienst, data):
        self.opdrachten.append((entiteit, *data.values()))
        if entiteit in self.weigert:
            raise RuntimeError("geen antwoord")
        if entiteit in self.doof:
            return
        t = self.standen[entiteit]
        self.standen[entiteit] = replace(t, stand=data["hvac_mode"]) if dienst == "set_hvac_mode" else replace(t, doel=data["temperature"])

    async def _meld(self, m):
        self.gemeld.append(m)


def echt(o, **meer):
    return {**o, "echt": True, **meer}


def regelen(aan=("badkamer",), **meer):
    return {"kamers": [{"id": k, "naam": k.capitalize(), "aan": k in aan} for k in ("badkamer", "zolder")], "verder": None, "proef": None, "telefoons": ["mobile_app_telefoon"], "taal": "nl", **meer}


class EchtTest(unittest.TestCase):
    """Het vangnet zet echt terug, alleen in een kamer die SunArc regelt (besluit 451)."""

    def huis(self, *opdrachten, **meer):
        h = HuisDatRegelt()
        h.sunarc = (200, teken(plan(*opdrachten), regelen=regelen(**meer)))
        h.loop(2)
        self.assertEqual(h.opdrachten, [])
        return h

    def uitval(self, h, minuten=16):
        h.sunarc = (None, None)
        h.loop(minuten)

    def stand(self, h):
        return h.v.vraag(h.t)["integratie"]

    def test_alleen_wat_echt_is_gaat_terug(self):
        h = self.huis(echt(opdracht(doe={"stand": "heat", "doelC": 18})), airco_uit())
        self.assertEqual(self.stand(h), {"vangnet": "goed", "regelt": ["badkamer"], "stop": False, "proef": None})
        self.uitval(h, 14)
        self.assertEqual(h.opdrachten, [])
        h.loop(2)
        self.assertEqual(h.opdrachten, [("climate.knop", 18)])
        self.assertEqual(h.standen["climate.airco"], AIRCO)
        self.assertEqual({o["entiteit"]: o["uitkomst"] for o in h.v.staat()["regels"][0]["opdrachten"]}, {"climate.knop": "gedaan", "climate.airco": "zou-doen"})
        self.assertEqual(h.gemeld, [{"soort": "ingrijpen", "kamers": ["Badkamer"], "mislukt": []}])
        self.assertEqual((self.stand(h)["vangnet"], self.stand(h)["regelt"]), ("ingegrepen", []))
        # Eén keer, en daarna niet meer.
        h.loop(120)
        self.assertEqual(len(h.opdrachten), 1)

    def test_wat_de_bewoner_veranderde_blijft_staan(self):
        h = self.huis(echt(opdracht(doe={"stand": "heat", "doelC": 18})))
        h.standen["climate.knop"] = replace(KNOP, doel=22.5)
        self.uitval(h)
        self.assertEqual(h.opdrachten, [])
        self.assertEqual(h.v.staat()["regels"][0]["opdrachten"][0]["uitkomst"], "bewoner")

    def test_een_opdracht_die_nog_onderweg_was_telt_niet_als_de_bewoner(self):
        o = echt(opdracht(gezet_c=21.0, doe={"stand": "heat", "doelC": 18}), ook={"standen": ["heat"], "doelC": 20.0})
        h = self.huis(o)
        self.uitval(h)
        self.assertEqual(h.opdrachten, [("climate.knop", 18)])
        self.assertFalse(mag({**o, "ook": {"standen": []}}))
        self.assertFalse(mag({**o, "echt": "ja"}))
        self.assertFalse(mag(echt(opdracht("switch.stekker", ("on",), None, {"stand": "off"}))))

    def test_blijft_een_uur_proberen_en_kijkt_elke_keer_of_de_bewoner_iets_koos(self):
        h = self.huis(echt(opdracht(doe={"stand": "heat", "doelC": 18})))
        h.weigert = {"climate.knop"}
        self.uitval(h, 20)
        self.assertGreaterEqual(len(h.opdrachten), 4)
        self.assertEqual(h.gemeld[0]["mislukt"], ["climate.knop"])
        self.assertEqual(h.v.staat()["regels"][0]["opdrachten"][0]["uitkomst"], "onbereikbaar")
        h.standen["climate.knop"] = replace(KNOP, doel=23.0)
        aantal = len(h.opdrachten)
        h.loop(10)
        self.assertEqual(len(h.opdrachten), aantal)
        # En na een uur houdt het op.
        h = self.huis(echt(opdracht(doe={"stand": "heat", "doelC": 18})))
        h.doof = {"climate.knop"}
        self.uitval(h, 100)
        self.assertLessEqual(len(h.opdrachten), 62)
        self.assertEqual(h.v.staat()["zetten"], [])

    def test_een_apparaat_dat_per_stand_een_eigen_doel_onthoudt(self):
        h = self.huis(echt(opdracht("climate.airco", ("off",), None, {"stand": "heat", "doelC": 18})))
        h.standen["climate.airco"] = AIRCO_UIT
        oud_zet = h._zet

        async def traag(entiteit, dienst, data):
            # Bij verwarmen springt hij naar zijn eigen doel, en het doel van de eerste keer raakt kwijt.
            await oud_zet(entiteit, dienst, data)
            if len(h.opdrachten) <= 2:
                h.standen[entiteit] = replace(h.standen[entiteit], doel=27.0)

        h.o = Omgeving(**{**h.o.__dict__, "zet": traag})
        self.uitval(h, 20)
        self.assertEqual(h.opdrachten, [("climate.airco", "heat"), ("climate.airco", 18), ("climate.airco", 18)])
        self.assertEqual((h.standen["climate.airco"].stand, h.standen["climate.airco"].doel), ("heat", 18))

    def test_een_airco_die_koelde_gaat_uit_en_pas_aan_als_het_koud_is(self):
        h = self.huis(echt(koelde()))
        self.uitval(h)
        self.assertEqual(h.opdrachten, [("climate.airco", "off")])
        h.loop(60)
        h.buiten[METER] = 8.0
        h.loop(13)
        self.assertEqual(h.opdrachten[1:], [("climate.airco", "heat"), ("climate.airco", 18)])
        # Zette de bewoner hem intussen weer op koelen, dan blijft dat.
        h = self.huis(echt(koelde()))
        self.uitval(h)
        h.standen["climate.airco"] = AIRCO
        h.buiten[METER] = 8.0
        h.loop(20)
        self.assertEqual(h.opdrachten, [("climate.airco", "off")])

    def test_na_tien_goede_minuten_regelt_sunarc_weer_twee_keer_per_dag(self):
        o = echt(opdracht(doe={"stand": "heat", "doelC": 18}))
        h = self.huis(o)
        goed = h.sunarc
        for keer in (1, 2):
            h.standen["climate.knop"] = KNOP
            self.uitval(h)
            h.sunarc = goed
            h.loop(9)
            self.assertEqual(self.stand(h)["regelt"], [])
            h.loop(3)
            self.assertEqual(self.stand(h)["regelt"], ["badkamer"], keer)
        self.uitval(h)
        h.sunarc = goed
        h.loop(60)
        self.assertEqual((self.stand(h)["vangnet"], self.stand(h)["regelt"]), ("wacht", []))
        self.assertEqual([m["soort"] for m in h.gemeld], ["ingrijpen", "verder", "ingrijpen", "verder", "ingrijpen", "wacht"])
        # Ook de volgende dag wacht het op de bewoner, en ook na een herstart.
        h.dag = "2026-12-09"
        h.v = Vangnet(h.schijf, h.t)
        h.loop(30)
        self.assertEqual(self.stand(h)["vangnet"], "wacht")
        h.sunarc = (200, teken(plan(o), regelen=regelen(verder="ab12cd34")))
        h.loop(1)
        self.assertEqual((self.stand(h)["vangnet"], self.stand(h)["regelt"]), ("goed", ["badkamer"]))

    def test_zet_de_bewoner_het_uit_dan_gaat_alles_meteen_terug_en_blijft_het_uit(self):
        o = echt(opdracht(doe={"stand": "heat", "doelC": 18}))
        h = self.huis(o)
        h.v.zet_stop()
        self.assertEqual((h.v.tussendoor()["integratie"]["stop"], h.v.tussendoor()["integratie"]["regelt"]), (True, []))
        asyncio.run(vangnet.verwerk(h.v, h.o))
        self.assertEqual(h.opdrachten, [("climate.knop", 18)])
        self.assertEqual([m["soort"] for m in h.gemeld], ["uit"])
        h.loop(120)
        self.assertEqual(self.stand(h)["regelt"], [])
        h.v = Vangnet(h.schijf, h.t)
        h.loop(30)
        self.assertTrue(self.stand(h)["stop"])
        # Een uitval daarna zet niet nog eens iets terug.
        h.standen["climate.knop"] = KNOP
        self.uitval(h, 30)
        self.assertEqual(len(h.opdrachten), 1)
        # Aanzetten kan alleen als SunArc antwoordt.
        self.assertFalse(h.v.zet_verder())
        h.sunarc = (200, teken(plan(o), regelen=regelen()))
        h.loop(1)
        self.assertTrue(h.v.zet_verder())
        self.assertEqual(self.stand(h)["regelt"], ["badkamer"])

    def test_zonder_bewaard_plan_of_met_een_sunarc_die_het_niet_kent_regelt_er_niets(self):
        h = HuisDatRegelt()
        h.kan_bewaren = False
        h.sunarc = (200, teken(plan(echt(opdracht())), regelen=regelen()))
        h.loop(3)
        self.assertEqual(self.stand(h)["regelt"], [])
        h.kan_bewaren = True
        h.loop(1)
        self.assertEqual(self.stand(h)["regelt"], ["badkamer"])
        h.sunarc = (200, teken(plan(opdracht())))
        h.loop(1)
        self.assertEqual(self.stand(h)["regelt"], [])
        for raar in (5, {}, {"kamers": 5}, {"kamers": [{"id": "a"}]}, {"kamers": [{"id": "a", "naam": "A", "aan": 1}]}):
            h.sunarc = (200, teken(plan(opdracht()), regelen=raar))
            h.loop(1)
            self.assertEqual(self.stand(h)["regelt"], [])

    def test_een_herstart_tijdens_het_terugzetten_gaat_verder(self):
        h = self.huis(echt(opdracht(doe={"stand": "heat", "doelC": 18})))
        h.weigert = {"climate.knop"}
        self.uitval(h)
        h.weigert, h.opdrachten = set(), []
        h.v = Vangnet(h.schijf, h.t)
        h.loop(3)
        self.assertEqual(h.opdrachten, [("climate.knop", 18)])

    def test_de_proef_verzet_even_en_zet_terug(self):
        h = self.huis(opdracht())
        p = {"id": "ab12cd34", "apparaten": [{"entiteit": "climate.knop", "doe": {"doelC": 20.5}}, {"entiteit": "climate.airco", "doe": {"stand": "cool"}}]}
        h.sunarc = (200, teken(plan(opdracht()), regelen=regelen((), proef=p)))
        h.loop(2)
        self.assertEqual(h.opdrachten, [("climate.knop", 20.5), ("climate.knop", 20.0), ("climate.airco", "cool")])
        self.assertEqual(self.stand(h)["proef"], {"id": "ab12cd34", "goed": True, "mislukt": []})
        self.assertEqual(h.standen["climate.knop"], KNOP)
        # Een apparaat dat niet volgt, of een te grote stap, is geen geslaagde proef.
        h.doof = {"climate.knop"}
        h.sunarc = (200, teken(plan(opdracht()), regelen=regelen((), proef={**p, "id": "ab12cd35"})))
        h.loop(1)
        self.assertEqual(self.stand(h)["proef"], {"id": "ab12cd35", "goed": False, "mislukt": ["climate.knop"]})
        h.opdrachten = []
        for n, a in enumerate(([{"entiteit": "climate.knop", "doe": {"doelC": 25}}], [{"entiteit": "switch.stekker", "doe": {"stand": "on"}}], [{"entiteit": "climate.weg", "doe": {"doelC": 20}}], [])):
            h.sunarc = (200, teken(plan(opdracht()), regelen=regelen((), proef={"id": f"ab12cd4{n}", "apparaten": a})))
            h.loop(1)
            self.assertFalse(self.stand(h)["proef"]["goed"])
        self.assertEqual(h.opdrachten, [])


class DeDeurTest(unittest.TestCase):
    """Er is precies één deur naar een apparaat (besluit 451). Faalt dit, dan hoort daar een nieuw besluit bij."""

    def test_het_slot_is_open_voor_echt_en_verder_niets(self):
        self.assertIs(vangnet.UITVOEREN, True)
        boom = ast.parse((MAP / "vangnet.py").read_text(encoding="utf-8"))
        gezet = [n for n in ast.walk(boom) if isinstance(n, (ast.Assign, ast.AnnAssign, ast.AugAssign)) and "UITVOEREN" in ast.dump(n)]
        self.assertEqual(len(gezet), 1)
        # Met het slot dicht gaat er niets uit, ook niet met ``echt``.
        with mock.patch.object(vangnet, "UITVOEREN", False):
            h = HuisDatRegelt()
            h.sunarc = (200, teken(plan(echt(opdracht(doe={"stand": "heat", "doelC": 18}))), regelen=regelen()))
            h.loop(2)
            h.sunarc = (None, None)
            h.loop(20)
            self.assertEqual(h.opdrachten, [])

    def test_de_regels_kennen_home_assistant_niet(self):
        boom = ast.parse((MAP / "vangnet.py").read_text(encoding="utf-8"))
        modules = {(n.module if isinstance(n, ast.ImportFrom) else a.name).split(".")[0] for n in ast.walk(boom) if isinstance(n, (ast.Import, ast.ImportFrom)) for a in n.names}
        self.assertEqual(modules, {"__future__", "asyncio", "collections", "dataclasses", "json", "logging", "math", "os", "pathlib", "re", "threading", "typing", "uuid"})
        self.assertEqual(set(Omgeving.__dataclass_fields__), {"stel", "lees", "buiten", "bewaar", "slaap", "mono", "nu_ms", "dag", "zet", "meld", "toon"})

    def test_de_integratie_roept_alleen_aan_wat_mag(self):
        aanroepen = []
        verboden = {"async_set", "async_fire", "async_fire_internal", "async_turn_on", "async_turn_off", "async_set_hvac_mode", "async_set_temperature", "async_toggle", "call"}
        for pad in sorted(MAP.glob("*.py")):
            boom = ast.parse(pad.read_text(encoding="utf-8"))
            for n in ast.walk(boom):
                if isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute):
                    self.assertNotIn(n.func.attr, verboden, f"{pad.name}:{n.lineno}")
                    if n.func.attr == "async_call":
                        aanroepen.append((pad.name, ast.unparse(n.func), ast.unparse(n.args[0])))
                # Ook niet via een omweg: alles wat "services" heet.
                if isinstance(n, ast.Attribute) and n.attr == "services":
                    self.assertIn(pad.name, {"__init__.py", "bewaker.py"})
                self.assertFalse(isinstance(n, ast.Name) and n.id in {"getattr", "eval", "exec", "__import__"}, f"{pad.name}:{getattr(n, 'lineno', 0)}")
        self.assertEqual(
            sorted(aanroepen),
            [
                ("__init__.py", "hass.services.async_call", "'conversation'"),
                ("bewaker.py", "hass.services.async_call", "'climate'"),
                ("bewaker.py", "hass.services.async_call", "'notify'"),
            ],
        )
        tekst = (MAP / "__init__.py").read_text(encoding="utf-8")
        self.assertIn('hass.services.async_call("conversation", "reload"', tekst)


if __name__ == "__main__":
    unittest.main()
