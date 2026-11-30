"""Het vangnet (besluit 363): wat er terug zou moeten als SunArc uitvalt.

De integratie haalt steeds een teken van leven bij SunArc op en bewaart het
terugplan op de schijf van Home Assistant. Blijft een goed teken 15 minuten
weg, dan kijkt ze per apparaat wat ze zou doen, en bewaart dat voor SunArc.

**Tot de overstap kijkt het alleen mee.** In dit bestand staat niets waarmee een
apparaat kan schakelen: het leest standen en schrijft zijn eigen bestand. Met
``UITVOEREN`` open start het vangnet niet. Echt uitvoeren vraagt een nieuw
besluit, en code die er nu nog niet is.

Zonder Home Assistant te importeren, zodat alle regels los te toetsen zijn. De
klok, de standen, de vraag aan SunArc en het bewaren komen van buiten.
"""

from __future__ import annotations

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

#: Het slot op uitvoeren. Blijft dicht tot er een besluit voor de overstap is.
UITVOEREN = False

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


def mag(o: Any) -> bool:
    """Is dit een opdracht die het vangnet kent? Al het andere weigert het, ook als het in het plan staat."""
    if not isinstance(o, dict) or not isinstance(o.get("entiteit"), str) or not _ENTITEIT.fullmatch(o["entiteit"]):
        return False
    gezet, doe, vanaf = o.get("gezet"), o.get("doe"), o.get("vanafMs")
    if vanaf is not None and getal(vanaf) is None:
        return False
    if not isinstance(gezet, dict) or not isinstance(gezet.get("standen"), list) or not all(isinstance(s, str) for s in gezet["standen"]):
        return False
    if "doelC" in gezet and getal(gezet["doelC"]) is None:
        return False
    # Zonder stand en zonder doel klopt elk apparaat: dan is niet te zien of de bewoner iets veranderde.
    if not gezet["standen"] and "doelC" not in gezet:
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
    if not _als_gezet(o["gezet"], t):
        return "bewoner"
    return "zou-doen" if _kan(o["entiteit"], o["doe"], t) else "geweigerd"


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
        return {
            "gezien": self._gezien,
            "bevestigd": self._bevestigd,
            "wachtS": WACHT_S if self._bevestigd == self.plan_nr else 0,
            "meekijken": list(self._verstuurd),
        }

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
        if mono - self._sinds >= INGRIJPEN_S:
            self._uitval(mono, nu_ms, lees)
        elif self._aan is False and self._goed_sinds is not None and mono - self._goed_sinds >= HERVATTEN_S:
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
            self._schrijf("ingrijpen", nu, mono, nu_ms, lees)
        elif nu:
            self._schrijf("eindtijd", nu, mono, nu_ms, lees)

    def _hervat(self, nu_ms: int, dag: str) -> None:
        if self._hervat_dag != dag:
            self._hervat_dag, self._hervat_keer = dag, 0
        mocht = self._hervat_keer < HERVATTEN_PER_DAG
        if mocht:
            self._hervat_keer += 1
        # Bij niet-hervatten moet na de overstap een bewoner hem aanzetten. Dat kan
        # tijdens het meekijken niet, dus telt het alsof dat meteen gebeurt. Anders
        # ziet het vangnet de volgende uitval niet.
        self._aan = True
        for x in self._open:
            self._klaar(x["regel"])
        self._open = []
        self._open_tot = {}
        self._wacht = []
        self._klaar(self._regel("hervatten" if mocht else "niet-hervatten", nu_ms, None))

    def _schrijf(self, soort: str, opdrachten: list[Any], mono: float, nu_ms: int, lees: Callable[[str], Toestand | None]) -> None:
        regel = self._regel(soort, nu_ms, self._reden)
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
            return
        self._open.append({"regel": regel, "open": open_})
        self._open_tot[regel["id"]] = mono + OPNIEUW_S
        self.veranderd = True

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
                regel["opdrachten"] = [
                    {**v, **({"buiten": r["buiten"]} if "buiten" in r else {})} if r["entiteit"] == v["entiteit"] and r["uitkomst"] == "onbereikbaar" else r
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
        for x in self._open:
            x["open"] = [o for o in x["open"] if o["entiteit"] != entiteit]

    def _kijk_wachtend(self, mono: float, nu_ms: int, lees: Callable[[str], Toestand | None]) -> None:
        """Is het apparaat er weer, en is het koud genoeg? Hier is geen uur de grens, en elke ronde wint de bewoner."""
        over, gebeurd = [], []
        for w in self._wacht:
            o = w["opdracht"]
            _, v, klaar, uit = self._kies(o, lees(o["entiteit"]), w["uit"], mono)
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
                    "buiten": [{"entiteit": k[0], "onderC": k[1], "c": b.laatste} for k, b in sorted(self._wachtend().items())],
                }
            )
        )

    def bewaard(self, staat: dict[str, Any]) -> None:
        """Deze staat staat op schijf; pas nu bevestigt de integratie het plan."""
        self._bevestigd = staat["plan"]["nr"] if staat["plan"] else None
        self._kant_bewaard = {(b["entiteit"], b["onderC"]): b["c"] < b["onderC"] for b in staat["buiten"]}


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
    """Alles wat het vangnet van Home Assistant krijgt. Er zit niets bij waarmee het kan schakelen."""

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


async def ronde(v: Vangnet, o: Omgeving) -> float:
    """Eén vraag, met wat eruit volgt. Geeft hoeveel seconden tot de volgende."""
    try:
        status, inhoud = await o.stel(v.vraag(o.mono()))
    except Exception as fout:  # noqa: BLE001
        # Ook een onverwachte fout is geen antwoord. Anders telt de stilte niet door.
        _LOGGER.debug("De vraag aan SunArc lukte niet: %r", fout)
        status, inhoud = None, None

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

    pauze = v.antwoord(status, inhoud, o.mono(), o.nu_ms())
    v.stap(o.mono(), o.nu_ms(), o.dag(), lees, buiten)
    if v.veranderd:
        staat = v.staat()
        if await o.bewaar(staat):
            v.veranderd = False
            v.bewaard(staat)
        else:
            # Het oude plan blijft bevestigd; de volgende ronde probeert het opnieuw.
            pauze = max(pauze, PAUZE_FOUT_S)
    return pauze


async def draai(v: Vangnet, o: Omgeving) -> None:
    """Blijft vragen tot de integratie stopt. Een fout in een ronde stopt het vangnet niet."""
    vorige = ""
    while True:
        try:
            pauze = await ronde(v, o)
            vorige = ""
        except Exception as fout:  # noqa: BLE001
            pauze = PAUZE_FOUT_S
            # Dezelfde fout één keer, want dit komt elke paar seconden langs.
            if repr(fout) != vorige:
                vorige = repr(fout)
                _LOGGER.exception("Het vangnet kon een ronde niet afmaken")
        await o.slaap(pauze)
