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

    // ---------- het huis: plat, licht, alleen lijnen en kleur ----------
    const KAMERVORM = {
      woonkamer: { pad: 'M140 352 H420 V440 H140 Z', mid: [235, 404], label: [154, 372] },
      badkamer: { pad: 'M330 262 H420 V348 H330 Z', mid: [375, 318], label: [340, 282] },
      wasruimte: { pad: 'M162 258 L280 160 L398 258 Z', mid: [280, 234], label: [280, 204] },
    };
    function dagdeel(u) { const d = u % 24; return d >= OP && d <= ONDER ? (d - OP) / (ONDER - OP) : null; }
    function huisTekening(t, kamer, mini = false) {
      let s = '', achter;
      const f = dagdeel(t);
      const licht = f == null ? 0 : Math.sin(Math.PI * f);
      s += `<defs><radialGradient id="zg${mini ? 'm' : ''}"><stop offset="0" stop-color="#F7B548" stop-opacity="0.55"/><stop offset="1" stop-color="#F7B548" stop-opacity="0"/></radialGradient>
        <linearGradient id="lucht" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6FD3FF" stop-opacity="${0.02 + 0.10 * licht}"/><stop offset="1" stop-color="#F7B548" stop-opacity="${0.01 + 0.05 * licht}"/></linearGradient>
        <filter id="gloed" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter></defs>`;
      achter = `linear-gradient(180deg, rgba(111,211,255,${0.03 + 0.12 * licht}), rgba(247,181,72,${0.02 + 0.06 * licht}))`;
      // zonneboog
      s += `<path d="M30 440 A 250 400 0 0 1 530 440" fill="none" stroke="#fff" stroke-opacity="0.07" stroke-dasharray="2 6"/>`;
      if (f != null) {
        const a = Math.PI * (1 - f), zx = 280 + 250 * Math.cos(a), zy = 440 - 400 * Math.sin(a);
        s += `<circle cx="${zx}" cy="${zy}" r="44" fill="url(#zg${mini ? 'm' : ''})"/><circle cx="${zx}" cy="${zy}" r="12" fill="#F7B548"/>`;
      } else {
        s += `<g opacity="0.7"><circle cx="480" cy="64" r="11" fill="#cfd8e6"/><circle cx="486" cy="60" r="10" fill="#14203a"/></g>`;
        s += [[90, 60], [150, 110], [500, 140], [420, 40], [60, 160]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.2" fill="#fff" opacity="0.5"/>`).join('');
      }
      // grond en buiten
      s += `<line x1="20" y1="440" x2="540" y2="440" stroke="#fff" stroke-opacity="0.12"/>`;
      if (!mini) s += `<text x="34" y="430" font-family="Figtree" font-size="13" fill="#B8C4CF">${nl(buiten(t))}° buiten</text>`;
      // dak en muren, het hele huis iets groter
      s += `<g transform="translate(280 440) scale(1.1) translate(-280 -440)">`;
      s += `<path d="M126 262 L280 136 L434 262" fill="none" stroke="#EEF3F7" stroke-opacity="0.55" stroke-width="2" stroke-linejoin="round"/>`;
      s += `<path d="M140 258 V440 M420 258 V440 M140 350 H420 M140 260 H420" fill="none" stroke="#EEF3F7" stroke-opacity="0.35" stroke-width="1.5"/>`;
      // panelen op het dak, ze gloeien als de zon schijnt
      const kw = zon(t);
      s += `<path d="M316 168 L378 219 L366 229 L304 178 Z" fill="${kw > 0.02 ? `rgba(247,181,72,${0.25 + kw * 1.4})` : 'rgba(255,255,255,0.06)'}" stroke="#F7B548" stroke-opacity="${kw > 0.02 ? 0.8 : 0.25}"/>`;
      if (kw > 0.02 && !mini) s += `<text x="392" y="200" font-family="Figtree" font-size="12.5" font-weight="600" fill="#F7B548">${nl(kw, 2).replace(/0$/, '')} kW</text>`;
      // slaapkamers: geen meter
      s += `<rect x="142" y="262" width="186" height="86" fill="#fff" opacity="0.025"/>${mini ? '' : '<text x="235" y="310" text-anchor="middle" font-family="Figtree" font-size="12" fill="#7F8E9C">slaapkamers, geen meter</text>'}`;
      // de kamers met een meter
      for (const [id, vorm] of Object.entries(KAMERVORM)) {
        const k = KAMERS[id], T = k.T(t), aan = id === kamer;
        s += `<g class="kamerknop" data-kamer="${id}" role="button" tabindex="0" aria-label="${k.naam}, ${nl(T)}°">`;
        s += `<defs><linearGradient id="k-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${kleur(T, aan ? 0.62 : 0.42)}"/><stop offset="1" stop-color="${kleur(T, aan ? 0.24 : 0.14)}"/></linearGradient></defs>`;
        s += `<path d="${vorm.pad}" fill="url(#k-${id})" stroke="${aan ? '#fff' : kleur(T, 0.7)}" stroke-width="${aan ? 2.5 : 1.2}" stroke-linejoin="round"/>`;
        if (k.brandtOp(t)) {
          const [x, y] = id === 'wasruimte' ? [280, 254] : [vorm.mid[0], +vorm.pad.match(/V(\d+)/)?.[1] - 3 || 0];
          const yb = id === 'woonkamer' ? 437 : id === 'badkamer' ? 345 : 254;
          s += `<line x1="${id === 'woonkamer' ? 160 : id === 'badkamer' ? 342 : 220}" y1="${yb}" x2="${id === 'woonkamer' ? 400 : id === 'badkamer' ? 408 : 340}" y2="${yb}" stroke="#FF7A4D" stroke-width="5" stroke-linecap="round" filter="url(#gloed)"/>`;
          s += `<line x1="${id === 'woonkamer' ? 160 : id === 'badkamer' ? 342 : 220}" y1="${yb}" x2="${id === 'woonkamer' ? 400 : id === 'badkamer' ? 408 : 340}" y2="${yb}" stroke="#FF9A6E" stroke-width="2" stroke-linecap="round"/>`;
        }
        const groot = (id === 'woonkamer' ? 34 : 26) * (mini ? (id === 'badkamer' ? 1.05 : 1.35) : 1);
        if (!mini) s += `<text x="${id === 'wasruimte' ? vorm.label[0] : vorm.label[0]}" y="${vorm.label[1]}" ${id === 'wasruimte' ? 'text-anchor="middle"' : ''} font-family="Figtree" font-size="12" font-weight="600" fill="#EEF3F7" opacity="0.85">${k.naam}</text>`;
        s += `<text x="${vorm.mid[0]}" y="${vorm.mid[1] + groot / 3}" text-anchor="middle" font-family="Bricolage Grotesque" font-size="${groot}" font-weight="600" fill="#fff">${nl(T)}°</text>`;
        s += '</g>';
      }
      // keuken: open grens binnen de woonkamer
      s += `<line x1="330" y1="356" x2="330" y2="436" stroke="#fff" stroke-opacity="0.25" stroke-dasharray="3 4"/><text x="375" y="372" text-anchor="middle" font-family="Figtree" font-size="11" fill="#EEF3F7" opacity="${mini ? 0 : 0.6}">keuken</text></g>`;
      return { svg: s, achter };
    }

  window.vandaagTijd = { huisTekening, NU, BEGIN, EIND, OP, ONDER, KAMERS, MOMENTEN, buiten, zon, kleur, klok, nl, dagVan, verhaal, momentBij };
})();
