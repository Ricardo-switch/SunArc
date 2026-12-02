/*
 * De ronde Energie (schets, 2 december 2026), gedeeld door Wand-Energie-Ronde
 * en Tel-Energie-Ronde. Vijf standen, elk een punt uit de bevindingen van die dag:
 *
 *   #energie      de tab Opbrengst heet Energie, met het bliksemicoon; Apparaten
 *                 een nieuw icoon (#energie-a, #energie-b, #energie-c: drie keuzes);
 *                 onderaan Energie de ingangen Sluipverbruik, Aansluiting en Auto
 *   #aansluiting  de nieuwe pagina Aansluiting onder Energie, zoals Sluipverbruik
 *                 (#aansluiting-maanden)
 *   #thuis        Thuis: Sluipverbruik en Aansluiting als twee kleine kaarten van
 *                 dezelfde bouw, elk met een pijltje naar de grote pagina die ook
 *                 onder Energie staat (keuze Ricardo 2-12, in plaats van #sluip)
 *   #sluip        (eerste voorstel) een tik op Sluipverbruik opent een blad
 *   #screens      Apparaten met de soort Zonwering: screens en het zonnescherm
 *   #auto         Apparaten › Auto en laden: de kaart opent de pagina Auto
 *
 * De getallen zijn een voorbeeld; de aansluiting is 3 × 25 A zoals bij een huis
 * met een meter per fase.
 */
(function (global) {
  'use strict';

  const ik = (naam, maat = 22) => global.iconen.svg(naam, { grootte: maat });
  const svgLijn = (paden, maat = 22) => `<svg viewBox="0 0 24 24" width="${maat}" height="${maat}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paden}</svg>`;

  /* ------------------------------------------------- de iconen (#energie) */

  const BLIKSEM = '<path d="M13.2 3 6 13.2h5.3L10.7 21 18 10.8h-5.3z"/>';
  /** Drie keuzes voor Apparaten; de bliksem gaat naar Energie. */
  const APPARATEN = {
    a: { naam: 'Stekker', l: global.iconen.binnen('stekker') },
    b: { naam: 'Wasmachine', l: global.iconen.binnen('witgoed') },
    c: { naam: 'Lamp en stekker', l: '<path d="M8.6 14.2a4.6 4.6 0 1 1 6.8 0c-.7.7-1.1 1.4-1.1 2.3v.5H9.7v-.5c0-.9-.4-1.6-1.1-2.3z"/><path d="M10 20h4"/><path d="M3.5 9.5V7M5.5 9.5V7M2.8 9.5h3.4v1.6a1.7 1.7 0 0 1-3.4 0z" /><path d="M18.5 9.5V7M20.5 9.5V7M17.8 9.5h3.4v1.6a1.7 1.7 0 0 1-3.4 0z" opacity="0"/>' },
  };
  /** Het nieuwe icoon voor Apparaten: twee apparaten naast elkaar (een lamp en een wasmachine), klein genoeg voor de balk. */
  APPARATEN.c.l = '<rect x="11.5" y="7" width="9" height="13" rx="2.2"/><circle cx="16" cy="14.2" r="2.6"/><path d="M13.6 9.4h1.4"/><path d="M5.6 13.2a3.4 3.4 0 1 1 3.8 0c-.4.4-.6.8-.6 1.4v.6H6.2v-.6c0-.6-.2-1-.6-1.4z"/><path d="M6.4 18.2h2.2"/>';

  /** De balk met Energie en het gekozen icoon voor Apparaten. */
  function navMet(el, actief, keuze, tel) {
    if (tel) global.nav.tabs(el, actief);
    else global.nav.balk(el, actief);
    const zet = (tab, paden, naam) => {
      const a = el.querySelector(`[data-tab="${tab}"]`);
      if (!a) return;
      a.querySelector('svg').innerHTML = paden;
      if (tel) {
        a.setAttribute('aria-label', naam);
        a.querySelector('span').textContent = naam;
      } else a.lastChild.textContent = naam;
    };
    zet('opbrengst', BLIKSEM, 'Energie');
    zet('apparaten', APPARATEN[keuze].l, 'Apparaten');
  }

  /* --------------------------------------------- een staafgrafiek, gedeeld */

  function staven({ waarden, max, B, H, kleur, lijnen = [], labels = [], l = 30 }) {
    const r = 4, t = 10, b = 20;
    const w = (B - l - r) / waarden.length;
    const y = (v) => t + (1 - v / max) * (H - t - b);
    let s = '';
    for (const v of [0, max / 2, max]) s += `<line x1="${l}" x2="${B - r}" y1="${y(v)}" y2="${y(v)}" stroke="rgba(255,255,255,0.07)"/><text x="${l - 6}" y="${y(v) + 4}" text-anchor="end" font-size="10" fill="#8291a6">${v}</text>`;
    waarden.forEach((v, i) => {
      s += `<rect x="${(l + i * w + w * 0.15).toFixed(1)}" y="${y(v).toFixed(1)}" width="${(w * 0.7).toFixed(1)}" height="${(y(0) - y(v)).toFixed(1)}" rx="2" fill="${kleur(v, i)}"/>`;
    });
    for (const [k, i, a] of labels) s += `<text x="${(a === 'start' ? l + i * w : a === 'end' ? B - r : l + i * w + w / 2).toFixed(1)}" y="${H - 5}" text-anchor="${a}" font-size="10" fill="#8291a6">${k}</text>`;
    for (const ln of lijnen) {
      s += `<line x1="${l}" x2="${B - r}" y1="${y(ln.v)}" y2="${y(ln.v)}" stroke="${ln.kleur}" stroke-width="1.5"${ln.stip ? ' stroke-dasharray="5 4"' : ''}/>`;
      if (ln.tekst) s += `<text x="${B - r}" y="${y(ln.v) - 5}" text-anchor="end" font-size="10.5" font-weight="600" fill="${ln.kleur}">${ln.tekst}</text>`;
    }
    return `<svg viewBox="0 0 ${B} ${H}" width="100%" role="img">${s}</svg>`;
  }

  /* ------------------------------------------------ de aansluiting (#aansluiting) */

  // De hoogste stroom per dag op de drukste fase, 3 november tot en met 2 december.
  const PIEKEN = [14, 17, 12, 19, 21, 13, 11, 16, 18, 22, 15, 12, 14, 20, 23, 17, 13, 12, 16, 19, 21, 14, 11, 15, 18, 20, 13, 16, 22, 21];
  const PIEK_FASE = ['L2', 'L2', 'L1', 'L2', 'L2', 'L3', 'L1', 'L2', 'L2', 'L2', 'L1', 'L2', 'L2', 'L2', 'L2', 'L1', 'L2', 'L3', 'L2', 'L2', 'L2', 'L1', 'L2', 'L2', 'L2', 'L2', 'L1', 'L2', 'L2', 'L2'];
  const MAANDEN = [['dec', 22], ['jan', 24], ['feb', 22], ['mrt', 19], ['apr', 17], ['mei', 15], ['jun', 14], ['jul', 13], ['aug', 15], ['sep', 16], ['okt', 19], ['nov', 23]];
  const ZEKERING = 25;
  const GRENS = 23;
  const kleurPiek = (v) => (v >= 0.88 * ZEKERING ? '#ff7a4d' : v >= 0.65 * ZEKERING ? '#f7b548' : 'rgba(110,231,183,0.6)');
  const PER_FASE = [['L1', 15, '#6fd3ff'], ['L2', 21, '#f7b548'], ['L3', 11, '#8f86ff']];

  function aansluitingGrafiek(maanden, B, H) {
    if (maanden) {
      return staven({ waarden: MAANDEN.map((m) => m[1]), max: 30, B, H, kleur: kleurPiek, labels: MAANDEN.map((m, i) => [m[0], i, 'middle']), lijnen: [{ v: ZEKERING, kleur: '#ff7a4d', tekst: 'zekering 25 A' }, { v: GRENS, kleur: '#ff7a4d', stip: true }] });
    }
    return staven({ waarden: PIEKEN, max: 30, B, H, kleur: kleurPiek, labels: [['3 nov', 0, 'start'], ['13 nov', 10, 'middle'], ['23 nov', 20, 'middle'], ['2 dec', 29, 'end']], lijnen: [{ v: ZEKERING, kleur: '#ff7a4d', tekst: 'zekering 25 A' }, { v: GRENS, kleur: '#ff7a4d', stip: true }] });
  }

  const perFaseBalken = () =>
    PER_FASE.map(([f, a, k]) => `<div class="pf"><em>${f}</em><div class="pfbalk"><i style="width: ${((a / ZEKERING) * 100).toFixed(0)}%; background: ${k}"></i><s style="left: ${((GRENS / ZEKERING) * 100).toFixed(0)}%"></s></div><b>${a} A</b></div>`).join('');

  /* --------------------------------------------------------- sluipverbruik */

  const NACHTEN = [306, 210, 338, 199, 212, 208, 315, 321, 195, 337, 194, 220, 198, 350, 333, 199, 194, 173, 179, 186, 302, 357, 363, 357, 364, 298, 300, 304, 345, 304];
  const sluipGrafiek = (B, H) => staven({ waarden: NACHTEN, max: 400, B, H, kleur: (v) => (v >= 235 ? '#ff7a4d' : 'rgba(111,211,255,0.55)'), labels: [['3 nov', 0, 'start'], ['13 nov', 10, 'middle'], ['23 nov', 20, 'middle'], ['2 dec', 29, 'end']], lijnen: [{ v: 185, kleur: '#6ee7b7', stip: true }] });

  /* ---------------------------------------------------------- de zonwering */

  /** Een raam met het doek op zijn stand; 0 is open, 1 is dicht. Het zonnescherm is een luifel. */
  function raam(dicht, luifel = false) {
    if (luifel) {
      const uit = dicht ?? 0;
      return `<svg viewBox="0 0 120 84" width="120" height="84" aria-hidden="true"><rect x="10" y="30" width="100" height="50" rx="4" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.18)"/><rect x="12" y="10" width="96" height="9" rx="4.5" fill="#2a3a52" stroke="rgba(255,255,255,0.2)"/><path d="M14 19 L106 19 L${106 + uit * 8} ${19 + uit * 26} L${14 - uit * 8} ${19 + uit * 26} Z" fill="rgba(247,181,72,${uit ? 0.45 : 0})" stroke="${uit ? '#f7b548' : 'transparent'}"/>${uit ? '' : '<text x="60" y="60" text-anchor="middle" font-size="11" fill="#8291a6">ingerold</text>'}</svg>`;
    }
    const h = 58 * dicht;
    return `<svg viewBox="0 0 120 84" width="120" height="84" aria-hidden="true"><rect x="22" y="14" width="76" height="62" rx="3" fill="rgba(111,211,255,0.1)" stroke="rgba(255,255,255,0.22)"/><path d="M60 14v62M22 45h76" stroke="rgba(255,255,255,0.14)"/><rect x="18" y="6" width="84" height="10" rx="3" fill="#2a3a52" stroke="rgba(255,255,255,0.2)"/><rect x="22" y="16" width="76" height="${h.toFixed(1)}" fill="rgba(247,181,72,0.38)"/>${dicht > 0 ? `<rect x="22" y="${(14 + h).toFixed(1)}" width="76" height="3" rx="1.5" fill="#f7b548"/>` : ''}</svg>`;
  }

  const SCREENS = [
    { naam: 'Screen groot', waar: 'Woonkamer', dicht: 0, stand: 'Open', kiezen: true },
    { naam: 'Screen klein', waar: 'Woonkamer', dicht: 0.6, stand: '60% dicht', kiezen: true, nu: true },
    { naam: 'Zonnescherm', waar: 'Achtertuin', luifel: true, dicht: 0, stand: 'Ingerold', zin: 'Meldt zijn stand niet terug: dit is de laatste opdracht, gisteren 16:40.' },
  ];

  function screenKaart(s, tel) {
    const knoppen = s.luifel ? ['Uit', 'Stop', 'In'] : ['Open', 'Stop', 'Dicht'];
    const schuif = s.kiezen
      ? `<div class="schuif"><span>Open</span><div class="spoor"><i style="width: ${s.dicht * 100}%"></i><b style="left: calc(11px + (100% - 22px) * ${s.dicht})"></b></div><span>Dicht</span></div>`
      : '';
    return `<div class="glas app screen${tel ? ' tel-app' : ''}">
      <div class="kopje"><span class="ik" style="background: rgba(247,181,72,0.14); color: #f7b548">${ik(s.luifel ? 'zonnescherm' : 'screen', 22)}</span><div><b>${s.naam}</b><span class="waar">${s.waar}</span></div><div class="kw">${s.stand}</div></div>
      <div class="screenmidden">${raam(s.dicht, s.luifel)}<div class="screenrechts">${s.zin ? `<p class="mini geen-marge">${s.zin}</p>` : s.nu ? '<p class="mini geen-marge">Je zette hem om 13:05 op 60%.</p>' : '<p class="mini geen-marge">Helemaal open sinds 09:12.</p>'}${schuif}</div></div>
      <div class="drie">${knoppen.map((k, i) => `<span class="dknop${(s.luifel ? i === 2 : s.dicht === 0 ? i === 0 : false) ? ' aan' : ''}">${k}</span>`).join('')}</div>
    </div>`;
  }

  /* ---------------------------------------------------------- de auto */

  const autoKaart = (tel) => `<a class="glas app autokaart${tel ? ' tel-app' : ''}" href="#">
      <div class="kopje"><span class="ik" style="background: rgba(110,231,183,0.14); color: #6ee7b7">${ik('auto', 22)}</span><div><b>Toyota bZ4X</b><span class="waar">Oprit · Laadpaal</span></div><div class="kw">72%</div></div>
      <div class="autobalk"><i style="width: 72%"></i><s style="left: 80%"></s></div>
      <p class="mini geen-marge">Onderweg sinds 14:01 · 306 km bereik · laadgrens 80% (zelf gekozen)</p>
      <div class="autovoet"><span class="pagina">Pagina Auto ›</span><span class="instel">Instellen</span></div>
    </a>`;
  const paalKaart = (tel) => `<div class="glas app${tel ? ' tel-app' : ''}">
      <div class="kopje"><span class="ik" style="background: rgba(110,231,183,0.14); color: #6ee7b7">${ik('laadpaal', 22)}</span><div><b>Laadpaal</b><span class="waar">Oprit · Zaptec Go</span></div><div class="kw">vrij</div></div>
      <p class="mini geen-marge">Kabel eruit sinds 13:41 · laatste laadbeurt 0,6 kWh</p>
    </div>`;

  /* ------------------------------------------- de kleine kaarten op Thuis (#thuis) */

  /** Sluipverbruik als kleine kaart, net zo gebouwd als de kaart Aansluiting (fasekaart.css): kop, getal, staafjes, één zin. */
  function sluipKlein() {
    const laatste = NACHTEN.slice(-14);
    const staafjes = laatste
      .map((v) => `<i style="height: ${((v / 400) * 100).toFixed(0)}%; background: ${v >= 235 ? '#ff7a4d' : 'rgba(111,211,255,0.55)'}"></i>`)
      .join('');
    return `<a class="glas kaart fasekaart sluipklein">
      <div class="kop"><span class="ik" style="background: rgba(143,134,255,0.16); color: #8f86ff">${global.iconen.svg('sluip')}</span><h2 class="kop-3">Sluipverbruik</h2><span class="klein">vannacht</span><span class="pijl">›</span></div>
      <div class="sk-rij"><div class="totaal"><b>304 W</b><span style="color: #ff9a6b">119 W boven je gewone nacht</span></div><div class="sk-staafjes" aria-hidden="true">${staafjes}</div></div>
      <p class="fzin">Tien nachten op rij boven je gewone nacht van 185&nbsp;W.</p>
    </a>`;
  }

  /** Klein pijltje rechtsboven in een blad: naar de grote pagina (die ook onder Energie staat). */
  const naarPagina = (html) => html.replace('<span class="sluit">×</span>', '<span class="bknoppen"><a class="naarpag">Hele pagina ›</a><span class="sluit">×</span></span>');

  /** Het blad Aansluiting zoals het nu is, met het pijltje erbij. */
  const aansluitingBlad = (breed) => naarPagina(global.fasekaart.blad(global.fasekaart.stand(''), breed));

  /** De nacht in stappen van 10 minuten, 22:00 tot 07:00 (55 punten). */
  const NACHT = Array.from({ length: 55 }, (_, i) => {
    const koelkast = i % 5 < 2 ? 70 : 0;
    const avond = i < 12 ? 520 - i * 18 : 0;
    const ochtend = i > 50 ? (i - 50) * 90 : 0;
    return Math.max(304 + koelkast, avond) + ochtend + ((i * 37) % 11);
  });

  /** De nacht als lijn: het laagste uur tussen 01:00 en 05:00, je gewone nacht als stippellijn. */
  function nachtLijn(breed, hoog) {
    const max = 640;
    const x = (i) => (i / 54) * breed;
    const y = (w) => hoog - (w / max) * hoog;
    const punten = NACHT.map((w, i) => `${x(i).toFixed(1)},${y(w).toFixed(1)}`).join(' ');
    const uren = [22, 0, 2, 4, 6].map((u) => { const i = ((u + 2) % 24) * 6; return `<text x="${x(i).toFixed(1)}" y="${hoog + 16}" text-anchor="${u === 22 ? 'start' : 'middle'}" font-size="11" fill="#7f8e9c">${String(u).padStart(2, '0')}:00</text>`; }).join('');
    return `<svg class="fdag" viewBox="0 -18 ${breed} ${hoog + 38}" role="img" aria-label="Het verbruik vannacht">
      <rect x="${x(18)}" y="0" width="${x(42) - x(18)}" height="${hoog}" fill="rgba(143,134,255,0.10)" rx="6"/>
      <text x="${((x(18) + x(42)) / 2).toFixed(1)}" y="-5" text-anchor="middle" font-size="11" fill="#b9b3ff">hier meet de app</text>
      <line x1="0" x2="${breed}" y1="${y(185)}" y2="${y(185)}" stroke="#6ee7b7" stroke-width="1.5" stroke-dasharray="4 5"/>
      <text x="${breed}" y="${y(185) + 14}" text-anchor="end" font-size="11" fill="#6ee7b7">je gewone nacht 185 W</text>
      <polyline points="${punten}" fill="none" stroke="#ff9a6b" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      ${uren}
    </svg>`;
  }

  /** Het blad Sluipverbruik, van dezelfde bouw als het blad Aansluiting. */
  function sluipBlad(breed) {
    const kaart = sluipKlein();
    const binnen = kaart.slice(kaart.indexOf('<div class="sk-rij">'), kaart.lastIndexOf('</a>'));
    return naarPagina(`<div class="bkop"><div><h2>Sluipverbruik</h2><p>Wat je huis 's nachts gebruikt · gewoon 185 W</p></div><span class="sluit">×</span></div>
      <div class="bbalken">${binnen}</div>
      <div class="dagblok"><div class="dagkop"><h3>Vannacht</h3><div class="legenda"><span><i style="background: #ff9a6b"></i>verbruik</span><span><i style="background: #6ee7b7"></i>gewone nacht</span></div></div>${nachtLijn(breed, 120)}</div>
      <div class="pieken"><h3>De laatste nachten</h3><div class="pieklijst">
        <div class="piek"><span>Vannacht</span><b>304 W</b><small>+119 W</small></div>
        <div class="piek"><span>Gemiddeld</span><b>272 W</b><small>30 nachten</small></div>
        <div class="piek"><span>Per jaar</span><b>2.660 kWh</b><small>± € 665</small></div>
      </div></div>
      <div class="uitleg"><h3>Zo meet de app het</h3><p>Het laagste uur tussen 01:00 en 05:00, uit je slimme meter. Zonder eigen meter per apparaat noemt de app geen apparaat.</p></div>`);
  }

  global.energieRonde = { aansluitingBlad, sluipBlad, navMet, APPARATEN, ik, svgLijn, aansluitingGrafiek, perFaseBalken, sluipGrafiek, screenKaart, SCREENS, autoKaart, paalKaart, PIEKEN, PIEK_FASE, sluipKlein };
})(window);
