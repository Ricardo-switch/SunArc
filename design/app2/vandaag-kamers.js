/*
 * Schets Vandaag met kamers (17-12-2026): onder de tijdlijn naast wat er gebeurde
 * een blad per kamer, met wat het thermisch model (besluit 231) van die kamer weet.
 *
 * De cijfers van afkoelen, zon en apparaten zijn de echte uitkomst van de NAS
 * (api/thermisch, 16-12, 102 dagen). De temperaturen van vandaag zijn een
 * voorbeeld rond 16:40 bij 8° buiten. Het verwarmen door de cv is nog onbekend;
 * de stand #straks laat zien hoe het blad wordt zodra het model de cv kent
 * (dat cijfer, +1,4° per uur, is een voorbeeld).
 */
(function () {
  const NU = 16 + 40 / 60;
  const BUITEN = 8;
  const straks = location.hash === '#straks';
  const nl = (n, d = 1) => n.toLocaleString('nl-NL', { minimumFractionDigits: d, maximumFractionDigits: d });
  const teken = (n, d = 1) => (n > 0 ? '+' : n < 0 ? '−' : '') + nl(Math.abs(n), d) + '°';

  // Per kamer: wat het model weet (NAS 16-12), en een voorbeelddag tot nu.
  const KAMERS = {
    wasruimte: {
      naam: 'Wasruimte', goed: [19, 25], k: 0.0108, zon: 0.3, zeker: [4, 3],
      dag: [19.0, 19.0, 18.9, 18.9, 19.1, 19.4, 19.5, 19.4, 19.3, 19.3, 19.2, 19.2],
      apparaten: [
        { naam: 'Airco zolder verwarmt', perUur: null, uitleg: 'nog niet gezien', zeker: 0 },
        { naam: 'Airco zolder koelt', perUur: -0.59, zeker: 2 },
      ],
      nodig: 'Een paar uur waarin de airco op de zolder verwarmt.',
    },
    badkamer: {
      naam: 'Badkamer', goed: null, k: 0.0047, zon: 0.05, zeker: [4, 4],
      dag: [18.4, 18.9, 19.0, 18.8, 18.6, 18.5, 18.6, 18.5, 18.6, 18.9, 18.7, 18.6],
      apparaten: [{ naam: 'Thermostaat badkamer verwarmt', perUur: null, uitleg: 'nog niet gezien', zeker: 0 }],
      nodig: 'Een paar uur waarin alleen de thermostaat van de badkamer verwarmt.',
    },
    woonkamer: {
      naam: 'Woonkamer', goed: [20, 25], k: 0.009, zon: 0.21, zeker: [4, 4],
      dag: [20.6, 20.5, 20.4, 20.8, 21.0, 21.1, 21.2, 21.3, 21.4, 21.2, 21.0, 20.9],
      apparaten: [
        { naam: 'Cv verwarmt', perUur: straks ? 1.4 : null, uitleg: 'nog onduidelijk', zeker: straks ? 2 : 0, cv: true },
        { naam: 'Airco verwarmt', perUur: 1.72, zeker: 3 },
        { naam: 'Airco koelt', perUur: -0.31, zeker: 3 },
      ],
      nodig: 'Een paar uur waarin alleen de cv verwarmt.',
    },
  };
  for (const k of Object.values(KAMERS)) {
    k.nu = k.dag.at(-1);
    k.halfDagen = Math.log(2) / k.k / 24;
    k.perUurNu = k.k * (k.nu - BUITEN);
    // Zonder verwarming: Newton naar buiten toe.
    k.na = (uren) => BUITEN + (k.nu - BUITEN) * Math.exp(-k.k * uren);
    k.morgen7 = k.na(24 + 7 - NU);
  }

  const streepjes = (n) => `<span class="streepjes" aria-label="${n} van 4 zeker">${[1, 2, 3, 4].map((i) => `<i${i <= n ? ' class="ja"' : ''}></i>`).join('')}</span>`;
  const regel = (naam, waarde, zeker, stil) => `<div class="regel${stil ? ' stil' : ''}"><span>${naam}</span><b>${waarde}</b>${streepjes(zeker)}</div>`;

  /** Het blad van één kamer. */
  function blad(id) {
    const k = KAMERS[id];
    const onder = k.goed && k.morgen7 < k.goed[0];
    const vast = Object.entries(KAMERS).sort((a, b) => b[1].halfDagen - a[1].halfDagen);
    const max = vast[0][1].halfDagen;
    const groot = straks && id === 'woonkamer'
      ? `<div class="groot"><span class="violet-t">Vannacht</span><div class="getal">20°<small>blijft het</small></div>
           <p>De cv gaat om 22:10 en 04:50 even aan. Zonder cv was het 19,3° om 07:00.</p></div>`
      : `<div class="groot"><span class="zacht">Nu, bij ${BUITEN}° buiten</span><div class="getal">${teken(-k.perUurNu, 2)}<small>per uur</small></div>
           <p>Zonder verwarming is het hier morgen om 07:00 <b class="${onder ? 'gloed-t' : ''}">${nl(k.morgen7)}°</b>${onder ? `, onder je ${k.goed[0]}°` : ''}.</p>
           ${k.apparaten.some((x) => x.cv) ? '<p class="straks">Kent SunArc de cv, dan staat hier wanneer die aan moet.</p>' : ''}</div>`;
    return `
      <div class="bladkop">
        <div><h2 class="kop-2">${k.naam}</h2><span class="mini">${nl(k.nu)}° nu${k.goed ? ` · ${k.goed[0]} tot ${k.goed[1]}° is goed` : ''}</span></div>
        <span class="leert${straks && id === 'woonkamer' ? ' werkt' : ''}"><i></i>${straks && id === 'woonkamer' ? 'Werkt' : 'Leert nog'}</span>
      </div>
      <div class="bladlijf">
        ${groot}
        <div class="regels">
          ${regel('Koelt af', nl(k.k * 10, 2) + '°', k.zeker[0])}
          ${regel('Zon, per kW', teken(k.zon), k.zeker[1])}
          ${k.apparaten.map((a) => regel(a.naam, a.perUur == null ? `<em>${a.uitleg}</em>` : teken(a.perUur), a.zeker, a.stil)).join('')}
          <p class="mini voet">Per uur. Afkoelen bij 10° verschil met buiten.</p>
        </div>
        <div class="vast">
          <span class="zacht">Zo lang houdt elke kamer warmte vast</span>
          ${vast.map(([vid, v]) => `<button class="vastrij${vid === id ? ' aan' : ''}" data-kamer="${vid}"><span>${v.naam}</span><i style="--w:${(v.halfDagen / max) * 100}%"></i><b>${nl(v.halfDagen)} d</b></button>`).join('')}
          <p class="mini">Tot hij half naar buiten is gezakt.</p>
          ${straks && id === 'woonkamer' ? '' : `<p class="nodig"><b>Wat het nog nodig heeft</b>${k.nodig}</p>`}
        </div>
      </div>`;
  }

  // De tijdlijn van de wand: 06:00 = x 150, 24:00 = x 1100.
  const X = (u) => 150 + (u - 6) * (950 / 18);
  const RIJ = { wasruimte: 110, badkamer: 154, woonkamer: 198 };
  const SCHAAL = 11; // px per graad
  const pad = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const APP = [
    { naam: 'Cv (Nest)', kamer: 'woonkamer', y: 242, aan: [[8, 9.83, 'vol'], [15.66, 16.17, 'licht']], plan: straks ? [[22.17, 22.67]] : [] },
    { naam: 'Radiatorknop keuken', kamer: 'woonkamer', y: 264, aan: [[6, 8.33, 'vol'], [16.2, NU, 'vol']] },
    { naam: 'Airco woonkamer', kamer: 'woonkamer', y: 286, aan: [[11.66, 12.33, 'vol']] },
    { naam: 'Thermostaat badkamer', kamer: 'badkamer', y: 308, aan: [[6, 6.66, 'vol'], [15, 16, 'licht']] },
    { naam: 'Droger', kamer: 'wasruimte', y: 330, aan: [[13.33, 15.08, 'zon']] },
  ];

  function tijdlijn(id) {
    const k = KAMERS[id];
    const midden = (r) => (KAMERS[r].goed ? (KAMERS[r].goed[0] + 1) : 18.7);
    const tY = (r, T) => RIJ[r] - (T - midden(r)) * SCHAAL;
    let s = '';
    // uren en rasterlijnen
    s += `<g font-family="Figtree" font-size="11" fill="#7F8E9C">${[6, 9, 12, 15, 18, 21, 24].map((u) => `<text x="${X(u)}" y="364" text-anchor="middle">${String(u).padStart(2, '0')}</text>`).join('')}</g>`;
    s += `<g stroke="#fff" stroke-opacity="0.05">${[6, 9, 12, 15, 18, 21].map((u) => `<line x1="${X(u)}" y1="26" x2="${X(u)}" y2="342"/>`).join('')}</g>`;
    s += `<rect x="${X(NU)}" y="20" width="${X(24) - X(NU)}" height="326" rx="12" fill="url(#plan)"/>`;
    s += `<text x="${X(24) - 6}" y="16" text-anchor="end" font-family="Figtree" font-size="12" font-weight="600" fill="#B7B0FF">${straks ? 'Het plan, uit wat het huis geleerd heeft' : 'Gestippeld: zonder verwarming, uit wat het huis leerde'}</text>`;
    // de zon
    const zon = [0, 0, 0, 0.02, 0.12, 0.22, 0.3, 0.42, 0.36, 0.2, 0.05, 0];
    const zy = (kw) => 80 - kw * 130;
    const zp = zon.map((kw, i) => [X(6 + i * (NU - 6) / 11), zy(kw)]);
    s += `<text x="0" y="46" font-family="Figtree" font-size="13" font-weight="700" fill="#EEF3F7">Zon</text><text x="0" y="63" font-family="Figtree" font-size="11.5" fill="#7F8E9C">1,2 kWh vandaag</text>`;
    s += `<path d="${pad(zp)} L ${X(NU)} 80 L ${X(6)} 80 Z" fill="url(#zv)"/><path d="${pad(zp)}" fill="none" stroke="#F7B548" stroke-width="2"/>`;
    s += `<path d="M${X(NU)} 80 L ${X(24)} 80" stroke="#F7B548" stroke-width="2" stroke-dasharray="5 5" opacity="0.6"/>`;
    // de kamers
    for (const r of Object.keys(RIJ)) {
      const kk = KAMERS[r];
      const aan = r === id;
      const y = RIJ[r];
      s += `<g class="kamerrij${aan ? ' aan' : ''}" data-kamer="${r}" role="button" tabindex="0" aria-label="${kk.naam}: toon hoe deze kamer warmte vasthoudt">`;
      s += `<rect x="-8" y="${y - 22}" width="${X(24) + 12}" height="44" rx="12" class="vlak"/>`;
      if (kk.goed) { const yo = tY(r, kk.goed[0]); s += `<rect x="${X(6)}" y="${Math.max(y - 22, yo - 60)}" width="${X(24) - X(6)}" height="${yo - Math.max(y - 22, yo - 60)}" fill="#6EE7B7" opacity="${aan ? 0.08 : 0.04}"/><line x1="${X(6)}" y1="${yo}" x2="${X(24)}" y2="${yo}" stroke="#6EE7B7" stroke-opacity="${aan ? 0.35 : 0.15}" stroke-dasharray="2 4"/>`; }
      s += `<text x="0" y="${y - 2}" font-family="Figtree" font-size="13" font-weight="700" fill="#EEF3F7">${kk.naam}</text>`;
      s += `<text x="0" y="${y + 15}" font-family="Figtree" font-size="11.5" fill="${aan ? '#B7B0FF' : '#7F8E9C'}">${nl(kk.nu)}° nu${aan ? ' ›' : ''}</text>`;
      const pts = kk.dag.map((T, i) => [X(6 + i * (NU - 6) / 11), tY(r, T)]);
      s += `<path d="${pad(pts)}" fill="none" stroke="#EEF3F7" stroke-width="${aan ? 2.4 : 1.6}" stroke-opacity="${aan ? 1 : 0.55}"/>`;
      if (aan) {
        const toek = [];
        for (let u = NU; u <= 24.001; u += 0.25) {
          let T = kk.na(u - NU);
          if (straks && r === 'woonkamer') T = u < 22.17 ? T : u < 22.67 ? kk.na(22.17 - NU) + (u - 22.17) * 1.4 : kk.na(22.17 - NU) + 0.7 - kk.k * (kk.na(22.17 - NU) + 0.7 - BUITEN) * (u - 22.67);
          toek.push([X(u), tY(r, T)]);
        }
        s += `<path d="${pad(toek)}" fill="none" stroke="#B7B0FF" stroke-width="2" stroke-dasharray="5 5"/>`;
        const eind = toek.at(-1);
        const eindT = straks && r === 'woonkamer' ? 20.4 : kk.na(24 - NU);
        s += `<circle cx="${eind[0]}" cy="${eind[1]}" r="3.5" fill="#B7B0FF"/><text x="${eind[0] - 8}" y="${eind[1] - 8}" text-anchor="end" font-family="Figtree" font-size="11.5" fill="#B7B0FF">${nl(eindT)}° om 24:00</text>`;
      }
      s += '</g>';
    }
    // de apparaten: die van de gekozen kamer helder, de rest gedempt
    for (const a of APP) {
      const helder = a.kamer === id;
      s += `<g opacity="${helder ? 1 : 0.35}"><text x="0" y="${a.y + 4}" font-family="Figtree" font-size="12.5" font-weight="600" fill="#EEF3F7">${a.naam}</text>`;
      s += `<rect x="${X(6)}" y="${a.y - 6}" width="${X(24) - X(6)}" height="12" rx="6" fill="#fff" opacity="0.04"/>`;
      for (const [v, t, soort] of a.aan) {
        const kleur = soort === 'zon' ? '#F7B548' : '#FF7A4D';
        s += `<rect x="${X(v)}" y="${a.y - 6}" width="${Math.max(8, X(t) - X(v))}" height="12" rx="6" fill="${kleur}" opacity="${soort === 'licht' ? 0.35 : 1}"/>`;
      }
      for (const [v, t] of a.plan || []) s += `<rect x="${X(v)}" y="${a.y - 6}" width="${X(t) - X(v)}" height="12" rx="6" fill="none" stroke="#B7B0FF" stroke-width="1.6" stroke-dasharray="4 3"/><text x="${X(v) - 8}" y="${a.y + 4}" text-anchor="end" font-family="Figtree" font-size="11.5" fill="#B7B0FF">22:10, houdt 20°</text>`;
      s += '</g>';
    }
    // nu
    s += `<line x1="${X(NU)}" y1="20" x2="${X(NU)}" y2="346" stroke="#EEF3F7" stroke-width="1.5"/><rect x="${X(NU) - 26}" y="346" width="52" height="22" rx="11" fill="#EEF3F7"/><text x="${X(NU)}" y="361" text-anchor="middle" font-family="Figtree" font-size="12" font-weight="700" fill="#0b1424">16:40</text>`;
    return s;
  }

  window.vandaagKamers = { KAMERS, blad, tijdlijn, straks };
})();
