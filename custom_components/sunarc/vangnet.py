"""Het vangnet (besluit 363 en 451): zet terug wat SunArc regelde, als SunArc uitvalt.

De integratie haalt steeds een teken van leven bij SunArc op en bewaart het
terugplan op de schijf van Home Assistant. Blijft een goed teken 15 minuten
weg, dan kijkt ze per apparaat wat er terug moet, en bewaart dat voor SunArc.

**Alleen in een kamer die SunArc regelt, zet het echt iets terug.** Zo'n opdracht
heeft ``echt`` in het plan, en die staat er pas als de bewoner de kamer in SunArc
aanzette. Al het andere kijkt alleen mee. Wat de bewoner veranderde, blijft staan.

Zonder Home Assistant te importeren, zodat alle regels los te toetsen zijn. De
klok, de standen, de vraag aan SunArc en het bewaren komen van buiten.
"""

from __future__ import annotations

import asyncio
import json
import logging
import math
import os
import re
import threading
import uuid
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

_LOGGER = logging.getLogger(__name__)

#: Het slot op uitvoeren. Open sinds besluit 451, en dan nog alleen voor opdrachten met ``echt``.
UITVOEREN = True

#: De versie van de afspraak met SunArc (hoofdstuk 4 van docs/weg-terug.md).
TEKEN_VERSIE = 1
#: Het bestand in ``.storage``, dus ook in de back-up van Home Assistant.
BESTAND = "sunarc.vangnet"

#: Zo lang zonder goed teken, dan grijpt het vangnet in.
INGRIJPEN_S = 15 * 60
#: Zo lang alleen goede tekens, dan gaat SunArc weer verder.
HERVATTEN_S = 10 * 60
#: Zo vaak per dag mag dat vanzelf.
HERVATTEN_PER_DAG = 2
#: Zo lang blijft het vangnet een apparaat proberen dat niet bereikbaar is, behalve met ``blijf``.
OPNIEUW_S = 60 * 60
#: Zo lang achter elkaar kouder dan de grens, dan gaat een airco die op kou wacht aan.
KOUD_S = 10 * 60
#: Zo lang geen meting terwijl de laatste te warm was, dan gaat hij ook aan.
METING_WEG_S = 60 * 60
#: Zo lang geen melding van de meter, dan hangt hij en is de meting weg.
HANGT_S = 6 * 60 * 60
#: Een besluit van zo oud telt niet meer. SunArc kijkt hier zelf ook naar.
BESLUIT_MAX_S = 2 * 60
#: Duurde een ronde zo lang, dan stond Home Assistant zelf stil: opnieuw beginnen, net als na een start.
STIL_S = 3 * 60

#: Zo lang houdt SunArc een vraag hooguit open.
WACHT_S = 30
#: Zo lang wacht de integratie na een antwoord, na een fout, en na iets wat niet snel verandert.
PAUZE_S = 1
PAUZE_FOUT_S = 10
PAUZE_LANG_S = 60
#: Bewaart SunArc de regels niet, dan pas na deze tijd weer.
PAUZE_REGELS_S = 5 * 60

#: Zo lang na een opdracht kijkt het vangnet of het apparaat hem overnam, en zo niet, dan opnieuw.
NAKIJKEN_S = 60
#: Zo lang krijgt een apparaat in de proef om te volgen, heen en terug apart.
PROEF_S = 40
#: Verder dan dit verzet de proef niets, in °C.
PROEF_MAX_C = 1.0

REGELS_PER_VRAAG = 5
REGELS_MAX = 200
OPDRACHTEN_MAX = 100
#: Dezelfde marge als SunArc voor "dit is nog wat ik zette".
MARGE_C = 0.25

_ENTITEIT = re.compile(r"(climate|switch)\.[a-z0-9_]+")
#: Alleen hier leest het vangnet de buitentemperatuur.
_BUITEN = re.compile(r"(sensor|weather)\.[a-z0-9_]+")
#: Een buitentemperatuur die niet hierin valt, is een storing.
_KAN_BUITEN = (-60.0, 60.0)
_PLAN_NR = re.compile(r"[0-9a-f]{12}")
_STAND = re.compile(r"[a-z_]{1,30}")
_VERWARMEN = ("heat", "heat_cool", "auto")
_TERUG_STANDEN = ("off", "on", *_VERWARMEN)
_KAMER = re.compile(r"[^\x00-\x1f]{1,80}")
_TELEFOON = re.compile(r"mobile_app_[a-z0-9_]{1,80}")
_MERK = re.compile(r"[0-9a-f]{8,32}")
KAMERS_MAX = 100
#: Deze standen kunnen ook gaan koelen als het apparaat dat kan.
_OOK_KOELEN = ("heat_cool", "auto")


# ---------------------------------------------------------------- een apparaat


@dataclass(frozen=True)
class Toestand:
    """Hoe een apparaat nu in Home Assistant staat."""

    stand: str
    doel: float | None = None
    standen: tuple[str, ...] = ()
    laagste: float | None = None
    hoogste: float | None = None


@dataclass(frozen=True)
class Meting:
    """Een buitenmeting uit Home Assistant."""

    #: In °C, of None als er geen temperatuur is.
    c: float | None
    #: Wanneer de meter zich het laatst meldde, ook met dezelfde waarde. Telt alleen als
    #: kenmerk: anders is een nieuwe melding. De gewone klok kan verspringen.
    melding: float | None = None


def getal(x: Any) -> float | None:
    """Een echt getal, of None; ``True`` en NaN zijn er geen."""
    if isinstance(x, bool) or not isinstance(x, (int, float)):
        return None
    try:
        f = float(x)
    except OverflowError:
        return None
    return f if math.isfinite(f) else None


def graden(waarde: Any, eenheid: Any) -> float | None:
    """Een temperatuur uit Home Assistant in °C, of None. Zonder eenheid is het °C, net als bij SunArc."""
    if isinstance(waarde, str):
        try:
            waarde = float(waarde)
        except ValueError:
            return None
    c = getal(waarde)
    if c is None or eenheid not in (None, "°C", "°F"):
        return None
    if eenheid == "°F":
        c = round((c - 32) * 5 / 9, 2)
    return c if _KAN_BUITEN[0] <= c <= _KAN_BUITEN[1] else None


def _bijna(a: float, b: float) -> bool:
    return abs(a - b) < MARGE_C


def _gezet_klopt(gezet: Any) -> bool:
    if not isinstance(gezet, dict) or not isinstance(gezet.get("standen"), list) or not all(isinstance(s, str) for s in gezet["standen"]):
        return False
    if "doelC" in gezet and getal(gezet["doelC"]) is None:
        return False
    # Zonder stand en zonder doel klopt elk apparaat: dan is niet te zien of de bewoner iets veranderde.
    return bool(gezet["standen"]) or "doelC" in gezet


def mag(o: Any) -> bool:
    """Is dit een opdracht die het vangnet kent? Al het andere weigert het, ook als het in het plan staat."""
    if not isinstance(o, dict) or not isinstance(o.get("entiteit"), str) or not _ENTITEIT.fullmatch(o["entiteit"]):
        return False
    gezet, doe, vanaf = o.get("gezet"), o.get("doe"), o.get("vanafMs")
    if vanaf is not None and getal(vanaf) is None:
        return False
    if not _gezet_klopt(gezet) or ("ook" in o and not _gezet_klopt(o["ook"])):
        return False
    # Echt terugzetten kan alleen bij een klimaatapparaat in een kamer die SunArc regelt.
    if "echt" in o and (o["echt"] is not True or not o["entiteit"].startswith("climate.")):
        return False
    if not isinstance(doe, dict) or not doe or not set(doe) <= {"stand", "doelC", "minstensC"}:
        return False
    if any(getal(doe[k]) is None for k in ("doelC", "minstensC") if k in doe) or {"doelC", "minstensC"} <= set(doe):
        return False
    if ("buiten" in o or "anders" in o) and not _mag_wachten(o):
        return False
    # Blijven proberen is alleen voor een hoofdverwarming die aan moet.
    if "blijf" in o and (o["blijf"] is not True or not o["entiteit"].startswith("climate.") or doe.get("stand") not in _VERWARMEN):
        return False
    if o["entiteit"].startswith("switch."):
        return set(doe) == {"stand"} and doe["stand"] in ("on", "off")
    if "stand" not in doe:
        return True
    if doe["stand"] == "off":
        return set(doe) == {"stand"}
    return doe["stand"] in _VERWARMEN


def _mag_wachten(o: dict[str, Any]) -> bool:
    """Alleen verwarmen kan van buiten afhangen, en zolang het te warm is kan alleen uit."""
    buiten = o.get("buiten")
    if not isinstance(buiten, dict) or set(buiten) != {"entiteit", "onderC"} or getal(buiten["onderC"]) is None:
        return False
    if not isinstance(buiten["entiteit"], str) or not _BUITEN.fullmatch(buiten["entiteit"]):
        return False
    if "anders" in o and o["anders"] != {"stand": "off"}:
        return False
    return o["entiteit"].startswith("climate.") and o["doe"].get("stand") in _VERWARMEN


def _al_goed(doe: dict[str, Any], t: Toestand) -> bool:
    if "stand" in doe and t.stand != doe["stand"]:
        return False
    if "doelC" in doe and (t.doel is None or not _bijna(t.doel, doe["doelC"])):
        return False
    return "minstensC" not in doe or (t.doel is not None and t.doel > doe["minstensC"] - MARGE_C)


def _als_gezet(gezet: dict[str, Any], t: Toestand) -> bool:
    if gezet["standen"] and t.stand not in gezet["standen"]:
        return False
    return "doelC" not in gezet or (t.doel is not None and _bijna(t.doel, gezet["doelC"]))


def _kan(entiteit: str, doe: dict[str, Any], t: Toestand) -> bool:
    """Kan het apparaat dit, en blijft het binnen zijn bereik?"""
    if entiteit.startswith("switch."):
        return t.stand in ("on", "off")
    stand = doe.get("stand")
    if stand is not None and stand not in t.standen:
        return False
    if stand in _OOK_KOELEN and "cool" in t.standen:
        return False
    doel = doe.get("doelC", doe.get("minstensC"))
    if doel is None:
        return True
    return t.laagste is not None and t.hoogste is not None and t.laagste <= doel <= t.hoogste


def beoordeel(o: Any, t: Toestand | None) -> str:
    """Wat er met deze opdracht zou gebeuren. De bewoner wint altijd."""
    if not mag(o):
        return "geweigerd"
    if t is None or t.stand in ("unavailable", "unknown"):
        return "onbereikbaar"
    if _al_goed(o["doe"], t):
        return "al-goed"
    # ``ook`` is de stand van vlak voor de laatste opdracht: die kan nog onderweg geweest zijn.
    if not _als_gezet(o["gezet"], t) and not ("ook" in o and _als_gezet(o["ook"], t)):
        return "bewoner"
    return "zou-doen" if _kan(o["entiteit"], o["doe"], t) else "geweigerd"


def stappen(doe: dict[str, Any], t: Toestand) -> list[tuple[str, dict[str, Any]]]:
    """Welke diensten van ``climate`` dit vraagt; alleen wat nog anders staat. Gelijk aan ``terugzetten.ts``."""
    uit: list[tuple[str, dict[str, Any]]] = []
    zelfde = "stand" not in doe or t.stand == doe["stand"]
    if not zelfde:
        uit.append(("set_hvac_mode", {"hvac_mode": doe["stand"]}))
    doel = doe.get("doelC")
    if "minstensC" in doe and (t.doel is None or t.doel < doe["minstensC"] or not zelfde):
        doel = max(doe["minstensC"], t.doel or 0) if zelfde else doe["minstensC"]
    if doel is not None and (t.doel is None or not _bijna(t.doel, doel)):
        uit.append(("set_temperature", {"temperature": doel}))
    return uit


def _verslag(o: Any, t: Toestand | None) -> dict[str, Any] | None:
    """De opdracht zoals SunArc hem bewaart, of None als de entiteit er niet eens in past."""
    uitkomst = beoordeel(o, t)
    entiteit = o.get("entiteit") if isinstance(o, dict) else None
    if not isinstance(entiteit, str) or len(entiteit) > 255 or not _ENTITEIT.fullmatch(entiteit):
        _LOGGER.warning("Het vangnet weigert een opdracht voor iets anders dan een klimaatapparaat of schakelaar")
        return None
    doe = o.get("doe") if isinstance(o.get("doe"), dict) else {}
    netjes: dict[str, Any] = {k: doe[k] for k in ("doelC", "minstensC") if getal(doe.get(k)) is not None}
    if doe.get("stand") in _TERUG_STANDEN:
        netjes["stand"] = doe["stand"]
    return {
        "entiteit": entiteit,
        "doe": netjes,
        "uitkomst": uitkomst,
        "stand": t.stand if t is not None and _STAND.fullmatch(t.stand) else None,
        "doelC": t.doel if t is not None else None,
    }


# --------------------------------------------------------------------- het plan


def lees_plan(x: Any) -> dict[str, Any] | None:
    """Een volledig plan, of None. Elke opdracht apart wordt pas nagelezen als ze aan de beurt is."""
    if not isinstance(x, dict) or x.get("volledig") is not True:
        return None
    nr, opdrachten = x.get("nr"), x.get("opdrachten")
    if not isinstance(nr, str) or not _PLAN_NR.fullmatch(nr):
        return None
    if not isinstance(opdrachten, list) or len(opdrachten) > OPDRACHTEN_MAX:
        return None
    return {"nr": nr, "opdrachten": opdrachten, "volledig": True}


def _sleutel(o: Any) -> str:
    return json.dumps(o, sort_keys=True)


# ------------------------------------------------------------- wachten op kou


class Buitenmeting:
    """Eén buitenmeting, met de grens van de opdrachten die ervan afhangen.

    De metingen blijven in het geheugen, want elke meting naar schijf is te veel.
    Alleen de laatste gaat mee als er toch iets bewaard wordt. Na een herstart of
    een stilstand van Home Assistant beginnen de tijden daarom opnieuw.
    """

    def __init__(self, onder: float, mono: float, laatste: float | None = None) -> None:
        self.laatste = laatste
        self._onder = onder
        self._vorige = mono
        self._melding: float | None = None
        self._opnieuw(mono)

    @property
    def koud(self) -> bool:
        return self.laatste is not None and self.laatste < self._onder

    def _opnieuw(self, mono: float) -> None:
        self._begin = mono
        self._koud_sinds = mono if self.koud else None
        self._weg_sinds: float | None = None
        self._melding_op = mono

    def meet(self, mono: float, m: Meting) -> None:
        c = m.c
        if mono - self._vorige > STIL_S:
            self._opnieuw(mono)
        self._vorige = mono
        if m.melding != self._melding:
            self._melding = m.melding
            self._melding_op = mono
        elif mono - self._melding_op >= HANGT_S:
            # De meter hangt. Een meter die alleen veranderingen meldt, kan ook echt gelijk
            # gebleven zijn; dat is niet te zien.
            c = None
        # Van te warm ineens naar precies 0,0: de meter viel weg (besluit 354).
        if c == 0 and self.laatste is not None and not self.koud:
            c = None
        if c is None:
            if self._weg_sinds is None:
                self._weg_sinds = mono
            # Was het al koud, dan lopen de 10 minuten door.
            return
        self._weg_sinds = None
        self.laatste = c
        if not self.koud:
            self._koud_sinds = None
        elif self._koud_sinds is None:
            self._koud_sinds = mono

    def oordeel(self, mono: float) -> str:
        """``wacht``, of waarom de opdracht nu telt."""
        if self.laatste is None:
            # Net begonnen met meten is nog niet onbekend: de meter kan nog aan het laden zijn.
            return "onbekend" if mono - self._begin >= KOUD_S else "wacht"
        if self._koud_sinds is not None:
            return "koud" if mono - self._koud_sinds >= KOUD_S else "wacht"
        if self._weg_sinds is not None and mono - self._weg_sinds >= METING_WEG_S:
            return "meting-weg"
        return "wacht"


def _wacht_op_kou(o: Any) -> bool:
    return mag(o) and "buiten" in o


def _meting(o: dict[str, Any]) -> tuple[str, float]:
    return o["buiten"]["entiteit"], float(o["buiten"]["onderC"])


def _zonder_buiten(o: dict[str, Any], doe: str) -> dict[str, Any]:
    """De opdracht zelf, of met ``anders`` wat er gebeurt zolang het te warm is."""
    return {**{k: x for k, x in o.items() if k not in ("buiten", "anders", "blijf")}, "doe": o[doe]}


# ------------------------------------------------------------------ het vangnet


class Vangnet:
    """Rekent met dezelfde tijden en hetzelfde plan als na de overstap, en doet niets.

    Alle tijden zijn van Home Assistant zelf: ``mono`` loopt altijd door (in
    seconden), ``nu_ms`` is de gewone klok, en alleen nodig voor een eindtijd.
    """

    def __init__(self, staat: Any, mono: float) -> None:
        s = staat if isinstance(staat, dict) and staat.get("versie") == 1 else {}
        self._plan = lees_plan(s.get("plan"))
        #: Zou SunArc nu regelen? None: er is nog nooit een goed teken met een plan geweest.
        self._aan: bool | None = s.get("aan") if isinstance(s.get("aan"), bool) else None
        #: Is er voor deze stilte al ingegrepen?
        self._ingegrepen = s.get("ingegrepen") is True
        #: Wat in deze stilte al aan de beurt was.
        self._gedaan: set[str] = {x for x in _lijst(s.get("gedaan")) if isinstance(x, str)}
        hervat = s.get("hervat") if isinstance(s.get("hervat"), dict) else {}
        self._hervat_dag = hervat.get("dag") if isinstance(hervat.get("dag"), str) else None
        self._hervat_keer = hervat.get("keer") if isinstance(hervat.get("keer"), int) else 0
        #: Regels die klaar zijn voor SunArc.
        self._regels = [r for r in _lijst(s.get("regels")) if isinstance(r, dict) and isinstance(r.get("id"), str)][:REGELS_MAX]
        #: Regels waarvan een apparaat nog niet bereikbaar was, met de opdrachten die nog open staan.
        self._open = [x for x in _lijst(s.get("open")) if _open_klopt(x)]
        # Hoe lang het al probeerde, overleeft een herstart niet: dan begint het uur opnieuw.
        self._open_tot = {x["regel"]["id"]: mono + OPNIEUW_S for x in self._open}
        #: Hoofdverwarmingen die niet bereikbaar zijn of op kou wachten, tot SunArc hervat.
        #: Bij ``uit`` zette het vangnet het apparaat eerst uit.
        self._wacht = [x for x in _lijst(s.get("wacht")) if _wacht_klopt(x)]
        self._buiten = {
            (b["entiteit"], float(b["onderC"])): Buitenmeting(float(b["onderC"]), mono, float(b["c"]))
            for b in _lijst(s.get("buiten"))
            if isinstance(b, dict) and isinstance(b.get("entiteit"), str) and getal(b.get("onderC")) is not None and getal(b.get("c")) is not None
        }
        #: Aan welke kant van de grens de metingen op schijf staan, en wanneer die het laatst veranderde.
        self._kant_bewaard = self._kanten()
        self._kant_op = mono

        #: Het plan op schijf, en alleen dat bevestigt de integratie.
        self._bevestigd = self._plan["nr"] if self._plan else None
        self._gezien: str | None = None
        #: Vanaf hier tellen de 15 minuten: het laatste goede teken, of de start.
        self._sinds = mono
        self._goed_sinds: float | None = None
        self._laatst_goed_ms: int | None = None
        self._reden = "geen-antwoord"
        self._vorige = mono
        self._verstuurd: list[dict[str, Any]] = []
        self._regels_na = mono
        self.veranderd = False

        # ---- kamers die SunArc regelt (besluit 451)
        #: De kamers zoals SunArc ze noemt, met of de bewoner ze aanzette.
        self._kamers = lees_kamers(s.get("kamers")) or []
        self._telefoons = [x for x in _lijst(s.get("telefoons")) if isinstance(x, str) and _TELEFOON.fullmatch(x)]
        self.taal = "en" if s.get("taal") == "en" else "nl"
        #: Het laatste teken uit de app dat een bewoner het weer aanzette.
        self._verder: str | None = s.get("verder") if isinstance(s.get("verder"), str) else None
        #: Een bewoner zette het in Home Assistant uit; alleen een bewoner zet het weer aan.
        self._stop = s.get("stop") is True
        #: Te vaak uitgevallen vandaag: ook dan kiest een bewoner.
        self._wacht_bewoner = s.get("wacht_bewoner") is True
        #: Wat echt gezet moet worden, tot het apparaat zo staat.
        self._zetten = [x for x in _lijst(s.get("zetten")) if isinstance(x, dict) and mag(x.get("opdracht")) and x["opdracht"].get("echt") is True]
        self._beurt: dict[str, tuple[float, float]] = {x["opdracht"]["entiteit"]: (mono, mono + OPNIEUW_S) for x in self._zetten}
        #: Het verslag dat bij een opdracht hoort, zolang de regel nog niet bewaard is.
        self._verslagen: dict[str, dict[str, Any]] = {}
        self._meldingen: list[dict[str, Any]] = []
        self._proef_klaar: dict[str, Any] | None = None
        self._proef_vraag: dict[str, Any] | None = None

    # ---- de vraag en het antwoord

    @property
    def plan_nr(self) -> str | None:
        return self._plan["nr"] if self._plan else None

    @property
    def zou_regelen(self) -> bool:
        return self._aan is True

    def vraag(self, mono: float) -> dict[str, Any]:
        """De volgende vraag aan SunArc."""
        self._verstuurd = self._regels[:REGELS_PER_VRAAG] if mono >= self._regels_na else []
        # Staat het nieuwste plan nog niet op schijf, dan niet wachten maar het snel nog eens proberen.
        return {**self.tussendoor(), "wachtS": WACHT_S if self._bevestigd == self.plan_nr else 0, "meekijken": list(self._verstuurd)}

    def tussendoor(self) -> dict[str, Any]:
        """Een vraag tussendoor, zonder te wachten: SunArc moet meteen weten wat een bewoner koos."""
        return {
            "gezien": self._gezien,
            "bevestigd": self._bevestigd,
            "wachtS": 0,
            "integratie": {
                "vangnet": "wacht" if self._wacht_bewoner else "ingegrepen" if self._aan is False else "goed",
                "regelt": [k["id"] for k in self.kamers if k["regelt"]],
                "stop": self._stop,
                "proef": self._proef_klaar,
            },
        }

    # ---- wie regelt (besluit 451)

    @property
    def kamers(self) -> list[dict[str, Any]]:
        """Elke kamer, met of SunArc hem nu regelt. Zonder bewaard terugplan regelt SunArc niets."""
        mag_ = self._aan is True and not self._stop and not self._wacht_bewoner and self._bevestigd is not None
        return [{**k, "regelt": k["aan"] and mag_} for k in self._kamers]

    @property
    def aangezet(self) -> bool:
        """Zette de bewoner in SunArc minstens één kamer aan?"""
        return any(k["aan"] for k in self._kamers)

    @property
    def regelt(self) -> bool:
        return any(k["regelt"] for k in self.kamers)

    @property
    def telefoons(self) -> list[str]:
        return list(self._telefoons)

    def zet_stop(self) -> None:
        """Een bewoner zet het in Home Assistant uit: de volgende stap zet alles terug."""
        self._stop = True
        self.veranderd = True

    def zet_verder(self) -> bool:
        """Een bewoner zet het weer aan. Alleen als SunArc nu goed antwoordt."""
        if self._goed_sinds is None:
            return False
        self._ga_verder()
        return True

    def _ga_verder(self) -> None:
        self._stop = self._wacht_bewoner = self._ingegrepen = False
        self._gedaan = set()
        self._aan = True
        self._vergeet_open()
        self.veranderd = True

    def _vergeet_open(self) -> None:
        """SunArc regelt weer: wat er nog terug moest, hoeft niet meer."""
        for x in self._open:
            self._klaar(x["regel"])
        self._open, self._wacht, self._zetten = [], [], []
        self._open_tot, self._beurt, self._verslagen = {}, {}, {}

    def _volg_regelen(self, r: Any, goed: bool) -> None:
        """Welke kamers de bewoner in SunArc aanzette, en of hij het na een uitval weer aanzette."""
        kamers = lees_kamers(r.get("kamers")) if isinstance(r, dict) else None
        if kamers is None:
            # Een SunArc die dit niet kent, regelt niets.
            if goed and any(k["aan"] for k in self._kamers):
                self._kamers = [{**k, "aan": False} for k in self._kamers]
                self.veranderd = True
            return
        telefoons = [x for x in _lijst(r.get("telefoons")) if isinstance(x, str) and _TELEFOON.fullmatch(x)][:KAMERS_MAX]
        taal = "en" if r.get("taal") == "en" else "nl"
        if (kamers, telefoons, taal) != (self._kamers, self._telefoons, self.taal):
            self._kamers, self._telefoons, self.taal = kamers, telefoons, taal
            self.veranderd = True
        verder = r.get("verder")
        if goed and isinstance(verder, str) and _MERK.fullmatch(verder) and verder != self._verder:
            self._verder = verder
            self._ga_verder()
        p = r.get("proef")
        if goed and isinstance(p, dict) and isinstance(p.get("id"), str) and _MERK.fullmatch(p["id"]) and (self._proef_klaar or {}).get("id") != p["id"]:
            self._proef_vraag = p

    def neem_proef(self) -> dict[str, Any] | None:
        """De proef die nu gedaan moet worden, één keer."""
        p, self._proef_vraag = self._proef_vraag, None
        return p

    def proef_gedaan(self, uitkomst: dict[str, Any]) -> None:
        self._proef_klaar = uitkomst

    def neem_meldingen(self) -> list[dict[str, Any]]:
        m, self._meldingen = self._meldingen, []
        return m

    def _meld(self, soort: str, mislukt: list[str] | None = None) -> None:
        namen = [k["naam"] for k in self._kamers if k["aan"]]
        if namen:
            self._meldingen.append({"soort": soort, "kamers": namen, "mislukt": list(mislukt or [])})

    # ---- echt terugzetten (besluit 451)

    def _zet_klaar(self, o: dict[str, Any], v: dict[str, Any], blijf: bool, mono: float) -> None:
        """Een opdracht die nu telt. Zonder ``echt`` blijft het bij opschrijven."""
        if not UITVOEREN or o.get("echt") is not True or v["uitkomst"] != "zou-doen":
            return
        e = o["entiteit"]
        self._zetten = [x for x in self._zetten if x["opdracht"]["entiteit"] != e]
        self._zetten.append({"opdracht": {k: x for k, x in o.items() if k != "blijf"}, "blijf": blijf, "keer": 0})
        self._beurt[e] = (mono, mono + OPNIEUW_S)
        self._verslagen[e] = v

    def te_zetten(self, mono: float, nu_ms: int, lees: Callable[[str], Toestand | None]) -> list[tuple[dict[str, Any], Toestand]]:
        """Wat er nu naar een apparaat moet. Elke keer kijkt het eerst of de bewoner iets veranderde."""
        nu, over = [], []
        for x in self._zetten:
            o = x["opdracht"]
            e = o["entiteit"]
            beurt, tot = self._beurt[e]
            t = lees(e)
            uitkomst = beoordeel(o, t)
            if uitkomst == "al-goed" and x["keer"] > 0 and mono < beurt:
                # Sommige apparaten melden meteen wat gevraagd is. Pas na een minuut telt het.
                over.append(x)
                continue
            if uitkomst in ("al-goed", "bewoner", "geweigerd") or (mono >= tot and x.get("blijf") is not True):
                if x["keer"] == 0:
                    self._klaar({**self._regel("later", nu_ms, self._reden), "opdrachten": [_verslag(o, t)]})
                self._beurt.pop(e, None)
                self._verslagen.pop(e, None)
                self.veranderd = True
                continue
            over.append(x)
            if uitkomst == "zou-doen" and mono >= beurt and t is not None:
                nu.append((x, t))
        self._zetten = over
        return nu

    def gezet(self, x: dict[str, Any], t: Toestand, gelukt: bool, mono: float, nu_ms: int) -> None:
        """Home Assistant nam de opdracht aan, of niet. Daarna wordt nog nagekeken of het apparaat volgde."""
        o = x["opdracht"]
        e = o["entiteit"]
        self._beurt[e] = (mono + NAKIJKEN_S, self._beurt.get(e, (0, mono + OPNIEUW_S))[1])
        # Kwam alleen de stand aan en het doel nog niet, dan is dat niet de bewoner. Veel
        # apparaten onthouden per stand een eigen doel, dus dat is dan nog niet bekend.
        if "stand" in o["doe"] and ({"doelC", "minstensC"} & set(o["doe"])):
            aangekomen = t.stand == o["doe"]["stand"]
            o["ook"] = {"standen": [o["doe"]["stand"]], **({"doelC": t.doel} if aangekomen and t.doel is not None else {})}
        v = self._verslagen.pop(e, None)
        if gelukt:
            if v is not None:
                v["uitkomst"] = "gedaan"
            elif x["keer"] == 0 and (los := _verslag(o, t)) is not None:
                self._klaar({**self._regel("later", nu_ms, self._reden), "opdrachten": [{**los, "uitkomst": "gedaan"}]})
            x["keer"] += 1
        else:
            if v is not None:
                v["uitkomst"] = "onbereikbaar"
            for m in self._meldingen:
                m["mislukt"].append(e)
        self.veranderd = True

    def antwoord(self, status: int | None, inhoud: Any, mono: float, nu_ms: int) -> float:
        """Verwerk het antwoord (``None`` is geen antwoord). Geeft hoeveel seconden tot de volgende vraag."""
        # Stond Home Assistant zelf stil, dan zegt de verstreken tijd niets over SunArc.
        if mono - self._vorige > STIL_S:
            self._sinds = mono
            self._goed_sinds = None
        self._vorige = mono

        # Altijd, ook na een fout. Weigert SunArc een vraag om deze regels, dan gaat de
        # volgende zonder: anders blijft een goed teken weg, en lijkt SunArc uitgevallen.
        self._wis(inhoud if status == 200 and isinstance(inhoud, dict) and inhoud.get("versie") == TEKEN_VERSIE else {}, mono)

        if status is None or status >= 500:
            return self._fout("geen-antwoord", PAUZE_FOUT_S)
        if status != 200 or not isinstance(inhoud, dict) or isinstance(inhoud.get("versie"), bool) or inhoud.get("versie") != TEKEN_VERSIE:
            return self._fout("sleutel" if status == 401 else "telt-niet", PAUZE_LANG_S)

        gezien = inhoud.get("gezien")
        self._gezien = gezien if isinstance(gezien, str) and len(gezien) <= 160 else None

        oud = getal(inhoud.get("besluitOudS"))
        plan = lees_plan(inhoud.get("plan"))
        if inhoud.get("goed") is not True or oud is None or not 0 <= oud < BESLUIT_MAX_S or plan is None:
            self._volg_regelen(inhoud.get("regelen"), False)
            # Zonder kenmerk blijft de vraag niet open: dan rustig aan.
            return self._fout("telt-niet", PAUZE_S if self._gezien and inhoud.get("goed") is False else PAUZE_LANG_S)

        if self._plan != plan:
            self._plan = plan
            self._volg_plan(plan)
            self.veranderd = True
        if self._ingegrepen or self._gedaan:
            self._ingegrepen = False
            self._gedaan = set()
            self.veranderd = True
        if self._aan is None:
            self._aan = True
            self.veranderd = True
        self._sinds = mono
        self._laatst_goed_ms = nu_ms
        if self._goed_sinds is None:
            self._goed_sinds = mono
        self._volg_regelen(inhoud.get("regelen"), True)
        return PAUZE_S if self._gezien else PAUZE_LANG_S

    def _fout(self, reden: str, pauze: float) -> float:
        self._reden = reden
        self._goed_sinds = None
        return pauze

    def _wis(self, inhoud: dict[str, Any], mono: float) -> None:
        """Wis alleen wat bij SunArc op schijf staat, en wat SunArc nooit zal aannemen."""
        if not self._verstuurd:
            return
        verstuurd = {r["id"] for r in self._verstuurd}
        weg = {x for x in _lijst(inhoud.get("ontvangen")) if isinstance(x, str)} & verstuurd
        for i in _lijst(inhoud.get("geweigerd")):
            if isinstance(i, int) and not isinstance(i, bool) and 0 <= i < len(self._verstuurd):
                weg.add(self._verstuurd[i]["id"])
                _LOGGER.warning("SunArc nam een regel van het vangnet niet aan: %s", self._verstuurd[i].get("soort"))
        self._verstuurd = []
        if not weg:
            self._regels_na = mono + PAUZE_REGELS_S
            return
        self._regels = [r for r in self._regels if r["id"] not in weg]
        self.veranderd = True

    # ---- wat het vangnet zou doen

    def stap(self, mono: float, nu_ms: int, dag: str, lees: Callable[[str], Toestand | None], buiten: Callable[[str], Meting]) -> None:
        """Na elk antwoord: kijk of er iets zou gebeuren, en bewaar dat."""
        self._meet_buiten(mono, buiten)
        self._probeer_opnieuw(mono, lees)
        if self._plan is None or self._aan is None:
            return
        if (self._stop and self._aan) or mono - self._sinds >= INGRIJPEN_S:
            self._uitval(mono, nu_ms, lees)
        elif self._aan is False and not self._stop and not self._wacht_bewoner and self._goed_sinds is not None and mono - self._goed_sinds >= HERVATTEN_S:
            self._hervat(nu_ms, dag)
        self._kijk_wachtend(mono, nu_ms, lees)

    def _uitval(self, mono: float, nu_ms: int, lees: Callable[[str], Toestand | None]) -> None:
        assert self._plan is not None
        eerste = not self._ingegrepen
        # Na een eerdere uitval regelt SunArc het klimaat nog niet weer. Dan is een
        # opdracht van de regeling oud: een oude regeling kan het apparaat nu sturen.
        # Met de hand heeft altijd een eindtijd, en telt dus wel mee.
        regelde = self._aan is True
        nu: list[Any] = []
        for o in self._plan["opdrachten"]:
            vanaf = getal(o.get("vanafMs")) if isinstance(o, dict) else None
            if vanaf is not None and nu_ms < vanaf:
                continue
            if vanaf is None and (not eerste or (not regelde and _is_klimaat(o))):
                continue
            if _sleutel(o) in self._gedaan:
                continue
            self._gedaan.add(_sleutel(o))
            nu.append(o)
        if eerste:
            self._aan = False
            self._ingegrepen = True
            regel = self._schrijf("ingrijpen", nu, mono, nu_ms, lees)
            if regelde:
                echt = {o["entiteit"] for o in nu if mag(o) and "echt" in o}
                niet = [v["entiteit"] for v in regel["opdrachten"] if v["entiteit"] in echt and v["uitkomst"] in ("onbereikbaar", "geweigerd")]
                self._meld("uit" if self._stop else "ingrijpen", niet)
        elif nu:
            self._schrijf("eindtijd", nu, mono, nu_ms, lees)

    def _hervat(self, nu_ms: int, dag: str) -> None:
        if self._hervat_dag != dag:
            self._hervat_dag, self._hervat_keer = dag, 0
        mocht = self._hervat_keer < HERVATTEN_PER_DAG
        if mocht:
            self._hervat_keer += 1
        # Bij niet-hervatten zet een bewoner hem weer aan. Regelt SunArc nergens iets,
        # dan telt het alsof dat meteen gebeurt: anders ziet het vangnet de volgende
        # uitval niet.
        if mocht or not self.aangezet:
            self._aan = True
            self._vergeet_open()
        else:
            self._wacht_bewoner = True
        self._meld("verder" if mocht else "wacht")
        self._klaar(self._regel("hervatten" if mocht else "niet-hervatten", nu_ms, None))

    def _schrijf(self, soort: str, opdrachten: list[Any], mono: float, nu_ms: int, lees: Callable[[str], Toestand | None]) -> dict[str, Any]:
        regel = self._regel(soort, nu_ms, None if self._stop else self._reden)
        open_: list[Any] = []
        for o in opdrachten:
            if not mag(o):
                v = _verslag(o, None)
                if v is not None:
                    regel["opdrachten"].append(v)
                continue
            self._laat_los(o["entiteit"])
            nu, v, klaar, uit = self._kies(o, lees(o["entiteit"]), False, mono)
            if v is None:
                continue
            regel["opdrachten"].append(v)
            self._zet_klaar(nu, v, "blijf" in o, mono)
            if klaar:
                continue
            if "blijf" in o:
                self._wacht.append({"opdracht": o, "uit": uit})
            elif v["uitkomst"] == "wacht":
                # Hier beslist een oude regeling: één keer kijken, en niet wachten.
                v["uitkomst"] = "niet-koud"
            elif v["uitkomst"] == "onbereikbaar":
                open_.append(nu)
        if not open_:
            self._klaar(regel)
            return regel
        self._open.append({"regel": regel, "open": open_})
        self._open_tot[regel["id"]] = mono + OPNIEUW_S
        self.veranderd = True
        return regel

    def _probeer_opnieuw(self, mono: float, lees: Callable[[str], Toestand | None]) -> None:
        """Wat niet bereikbaar was: een uur lang opnieuw. Elke keer kijkt het eerst of de bewoner iets veranderde."""
        over = []
        for x in self._open:
            regel, nog = x["regel"], []
            for o in x["open"]:
                v = _verslag(o, lees(o["entiteit"]))
                if v is None or v["uitkomst"] == "onbereikbaar":
                    nog.append(o)
                    continue
                self._zet_klaar(o, v, False, mono)
                regel["opdrachten"] = [
                    (v.update({"buiten": r["buiten"]} if "buiten" in r else {}) or v) if r["entiteit"] == v["entiteit"] and r["uitkomst"] == "onbereikbaar" else r
                    for r in regel["opdrachten"]
                ]
                self.veranderd = True
            x["open"] = nog
            if nog and mono < self._open_tot[regel["id"]]:
                over.append(x)
                continue
            self._open_tot.pop(regel["id"], None)
            self._klaar(regel)
        self._open = over

    # ---- wachten op kou, en een hoofdverwarming blijven proberen

    def _meet_buiten(self, mono: float, buiten: Callable[[str], Meting]) -> None:
        """Meet elke ronde, ook als alles goed gaat: dan is bij het ingrijpen al bekend hoe lang het koud is."""
        plan = self._plan["opdrachten"] if self._plan else []
        nodig = {_meting(o) for o in (*plan, *(w["opdracht"] for w in self._wacht)) if _wacht_op_kou(o)}
        waarden = {entiteit: buiten(entiteit) for entiteit in {e for e, _ in nodig}}
        self._buiten = {k: self._buiten.get(k) or Buitenmeting(k[1], mono) for k in nodig}
        for (entiteit, _), b in self._buiten.items():
            b.meet(mono, waarden[entiteit])
        # Alleen warm of koud is na een herstart van belang. Schommelt het rond de grens, dan niet elke keer.
        if self._kanten() != self._kant_bewaard and mono - self._kant_op >= KOUD_S:
            self._kant_op = mono
            self.veranderd = True

    def _wachtend(self) -> dict[tuple[str, float], Buitenmeting]:
        """De metingen waar nu een opdracht op wacht, en die al iets maten."""
        nodig = {_meting(w["opdracht"]) for w in self._wacht if "buiten" in w["opdracht"]}
        return {k: b for k, b in self._buiten.items() if k in nodig and b.laatste is not None}

    def _kanten(self) -> dict[tuple[str, float], bool]:
        return {k: b.koud for k, b in self._wachtend().items()}

    def _buiten_nu(self, o: dict[str, Any], mono: float) -> dict[str, Any]:
        b = self._buiten[_meting(o)]
        return {"c": b.laatste, "waarom": b.oordeel(mono)}

    def _kies(self, o: dict[str, Any], t: Toestand | None, uit: bool, mono: float) -> tuple[dict[str, Any], dict[str, Any] | None, bool, bool]:
        """Wat er nu met een opdracht zou gebeuren.

        Geeft de opdracht die nu telt, het verslag, of het daarmee klaar is, en of
        het vangnet het apparaat uitzette. ``uit`` is of het dat al eerder deed.
        """
        buiten = self._buiten_nu(o, mono) if "buiten" in o else None
        te_warm = buiten is not None and buiten["waarom"] == "wacht"
        eerst_uit = te_warm and "anders" in o and not uit
        nu = _zonder_buiten(o, "anders" if eerst_uit else "doe")
        v = _verslag(nu, t)
        if v is None:
            return nu, None, True, uit
        if uit and v["uitkomst"] == "bewoner":
            # Na de overstap staat hij nu uit. Tijdens het meekijken kan hij nog staan zoals hij was.
            v["uitkomst"] = beoordeel({**nu, "gezet": {"standen": ["off"]}}, t)
        if buiten is not None:
            v["buiten"] = buiten
        if eerst_uit:
            # Stond hij al uit, dan deed de bewoner dat, en is het klaar.
            return nu, v, v["uitkomst"] not in ("zou-doen", "onbereikbaar"), v["uitkomst"] == "zou-doen"
        if te_warm and v["uitkomst"] not in ("bewoner", "al-goed"):
            # Of het apparaat bereikbaar is en het kan, telt pas als het koud genoeg is.
            v["uitkomst"] = "wacht"
        return nu, v, v["uitkomst"] not in ("wacht", "onbereikbaar"), uit

    def _volg_plan(self, plan: dict[str, Any]) -> None:
        """SunArc is er weer maar hervat nog niet: wat wacht, volgt het nieuwe plan, zoals een vakantiedoel.

        Staat het apparaat er niet meer in, dan blijft het wachten: na een lange
        stilte weet SunArc niet meer wat hij zette. Staat het er zonder ``blijf``
        in, dan stopt het wachten, zoals bij een oude regeling.
        """
        nieuw = {o["entiteit"]: o for o in plan["opdrachten"] if mag(o) and o.get("vanafMs") is None}
        for w in self._wacht:
            w["opdracht"] = nieuw.get(w["opdracht"]["entiteit"], w["opdracht"])
        self._wacht = [w for w in self._wacht if "blijf" in w["opdracht"]]

    def _laat_los(self, entiteit: str) -> None:
        """Eén opdracht per apparaat: een nieuwe vervangt wat er nog wachtte."""
        self._wacht = [w for w in self._wacht if w["opdracht"]["entiteit"] != entiteit]
        self._zetten = [x for x in self._zetten if x["opdracht"]["entiteit"] != entiteit]
        for x in self._open:
            x["open"] = [o for o in x["open"] if o["entiteit"] != entiteit]

    def _kijk_wachtend(self, mono: float, nu_ms: int, lees: Callable[[str], Toestand | None]) -> None:
        """Is het apparaat er weer, en is het koud genoeg? Hier is geen uur de grens, en elke ronde wint de bewoner."""
        over, gebeurd = [], []
        for w in self._wacht:
            o = w["opdracht"]
            nu, v, klaar, uit = self._kies(o, lees(o["entiteit"]), w["uit"], mono)
            if v is not None:
                self._zet_klaar({**{k: x for k, x in nu.items() if k != "ook"}, "gezet": {"standen": ["off"]}} if w["uit"] else nu, v, True, mono)
            if v is not None and (klaar or uit != w["uit"]):
                gebeurd.append(v)
            if not klaar:
                over.append({"opdracht": o, "uit": uit})
        self._wacht = over
        if gebeurd:
            self._klaar({**self._regel("later", nu_ms, self._reden), "opdrachten": gebeurd})

    def _regel(self, soort: str, nu_ms: int, reden: str | None) -> dict[str, Any]:
        return {
            "id": str(uuid.uuid4()),
            "soort": soort,
            "opMs": nu_ms,
            "laatstGoedMs": self._laatst_goed_ms,
            "reden": reden,
            "plan": self.plan_nr,
            "opdrachten": [],
        }

    def _klaar(self, regel: dict[str, Any]) -> None:
        self.veranderd = True
        if len(self._regels) >= REGELS_MAX:
            _LOGGER.warning("Het vangnet bewaart hooguit %s regels; deze past er niet meer bij", REGELS_MAX)
            return
        self._regels.append(regel)

    # ---- bewaren

    def staat(self) -> dict[str, Any]:
        """Alles wat een herstart moet overleven, als losse kopie: het bewaren gebeurt in een andere draad."""
        return json.loads(
            json.dumps(
                {
                    "versie": 1,
                    "plan": self._plan,
                    "aan": self._aan,
                    "ingegrepen": self._ingegrepen,
                    "gedaan": sorted(self._gedaan),
                    "hervat": {"dag": self._hervat_dag, "keer": self._hervat_keer},
                    "regels": self._regels,
                    "open": self._open,
                    "wacht": self._wacht,
                    "kamers": self._kamers,
                    "telefoons": self._telefoons,
                    "taal": self.taal,
                    "verder": self._verder,
                    "stop": self._stop,
                    "wacht_bewoner": self._wacht_bewoner,
                    "zetten": self._zetten,
                    "buiten": [{"entiteit": k[0], "onderC": k[1], "c": b.laatste} for k, b in sorted(self._wachtend().items())],
                }
            )
        )

    def bewaard(self, staat: dict[str, Any]) -> None:
        """Deze staat staat op schijf; pas nu bevestigt de integratie het plan."""
        self._bevestigd = staat["plan"]["nr"] if staat["plan"] else None
        self._kant_bewaard = {(b["entiteit"], b["onderC"]): b["c"] < b["onderC"] for b in staat["buiten"]}


def lees_kamers(x: Any) -> list[dict[str, Any]] | None:
    """De kamers uit het antwoord van SunArc of uit het bestand, of None als het er geen zijn."""
    if not isinstance(x, list) or len(x) > KAMERS_MAX:
        return None
    for k in x:
        if not isinstance(k, dict) or not isinstance(k.get("aan"), bool):
            return None
        if not all(isinstance(k.get(w), str) and _KAMER.fullmatch(k[w]) for w in ("id", "naam")):
            return None
    return [{"id": k["id"], "naam": k["naam"], "aan": k["aan"]} for k in x]


def _lijst(x: Any) -> list[Any]:
    return x if isinstance(x, list) else []


def _is_klimaat(o: Any) -> bool:
    return isinstance(o, dict) and str(o.get("entiteit")).startswith("climate.")


def _open_klopt(x: Any) -> bool:
    """Een open regel uit het bestand, met opdrachten die het vangnet nog steeds kent."""
    if not isinstance(x, dict) or not isinstance(x.get("regel"), dict) or not isinstance(x.get("open"), list):
        return False
    r = x["regel"]
    return (
        isinstance(r.get("id"), str)
        and isinstance(r.get("opdrachten"), list)
        and all(isinstance(v, dict) and "entiteit" in v and "uitkomst" in v for v in r["opdrachten"])
        and all(mag(o) for o in x["open"])
    )


def _wacht_klopt(x: Any) -> bool:
    return isinstance(x, dict) and set(x) == {"opdracht", "uit"} and isinstance(x["uit"], bool) and mag(x["opdracht"]) and "blijf" in x["opdracht"]


# ------------------------------------------------------------------- het bestand

#: Na een herlaad kan de vorige ronde nog bezig zijn met schrijven.
_SLOT = threading.Lock()


def lees_bestand(pad: str | Path) -> dict[str, Any] | None:
    """Wat er bewaard is, of None. Een kapot bestand is hetzelfde als geen bestand, maar dan wel met een melding in het log."""
    with _SLOT:
        try:
            inhoud = json.loads(Path(pad).read_text(encoding="utf-8"))
        except FileNotFoundError:
            return None
        except (OSError, ValueError) as fout:
            _LOGGER.warning("Het bestand van het vangnet is niet te lezen: %s", fout)
            return None
    return inhoud if isinstance(inhoud, dict) else None


def schrijf_bestand(pad: str | Path, staat: dict[str, Any]) -> bool:
    """Schrijf eerst naast het bestand, tot het echt op schijf staat, en wissel dan om.

    Niet met de opslag van Home Assistant: die meldt een mislukte schrijfactie
    niet terug, en dan zou de integratie een plan bevestigen dat er niet staat.
    """
    doel = Path(pad)
    nieuw = doel.with_name(f"{doel.name}.nieuw")
    with _SLOT:
        try:
            doel.parent.mkdir(parents=True, exist_ok=True)
            with nieuw.open("w", encoding="utf-8") as f:
                json.dump(staat, f, ensure_ascii=False)
                f.flush()
                os.fsync(f.fileno())
            os.replace(nieuw, doel)
            if os.name == "posix":
                # Ook de omwisseling zelf moet een stroomstoring overleven.
                fd = os.open(doel.parent, os.O_RDONLY)
                try:
                    os.fsync(fd)
                finally:
                    os.close(fd)
        except (OSError, ValueError) as fout:
            _LOGGER.warning("Het vangnet kon zijn bestand niet bewaren: %s", fout)
            return False
    return True


def wis_bestand(pad: str | Path) -> None:
    with _SLOT:
        Path(pad).unlink(missing_ok=True)


# ---------------------------------------------------------------------- de ronde


@dataclass(frozen=True)
class Omgeving:
    """Alles wat het vangnet van Home Assistant krijgt."""

    #: Stelt de vraag aan SunArc: de status (None is geen antwoord) en de inhoud.
    stel: Callable[[dict[str, Any]], Awaitable[tuple[int | None, Any]]]
    lees: Callable[[str], Toestand | None]
    #: De buitentemperatuur van deze sensor of weerentiteit.
    buiten: Callable[[str], Meting]
    bewaar: Callable[[dict[str, Any]], Awaitable[bool]]
    slaap: Callable[[float], Awaitable[None]]
    mono: Callable[[], float]
    nu_ms: Callable[[], int]
    #: De dag van vandaag in de tijdzone van het huis.
    dag: Callable[[], str]
    #: Eén dienst van ``climate`` op één apparaat (besluit 451). None: alleen meekijken.
    zet: Callable[[str, str, dict[str, Any]], Awaitable[None]] | None = None
    #: Een melding in Home Assistant en op de telefoons: de soort, de kamers en wat niet lukte.
    meld: Callable[[dict[str, Any]], Awaitable[None]] | None = None
    #: Er kan iets veranderd zijn aan wie er regelt.
    toon: Callable[[], None] | None = None


async def ronde(v: Vangnet, o: Omgeving, slot: asyncio.Lock | None = None) -> float:
    """Eén vraag, met wat eruit volgt. Geeft hoeveel seconden tot de volgende."""
    try:
        status, inhoud = await o.stel(v.vraag(o.mono()))
    except Exception as fout:  # noqa: BLE001
        # Ook een onverwachte fout is geen antwoord. Anders telt de stilte niet door.
        _LOGGER.debug("De vraag aan SunArc lukte niet: %r", fout)
        status, inhoud = None, None
    async with slot or asyncio.Lock():
        pauze = v.antwoord(status, inhoud, o.mono(), o.nu_ms())
        gelukt = await verwerk(v, o)
    # Het oude plan blijft bevestigd; de volgende ronde probeert het opnieuw.
    return pauze if gelukt else max(pauze, PAUZE_FOUT_S)


async def verwerk(v: Vangnet, o: Omgeving) -> bool:
    """Kijkt wat er moet gebeuren, doet het, en bewaart het. False als bewaren niet lukte."""

    def lees(entiteit: str) -> Toestand | None:
        try:
            return o.lees(entiteit)
        except Exception as fout:  # noqa: BLE001
            # Eén raar apparaat houdt de rest van het plan niet tegen.
            _LOGGER.debug("De stand van een apparaat lezen lukte niet: %r", fout)
            return None

    def buiten(entiteit: str) -> Meting:
        try:
            return o.buiten(entiteit)
        except Exception as fout:  # noqa: BLE001
            _LOGGER.debug("De buitentemperatuur lezen lukte niet: %r", fout)
            return Meting(None)

    v.stap(o.mono(), o.nu_ms(), o.dag(), lees, buiten)
    if o.zet is not None:
        # Tegelijk: één apparaat dat niet antwoordt, houdt de rest niet op.
        nu = v.te_zetten(o.mono(), o.nu_ms(), lees)
        uit = await asyncio.gather(*(_zet(o, x["opdracht"]["entiteit"], x["opdracht"]["doe"], t) for x, t in nu))
        for (x, t), gelukt in zip(nu, uit, strict=True):
            v.gezet(x, t, gelukt, o.mono(), o.nu_ms())
        if (p := v.neem_proef()) is not None:
            v.proef_gedaan(await proef(o, p, lees))
    for m in v.neem_meldingen():
        if o.meld is not None:
            try:
                await o.meld(m)
            except Exception as fout:  # noqa: BLE001
                _LOGGER.warning("Een melding over het vangnet versturen lukte niet: %r", fout)
    goed = True
    if v.veranderd:
        staat = v.staat()
        goed = await o.bewaar(staat)
        if goed:
            v.veranderd = False
            v.bewaard(staat)
    if o.toon is not None:
        o.toon()
    return goed


async def _zet(o: Omgeving, entiteit: str, doe: dict[str, Any], t: Toestand) -> bool:
    assert o.zet is not None
    try:
        for dienst, data in stappen(doe, t):
            await o.zet(entiteit, dienst, data)
    except Exception as fout:  # noqa: BLE001
        _LOGGER.warning("Het vangnet kon %s niet terugzetten: %s", entiteit, fout)
        return False
    return True


def _mag_proef(a: Any, t: Toestand | None) -> bool:
    """De proef verzet hooguit een graad, en zet niets aan of uit."""
    if not isinstance(a, dict) or not isinstance(a.get("entiteit"), str) or not a["entiteit"].startswith("climate.") or not _ENTITEIT.fullmatch(a["entiteit"]):
        return False
    doe = a.get("doe")
    if t is None or t.stand in ("unavailable", "unknown") or not isinstance(doe, dict):
        return False
    if set(doe) == {"stand"}:
        return doe["stand"] == t.stand
    c = getal(doe.get("doelC"))
    return set(doe) == {"doelC"} and c is not None and t.doel is not None and abs(c - t.doel) <= PROEF_MAX_C and _kan(a["entiteit"], doe, t)


async def proef(o: Omgeving, p: dict[str, Any], lees: Callable[[str], Toestand | None]) -> dict[str, Any]:
    """De proef met het vangnet: elk apparaat even verzetten en weer terug, en kijken of het volgt."""

    async def volgt(entiteit: str, doel: float) -> bool:
        for _ in range(PROEF_S):
            t = lees(entiteit)
            if t is not None and t.doel is not None and _bijna(t.doel, doel):
                return True
            await o.slaap(1)
        return False

    async def een(a: Any) -> str | None:
        entiteit = a.get("entiteit") if isinstance(a, dict) else None
        t = lees(entiteit) if isinstance(entiteit, str) else None
        if not _mag_proef(a, t):
            return entiteit if isinstance(entiteit, str) else ""
        assert t is not None
        assert o.zet is not None
        if "doelC" not in a["doe"]:
            # Hij staat uit: alleen kijken of Home Assistant de opdracht aanneemt.
            try:
                await o.zet(entiteit, "set_hvac_mode", {"hvac_mode": t.stand})
            except Exception:  # noqa: BLE001
                return entiteit
            return None
        heen = await _zet(o, entiteit, a["doe"], t) and await volgt(entiteit, a["doe"]["doelC"])
        # Altijd terug, ook als het heen niet lukte.
        nu = lees(entiteit) or t
        terug = await _zet(o, entiteit, {"doelC": t.doel}, nu) and await volgt(entiteit, t.doel)
        return None if heen and terug else entiteit

    apparaten = _lijst(p.get("apparaten"))
    mislukt = [e for e in await asyncio.gather(*(een(a) for a in apparaten)) if e is not None]
    goed = bool(apparaten) and not mislukt
    return {"id": p["id"], "goed": goed, "mislukt": [e for e in mislukt if _ENTITEIT.fullmatch(e)]}


async def draai(v: Vangnet, o: Omgeving, slot: asyncio.Lock | None = None) -> None:
    """Blijft vragen tot de integratie stopt. Een fout in een ronde stopt het vangnet niet."""
    vorige = ""
    slot = slot or asyncio.Lock()
    while True:
        try:
            pauze = await ronde(v, o, slot)
            vorige = ""
        except Exception as fout:  # noqa: BLE001
            pauze = PAUZE_FOUT_S
            # Dezelfde fout één keer, want dit komt elke paar seconden langs.
            if repr(fout) != vorige:
                vorige = repr(fout)
                _LOGGER.exception("Het vangnet kon een ronde niet afmaken")
        await o.slaap(pauze)
