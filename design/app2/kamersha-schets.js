/*
 * Je huis › Kamers: kamers die uit Home Assistant komen (schets, 28 november
 * 2026). Keuzes van Ricardo dezelfde dag:
 *  - een gebied dat in Home Assistant weg is en leeg was, gaat vanzelf weg;
 *    hing er nog iets in, dan vraagt SunArc Weghalen of Houden;
 *  - een nieuw gebied met apparaten wordt vanzelf een kamer (met een
 *    melding); een leeg gebied pas als er iets in komt;
 *  - per kamer: een andere etage (ook Buiten), Verbergen en Weghalen;
 *  - een etage die in Home Assistant Buiten heet, is buiten, ook op niveau 0;
 *  - de overkapping is een eigen soort buiten: een dak op palen, tegen het
 *    huis of los in de tuin, met de lampen eronder.
 *
 * Het voorbeeld is een hoekhuis met garage, zoals in woning-schets.js.
 *
 *   (zonder)      Begane grond: de nieuwe kamers uit Home Assistant, en de vraag
 *                 over een kamer die daar weg is maar nog een lamp heeft
 *   #kamer        een kamer aangetikt: naam, etage, Verbergen en Weghalen
 *   #verborgen    na Verbergen: onderaan de lijst, met Terughalen
 *   #overkapping  Buiten: de overkapping als dak op palen boven het terras
 */
(function (global) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const ik = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${global.iconen.binnen(n)}</svg>`;
  const WIJS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M12 10.5V9a1.5 1.5 0 0 1 3 0v2"/><path d="M15 11a1.5 1.5 0 0 1 3 0v3.5c0 3.6-2.2 6-5.6 6-2.4 0-3.7-.9-5-2.9L5 14.3c-.6-1 .6-2.2 1.6-1.4L9 15"/></svg>';
  const stand = (location.hash.slice(1) || 'zonder').split('/')[0];
  const buiten = stand === 'overkapping';
  const GEEL = '#ffd27f';

  const rij = (o) => `<button type="button" class="ht-rij${o.mist ? ' mist' : ''}${o.aan ? ' aan' : ''}">${o.ik ? `<span class="ik"${o.kleur ? ` style="color: ${o.kleur}"` : ''}>${ik(o.ik)}</span>` : ''}<span class="t"><b>${esc(o.titel)}</b>${o.zin ? `<small>${esc(o.zin)}</small>` : ''}</span>${o.rechts ? `<em>${esc(o.rechts)}</em>` : ''}</button>`;
  const knoppen = (lijst, aan) => `<div class="ht-twee${lijst.length === 2 ? ' twee' : ''}">${lijst.map((x) => `<button type="button" class="ht-klein${x === aan ? ' aan' : ''}" aria-pressed="${x === aan}">${esc(x)}</button>`).join('')}</div>`;
  const stapper = (titel, waarde) => `<div class="dk-stap"><span>${titel}</span><button type="button" aria-label="Minder">−</button><b>${waarde}</b><button type="button" aria-label="Meer">+</button></div>`;

  /* ---------------------------------------------------------- de tekening */

  function teken(svg, wand) {
    const r = svg.getBoundingClientRect();
    const W = r.width || 600;
    const H = r.height || 500;
    const vraag = wand && stand === 'zonder' ? 84 : 0;
    // u naar rechts, v naar achteren, de straat onderaan; het huis 5,9 breed, de garage rechts, achter een laag deel.
    const vMin = buiten ? -4 : -0.2;
    const vMax = buiten ? 23.6 : 9.6;
    const links = buiten ? -2 : -1;
    const rechts = buiten ? 11 : 10;
    const k = Math.min((W - 60) / (rechts - links), (H - (buiten ? 56 : 120) - vraag) / (vMax - vMin + 0.6));
    const x0 = (W - (rechts - links) * k) / 2 - links * k;
    const y0 = (H - (vMax - vMin) * k) / 2 - 4 + vraag / 2;
    const X = (u) => x0 + u * k;
    const Y = (v) => y0 + (vMax - v) * k;
    const vak = (u, v, b, d, a) => `<rect x="${X(u)}" y="${Y(v + d)}" width="${b * k}" height="${d * k}" ${a}/>`;
    const tekst = (u, v, t, kleur = 'rgb(255 255 255 / 0.85)', grootte = wand ? 14 : 11, dik = 700) => `<text x="${X(u)}" y="${Y(v)}" text-anchor="middle" font-family="Figtree, sans-serif" font-size="${grootte}" font-weight="${dik}" fill="${kleur}">${esc(t)}</text>`;
    let s = '';
    if (!buiten) {
      // De begane grond: woonkamer, hal en keuken in het hoge huis; garage rechts; achter het lage deel nog zonder kamer.
      const kamer = (u, v, b, d, naam, m2, kleur) => vak(u, v, b, d, `fill="${kleur}" stroke="#eef3f7" stroke-width="3"`) + tekst(u + b / 2, v + d / 2 + 0.1, naam) + tekst(u + b / 2, v + d / 2 - 0.55, `${m2} m²`, 'rgb(255 255 255 / 0.5)', wand ? 12 : 10, 600);
      s += kamer(0, 0, 3.9, 6.6, 'Woonkamer', 26, 'rgb(110 200 170 / 0.22)');
      s += kamer(3.9, 0, 2, 2.8, 'Hal', 6, 'rgb(160 170 180 / 0.18)');
      s += kamer(3.9, 2.8, 2, 3.8, 'Keuken', 8, 'rgb(200 170 120 / 0.2)');
      s += kamer(5.9, 0.55, 3.1, 6.05, 'Garage', 19, 'rgb(160 170 180 / 0.2)');
      // Het lage deel achter: nog geen kamer; hier kan de nieuwe Bijkeuken of Eethoek komen.
      s += vak(0, 6.6, 9, 3, 'fill="rgb(255 255 255 / 0.03)" stroke="#eef3f7" stroke-width="3"');
      s += vak(0.3, 6.9, 8.4, 2.4, 'fill="none" stroke="rgb(247 181 72 / 0.6)" stroke-width="1.5" stroke-dasharray="6 5" rx="6"');
      s += tekst(4.5, 8.0, 'nog zonder kamer', 'rgb(255 211 138 / 0.85)', wand ? 13 : 10, 600);
      // De buitenmuur volgt de garage, die iets achter de voorgevel staat.
      const muur = [[0, 0], [5.9, 0], [5.9, 0.55], [9, 0.55], [9, 9.6], [0, 9.6]];
      s += `<polygon points="${muur.map(([u, v]) => `${X(u)},${Y(v)}`).join(' ')}" fill="none" stroke="#eef3f7" stroke-width="6" stroke-linejoin="round"/>`;
    } else {
      // Buiten: het erf, het huis als één vak, en de overkapping boven het terras.
      s += vak(0, vMin, 9, vMax - vMin, 'fill="rgb(110 231 183 / 0.10)" stroke="#eef3f7" stroke-width="2.5"');
      s += vak(5.9, vMin, 3.1, 0.55 - vMin, 'fill="rgb(255 255 255 / 0.05)"');
      s += vak(0, 0, 9, 9.6, 'fill="rgb(120 190 255 / 0.12)" stroke="#eef3f7" stroke-width="3"');
      s += tekst(4.5, 4.6, 'Huis', 'rgb(255 255 255 / 0.7)');
      s += vak(0, 19.8, 3.3, 3.8, 'fill="rgb(160 170 180 / 0.2)" stroke="#c9d3dc" stroke-width="2"');
      s += tekst(1.65, 21.5, 'Schuur', 'rgb(255 255 255 / 0.6)', wand ? 12 : 9);
      s += tekst(2.95, -2.2, 'Voortuin', '#b6f0d6', wand ? 13 : 10);
      s += tekst(7.45, -2.2, 'Oprit', '#b6f0d6', wand ? 13 : 10);
      s += tekst(7.1, 17.5, 'Tuin', '#b6f0d6', wand ? 13 : 10);
      // Het terras over de hele breedte; de overkapping erboven tegen de achtergevel, 4 m breed en 3 m diep.
      s += `<line x1="${X(0)}" x2="${X(9)}" y1="${Y(14.8)}" y2="${Y(14.8)}" stroke="#6ee7b7" stroke-width="2" stroke-dasharray="7 6"/>`;
      s += tekst(7.0, 11.6, 'Terras', '#b6f0d6', wand ? 13 : 10);
      const ok = { u: 0.4, v: 9.6, b: 4.4, d: 3.2 };
      s += `<defs><pattern id="latten" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="rgb(111 211 255 / 0.13)"/><line x1="0" y1="0" x2="7" y2="0" stroke="rgb(111 211 255 / 0.45)" stroke-width="1.2"/></pattern></defs>`;
      s += vak(ok.u, ok.v, ok.b, ok.d, 'fill="url(#latten)" stroke="#6fd3ff" stroke-width="2.5"');
      // De palen aan de buitenkant, de lampen eronder.
      for (const u of [ok.u + 0.15, ok.u + ok.b - 0.15]) s += `<rect x="${X(u) - 4}" y="${Y(ok.v + ok.d - 0.15) - 4}" width="8" height="8" rx="1.5" fill="#eef3f7"/>`;
      for (const [u, v] of [[1.3, 10.4], [2.6, 10.4], [3.9, 10.4], [1.9, 12], [3.3, 12]]) s += `<circle cx="${X(u)}" cy="${Y(v)}" r="${wand ? 7 : 5}" fill="${GEEL}" opacity="0.25"/><circle cx="${X(u)}" cy="${Y(v)}" r="${wand ? 3 : 2.2}" fill="${GEEL}"/>`;
      s += tekst(ok.u + ok.b / 2, ok.v + ok.d + 0.5, 'Overkapping', '#a9e6ff', wand ? 13 : 10);
      // De stippen om hem op maat te trekken.
      if (wand) for (const [u, v] of [[ok.u, ok.v + ok.d], [ok.u + ok.b, ok.v + ok.d], [ok.u + ok.b, ok.v]]) s += `<circle cx="${X(u)}" cy="${Y(v)}" r="8" fill="#0b1424" stroke="#6fd3ff" stroke-width="2.5"/>`;
    }
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = s;
  }

  /* ---------------------------------------------------------- het blad */

  const NIEUW = 'nieuw';
  function blad() {
    if (stand === 'kamer') {
      return `<header><h3>Sfeerverlichting</h3><span>3 lampen · nog geen plek</span></header>
        <h4>Naam in de app</h4><input class="ht-naam" value="Sfeerverlichting" maxlength="40" aria-label="Naam in de app">
        ${rij({ ik: 'etages', titel: 'Etage', zin: 'Begane grond', rechts: 'Wijzig ›' })}
        <p class="ht-voet">In Home Assistant heeft Sfeerverlichting geen etage. Wat je hier kiest, verandert Home Assistant niet.</p>
        <h4>In deze kamer</h4>
        ${['Sfeerlamp', 'Sfeerlamp 2', 'Sfeerlamp 3'].map((n) => rij({ ik: 'licht', kleur: GEEL, titel: n, zin: 'aan', rechts: '' })).join('')}
        <div class="ht-onder">
          ${rij({ ik: 'verborgen', titel: 'Verbergen', zin: 'De lampen blijven gewoon werken' })}
          ${rij({ ik: 'kruis', titel: 'Weghalen', zin: 'De lampen gaan naar Zonder kamer' })}
        </div>`;
    }
    if (buiten) {
      const soort = (naam, zin, aan, latten) => `<button type="button" class="wn-soort${aan ? ' aan' : ''}" aria-pressed="${aan}"><svg viewBox="0 0 64 38" width="64" height="38" aria-hidden="true"><path d="M8 12 L56 16" stroke="${aan ? '#6fd3ff' : 'rgb(255 255 255 / 0.5)'}" stroke-width="${latten ? 1.5 : 3}" ${latten ? 'stroke-dasharray="3 3"' : ''}/><path d="M10 13v21M54 16v18" stroke="rgb(255 255 255 / 0.55)" stroke-width="2.4"/><line x1="2" x2="62" y1="35" y2="35" stroke="rgb(110 231 183 / 0.5)" stroke-width="1.5"/></svg><b>${naam}</b><small>${zin}</small></button>`;
      return `<header><h3>Overkapping</h3><span>4,4 × 3,2 m</span></header>
        <div class="wn-soorten">${soort('Overkapping', 'dicht dak', true)}${soort('Veranda', 'glazen dak', false)}${soort('Pergola', 'open latten', false, true)}</div>
        <h4>Staat</h4>${knoppen(['Tegen het huis', 'Los in de tuin'], 'Tegen het huis')}
        <h4>Dak</h4>${knoppen(['Plat', 'Schuin'], 'Schuin')}
        ${stapper('Hoogte bij het huis', '2,6 m')}
        ${rij({ ik: 'licht', kleur: GEEL, titel: 'Eronder', zin: '5 lampen uit Home Assistant', rechts: '›' })}
        <p class="ht-voet">De kaarten zien een overkapping meestal niet. Trek aan een stip om hem op maat te maken.</p>`;
    }
    const lijst = [
      rij({ ik: 'woonkamer', titel: 'Woonkamer', zin: '4 apparaten', rechts: '26 m²' }),
      rij({ ik: 'keuken', titel: 'Keuken', zin: '3 lampen', rechts: '8 m²' }),
      rij({ ik: 'hal', titel: 'Hal', zin: '2 apparaten', rechts: '6 m²' }),
      rij({ ik: 'keuken', titel: 'Bijkeuken', zin: `${NIEUW} · nog geen plek`, mist: true }),
      rij({ ik: 'kamer', titel: 'Eethoek', zin: `${NIEUW} · nog geen plek`, mist: true }),
      rij({ ik: 'meter', titel: 'Meterkast', zin: `${NIEUW} · nog geen plek`, mist: true }),
      ...(stand === 'verborgen' ? [] : [rij({ ik: 'licht', titel: 'Sfeerverlichting', zin: '3 lampen · nog geen plek', mist: true, aan: false })]),
    ].join('');
    const onder = stand === 'verborgen'
      ? `<div class="ht-onder"><h4>Verborgen</h4>${rij({ ik: 'verborgen', titel: 'Sfeerverlichting', zin: '3 lampen, blijven werken', rechts: 'Terughalen' })}</div>`
      : `<p class="ht-voet">All House was leeg en staat niet meer in Home Assistant: hij is weg. Overkapping staat in Home Assistant op Buiten, en nu hier ook.</p>`;
    return `<header><h3>Begane grond</h3><span>${stand === 'verborgen' ? '6' : '7'} kamers</span></header>${lijst}${onder}`;
  }

  const UITLEG = {
    zonder: 'Nieuw in Home Assistant komt er vanzelf bij. Tik op een kamer en dan op een vak om hem een plek te geven.',
    kamer: 'Sfeerverlichting is geen ruimte maar een groep lampen. Verberg hem, of zet hem op een andere etage.',
    verborgen: 'Een verborgen kamer staat onderaan. Haal hem terug als je hem toch wilt zien.',
    overkapping: 'Een dak op palen boven het terras. De lampen uit Home Assistant hangen eronder.',
  };

  function start(tel) {
    const svg = $('tekening');
    const doe = () => teken(svg, !tel);
    doe();
    addEventListener('resize', doe);
    $('blad').innerHTML = blad();
    $('uitleg').innerHTML = `${WIJS}<span>${esc(UITLEG[stand] ?? UITLEG.zonder)}</span>`;
    const v = $('vraag');
    if (stand === 'zonder') {
      v.hidden = false;
      v.innerHTML = `<span class="hb-ik">${ik('kamers')}</span><span class="hb-tekst"><b>Terras staat niet meer in Home Assistant</b><span>Er hangt nog 1 lamp in. Haal je hem weg, dan gaat de lamp naar Zonder kamer.</span></span><span class="hb-knoppen"><button type="button">Houden</button><button type="button" class="hb-hoofd">Weghalen</button></span>`;
    }
    // De etages links: de begane grond met de kamers zonder plek, of Buiten.
    const stapel = $('stapel');
    const zonder = stand === 'verborgen' ? 3 : 4;
    if (stapel) {
      const laag = (naam, zin, aan, stip) => `<button type="button" class="ht-laag${aan ? ' aan' : ''}" aria-pressed="${aan}"><b>${naam}</b><small>${zin}</small>${stip ? '<i></i>' : ''}</button>`;
      stapel.innerHTML = `<div class="ht-dak" aria-hidden="true"></div>${laag('1e', '2 kamers', false)}${laag('Begane grond', buiten ? '3 kamers' : `${zonder} zonder plek`, !buiten, !buiten)}<div class="ht-grond" aria-hidden="true"></div><button type="button" class="ht-laag buiten${buiten ? ' aan' : ''}" aria-pressed="${buiten}"><b>Buiten</b><small>${buiten ? 'overkapping, tuin' : 'oprit, tuin'}</small></button>`;
    }
    const etages = document.querySelector('.tk-etages');
    if (etages) etages.innerHTML = ['1e', 'Begane grond', 'Buiten'].map((x) => `<button type="button" aria-pressed="${x === (buiten ? 'Buiten' : 'Begane grond')}">${x}</button>`).join('');
    if (etages) etages.style.gridTemplateColumns = '1fr 1.4fr 1fr';
    document.querySelectorAll('[data-stand]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.stand === 'kamers')));
  }

  global.kamersHaSchets = { start };
})(window);
