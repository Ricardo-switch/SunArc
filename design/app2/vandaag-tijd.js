/*
 * Schets Vandaag door de tijd (17-12-2026), de gedeelde kern van twee eindbeelden:
 * Wand-Vandaag-Huis (met een licht huis) en Wand-Vandaag-Linten (zonder huis).
 *
 * Tijd in uren vanaf vandaag 00:00: van 06:00 vandaag (6) tot 09:00 morgen (33).
 * Tot nu (16:40) een voorbeeldmeting; daarna rekent het thermisch model vooruit
 * met de echte cijfers van de NAS (api/thermisch, 16-12): afkoelen, zon, airco.
 * Het verwarmen door de cv (+1,4° per uur) en de badkamerthermostaat (+1,0) zijn
 * nog niet geleerd: in dit eindbeeld een voorbeeld, zo ziet het eruit als het model ze kent.
 */
(function () {
  const NU = 16 + 40 / 60;
  const BEGIN = 6;
  const EIND = 33;
  const STAP = 1 / 12; // vijf minuten
  const OP = 8 + 45 / 60; // zon op en onder, 17 december
  const ONDER = 16 + 28 / 60;

  const nl = (n, d = 1) => n.toLocaleString('nl-NL', { minimumFractionDigits: d, maximumFractionDigits: d });
  const klok = (t) => { const m = Math.round((((t % 24) + 24) % 24) * 60); return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
  const dagVan = (t) => (t >= 24 ? 'morgen' : 'vandaag');
  const lerpReeks = (punten) => (t) => {
    if (t <= punten[0][0]) return punten[0][1];
    for (let i = 1; i < punten.length; i++) {
      const [t1, v1] = punten[i];
      const [t0, v0] = punten[i - 1];
      if (t <= t1) { const f = (t - t0) / (t1 - t0); const g = f * f * (3 - 2 * f); return v0 + (v1 - v0) * g; }
    }
    return punten.at(-1)[1];
  };

  // Buiten (uit het weer van Open-Meteo, 17-12) en de zon in kW.
  const buiten = lerpReeks([[6, 7], [9, 7.4], [12, 8.6], [14, 8.9], [16.7, 8], [20, 7.8], [24, 7.6], [28, 7.7], [31, 7.5], [33, 7.8]]);
  const zon = (t) => {
    const d = t >= 24 ? t - 24 : t;
    if (d < OP || d > ONDER) return 0;
    const f = (d - OP) / (ONDER - OP);
    const piek = t >= 24 ? 0.3 : 0.42;
    const wolk = t >= 24 ? 1 : 1 - 0.35 * Math.exp(-(((d - 11.2) / 0.6) ** 2)) - 0.25 * Math.exp(-(((d - 14.8) / 0.5) ** 2));
    return Math.max(0, piek * Math.sin(Math.PI * f) ** 1.6 * wolk);
  };

  const KAMERS = {
    woonkamer: {
      naam: 'Woonkamer', goed: [20, 25], k: 0.009, zonPerKw: 0.21, uren: 917,
      verwarmer: { naam: 'Cv', perUur: 1.4, geleerd: false },
      gemeten: [[6, 20.6], [7, 20.5], [8, 20.4], [9, 20.8], [10, 21.0], [11, 21.1], [12, 21.2], [13, 21.3], [14, 21.4], [15, 21.2], [16, 21.0], [NU, 20.9]],
      // Wat de regeling wil: tot 23:00 20,2°, 's nachts 19,5°, morgen om 07:30 21°.
      wil: (t) => (t < 23 ? 20.2 : t < 30.25 ? 19.5 : 21),
      extra: [{ naam: 'Airco', perUur: 1.72, zeker: 3 }, { naam: 'Airco koelt', perUur: -0.31, zeker: 3 }],
      apparatenVoorbij: [
        { naam: 'Cv', van: 8, tot: 8.8 },
        { naam: 'Radiatorknop keuken', van: 6, tot: 8.33 },
        { naam: 'Airco woonkamer', van: 11.67, tot: 12.33 },
        { naam: 'Radiatorknop keuken', van: 16.2, tot: NU },
      ],
    },
    badkamer: {
      naam: 'Badkamer', goed: null, k: 0.0047, zonPerKw: 0.05, uren: 525,
      verwarmer: { naam: 'Thermostaat', perUur: 1.0, geleerd: false },
      gemeten: [[6, 18.4], [7, 18.9], [8, 19.0], [9, 18.8], [10, 18.6], [11, 18.5], [12, 18.6], [13, 18.5], [14, 18.6], [15, 18.9], [16, 18.7], [NU, 18.6]],
      wil: (t) => (t >= 29 && t < 31.25 ? 20 : null),
      extra: [],
      apparatenVoorbij: [{ naam: 'Thermostaat', van: 6, tot: 6.66 }, { naam: 'Thermostaat', van: 15, tot: 16 }],
    },
    wasruimte: {
      naam: 'Wasruimte', goed: [19, 25], k: 0.0108, zonPerKw: 0.29, uren: 673,
      verwarmer: null,
      gemeten: [[6, 19.0], [7, 19.0], [8, 18.9], [9, 18.9], [10, 19.1], [11, 19.4], [12, 19.5], [13, 19.4], [14, 19.3], [15, 19.3], [16, 19.2], [NU, 19.2]],
      wil: () => null,
      extra: [{ naam: 'Airco koelt', perUur: -0.59, zeker: 2 }],
      apparatenVoorbij: [{ naam: 'Droger', van: 13.33, tot: 15.08 }],
    },
  };

  // Vooruitrekenen: per vijf minuten, met de regeling (aan onder wil − 0,05, uit boven wil + 0,25).
  for (const k of Object.values(KAMERS)) {
    k.halfDagen = Math.log(2) / k.k / 24;
    const voorbij = lerpReeks(k.gemeten);
    const reeks = [];
    const kaal = []; // zonder verwarming
    const aan = [];
    let T = voorbij(NU);
    let Tk = T;
    let brandt = false;
    for (let t = BEGIN; t <= EIND + 1e-9; t += STAP) {
      if (t <= NU) { reeks.push([t, voorbij(t)]); kaal.push([t, voorbij(t)]); continue; }
      const wil = k.wil(t);
      if (k.verwarmer && wil != null) {
        if (!brandt && T < wil - 0.05) { brandt = true; aan.push({ van: t, tot: t }); }
        if (brandt && T >= wil + 0.25) brandt = false;
      } else brandt = false;
      if (brandt) aan.at(-1).tot = t + STAP;
      const dT = -k.k * (T - buiten(t)) + k.zonPerKw * zon(t) + (brandt ? k.verwarmer.perUur : 0);
      T += dT * STAP;
      Tk += (-k.k * (Tk - buiten(t)) + k.zonPerKw * zon(t)) * STAP;
      reeks.push([t, T]);
      kaal.push([t, Tk]);
    }
    k.reeks = reeks;
    k.kaal = kaal;
    k.plan = aan;
    k.T = (t) => { const i = Math.max(0, Math.min(reeks.length - 1, Math.round((t - BEGIN) / STAP))); return reeks[i][1]; };
    k.Tkaal = (t) => { const i = Math.max(0, Math.min(kaal.length - 1, Math.round((t - BEGIN) / STAP))); return kaal[i][1]; };
    k.brandtOp = (t) => (t <= NU ? k.apparatenVoorbij.some((a) => a.van <= t && t <= a.tot && a.naam !== 'Droger' && a.naam !== 'Airco woonkamer') : aan.some((a) => a.van <= t && t <= a.tot));
  }

  // Wat er gebeurde en wat er komt, op één lijn.
  const MOMENTEN = [
    { t: 8, kamer: 'woonkamer', kleur: 'gloed', zin: 'De cv ging aan', waarom: 'Voor 21° in de woonkamer om 08:30.' },
    { t: 11 + 40 / 60, kamer: 'woonkamer', kleur: 'gloed', zin: 'De airco verwarmde de woonkamer', waarom: 'Er was 0,4 kW zon over.' },
    { t: 13 + 20 / 60, kamer: 'wasruimte', kleur: 'zon', zin: 'De droger begon', waarom: 'Op de zon van het middaguur.' },
    { t: 16 + 12 / 60, kamer: 'woonkamer', kleur: 'gloed', zin: 'De keuken ging verwarmen', waarom: 'De radiatorknop, want het was 20,1°.' },
  ];
  const w = KAMERS.woonkamer;
  for (const a of w.plan) {
    const ochtend = w.wil(a.van) === 21;
    MOMENTEN.push({ t: a.van, kamer: 'woonkamer', kleur: 'violet', plan: true, zin: ochtend ? 'De cv gaat aan voor de ochtend' : 'De cv gaat even aan', waarom: ochtend ? `Om 07:30 is het ${nl(w.T(31.5))}° in de woonkamer.` : `Zo blijft de woonkamer op ${nl(w.wil(a.van))}°.` });
  }
  for (const a of KAMERS.badkamer.plan) MOMENTEN.push({ t: a.van, kamer: 'badkamer', kleur: 'violet', plan: true, zin: 'De badkamer gaat verwarmen', waarom: `${nl(KAMERS.badkamer.T(31.25))}° om 07:15, als je opstaat.` });
  MOMENTEN.sort((a, b) => a.t - b.t);

  // Kleur van een temperatuur, langs de avondlucht: koel ijs, violet, roze, behaaglijk amber, warm gloed.
  const STOPS = [[16.8, [111, 211, 255]], [18.4, [143, 134, 255]], [19.6, [214, 140, 214]], [20.8, [247, 181, 72]], [22.5, [255, 122, 77]]];
  const kleur = (T, a = 1) => {
    let c = STOPS[0][1];
    if (T >= STOPS.at(-1)[0]) c = STOPS.at(-1)[1];
    else for (let i = 1; i < STOPS.length; i++) if (T <= STOPS[i][0]) { const f = Math.max(0, (T - STOPS[i - 1][0]) / (STOPS[i][0] - STOPS[i - 1][0])); c = STOPS[i - 1][1].map((v, j) => Math.round(v + (STOPS[i][1][j] - v) * f)); break; }
    return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
  };

  /** Het verhaal van een kamer, voor de kaart rechts. */
  function verhaal(id, t) {
    const k = KAMERS[id];
    const T = k.T(t);
    const toekomst = t > NU + 0.05;
    const nacht = Math.min(...k.reeks.filter(([u]) => u >= 24 && u <= 30).map(([, v]) => v));
    const kaal7 = k.Tkaal(31.5);
    const zinnen = {
      woonkamer: () => [`Houdt warmte goed vast.`, `Vannacht houdt de cv hem op ${nl(nacht)}°. Om 07:30 is het ${nl(k.T(31.5))}°; zonder de cv was het ${nl(kaal7)}°.`],
      badkamer: () => [`Houdt warmte het langst vast.`, `Hij zakt vannacht maar ${nl(k.T(NU) - k.T(k.plan[0].van))}°. Om ${klok(k.plan[0].van)} gaat de thermostaat aan, voor ${nl(k.T(31.25))}° om 07:15.`],
      wasruimte: () => [`Koelt het snelst af.`, `Hier verwarmt niets. Morgen om 07:30 is het ${nl(k.T(31.5))}°; overdag helpt de zon weer een beetje.`],
    }[id]();
    const stats = [
      [`${nl(k.halfDagen)} dagen`, 'houdt warmte vast'],
      k.verwarmer ? [`+${nl(k.verwarmer.perUur)}°`, `per uur met de ${k.verwarmer.naam.toLowerCase()}`] : [`−${nl(0.59)}°`, 'per uur met de airco'],
      [`+${nl(k.zonPerKw)}°`, 'per uur per kW zon'],
    ];
    return `
      <div class="vh-kop"><span class="vh-naam">${k.naam}</span><span class="vh-stand"><i></i>${k.verwarmer && !k.verwarmer.geleerd ? 'Leert nog' : 'Werkt'}</span></div>
      <div class="vh-temp" style="--c:${kleur(T)}">${nl(T)}°<small>${toekomst ? `verwacht ${dagVan(t)} ${klok(t)}` : t < NU - 0.05 ? `${klok(t)}, gemeten` : 'nu'}</small></div>
      <h2 class="vh-zin">${zinnen[0]}</h2>
      <p class="vh-uitleg">${zinnen[1]}</p>
      <div class="vh-stats">${stats.map(([g, s]) => `<div><b>${g}</b><span>${s}</span></div>`).join('')}</div>
      <details class="vh-hoe"><summary>Hoe weet SunArc dit</summary><p>Uit ${k.uren} rustige uren sinds 5 september: hoe snel de kamer naar buiten zakt, wat de zon doet en wat elk apparaat doet.</p></details>`;
  }

  function momentBij(t) {
    let best = null;
    for (const m of MOMENTEN) if (Math.abs(m.t - t) < 0.4 && (!best || Math.abs(m.t - t) < Math.abs(best.t - t))) best = m;
    return best;
  }

  window.vandaagTijd = { NU, BEGIN, EIND, OP, ONDER, KAMERS, MOMENTEN, buiten, zon, kleur, klok, nl, dagVan, verhaal, momentBij };
})();
