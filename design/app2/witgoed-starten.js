/*
 * Witgoed starten per koppeling (schets, besluit 415 in wording). Gedeeld door
 * Wand-Witgoed-Starten.html en Tel-Witgoed-Starten.html.
 *
 * Ricardo: het starten moet voor alle wasmachines en drogers werken. Elke
 * koppeling start op een eigen manier: een knop Start, een knop Start/pauze,
 * het gekozen programma op Actief zetten, of een keuzelijst op Draaien. SunArc
 * kiest de manier op de vaste sleutel van de koppeling, nooit op het woord
 * "start" in de naam (dan pakt hij bij Samsung zo de knop Diagnose starten).
 *
 * Wat de bewoner ziet: op de kaart wat hij op de machine moet doen, in zijn
 * woorden (Remote Start, Smart Control, MobileStart), en in het blad ook hoe
 * SunArc hem straks start. Mist er iets in Home Assistant, dan één oranje
 * regel met wat te doen. De keuze van de koppeling bovenaan is alleen voor de
 * schets: de app weet de koppeling zelf.
 */
(function () {
  'use strict';

  const KOPPELINGEN = [
    {
      id: 'hc', merk: 'Bosch', via: 'Home Connect', toestel: 'Droger', programma: 'Katoen, kastdroog',
      knop: 'Remote Start', stap: 'Druk op de machine op Remote Start.',
      start: 'SunArc zet het programma dat je koos op actief. Daarmee start hij.',
    },
    {
      id: 'hca', merk: 'Bosch', via: 'Home Connect Alt', toestel: 'Droger', programma: 'Katoen, kastdroog',
      knop: 'Remote Start', stap: 'Druk op de machine op Remote Start.',
      start: 'SunArc drukt op Start/pauze, alleen als hij klaarstaat. Draait hij al, dan nooit.',
    },
    {
      id: 'st', merk: 'Samsung', via: 'SmartThings', toestel: 'Wasmachine', programma: 'Eco 40-60, 40°',
      knop: 'Smart Control', stap: 'Druk op de machine op Smart Control. Na het openen van de deur moet het opnieuw.',
      start: 'SunArc zet de machine op draaien.',
    },
    {
      id: 'lt', merk: 'Samsung', via: 'LocalThings', toestel: 'Wasmachine', programma: 'Eco 40-60, 40°',
      knop: 'Smart Control', stap: 'Druk op de machine op Smart Control. Na het openen van de deur moet het opnieuw.',
      start: 'SunArc drukt op Start, nooit op pauze of diagnose.',
    },
    {
      id: 'lg', merk: 'LG', via: 'LG ThinQ', toestel: 'Wasmachine', programma: 'Katoen, 40°',
      knop: 'Remote Start', stap: 'Druk op de machine op Remote Start.',
      start: 'SunArc zet de werking op start.',
    },
    {
      id: 'mi', merk: 'Miele', via: 'Miele', toestel: 'Droger', programma: 'Katoen, kastdroog',
      knop: 'MobileStart', stap: 'Druk op de machine op MobileStart.',
      start: 'SunArc drukt op Start, nooit op pauze of diagnose.',
      mist: { zin: 'De startknop staat in Home Assistant uit. Zet hem aan bij het apparaat, dan kan SunArc starten.', knop: 'Open in Home Assistant' },
    },
    {
      id: 'geen', merk: 'Ander merk', via: 'een koppeling zonder starten', toestel: 'Wasmachine', programma: null,
      knop: null, stap: null,
      start: null,
      mist: { zin: 'SunArc vindt bij deze machine geen manier om te starten. Hij zegt wel wanneer het goed uitkomt.', knop: null },
    },
  ];

  const IK = {
    droger: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="13" r="4.5"/><path d="M10 12.5c1-1 3 1 4 0"/><path d="M7 6.5h2"/>',
    wasmachine: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="13" r="4.5"/><path d="M8 13c1.3 1 2.7-1 4 0s2.7 1 4 0"/><path d="M7 6.5h2"/>',
    zon: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  };
  const ik = (soort, kleur = 'currentColor') => `<svg viewBox="0 0 24 24" fill="none" stroke="${kleur}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${IK[soort]}</svg>`;

  /** De kaart bij Apparaten, voor hij klaarstaat. */
  function kaart(k, regel) {
    const soort = k.toestel === 'Droger' ? 'droger' : 'wasmachine';
    const onder = !k.knop
      ? `<p class="kaartregel">Starten doe je zelf. SunArc zegt wanneer het goed uitkomt.</p>`
      : regel === 'merk'
        ? `<p class="kaartregel let">Druk op <b>${k.knop}</b> om hem op zon te laten starten ›</p>`
        : `<p class="kaartregel">Hoe zet ik hem klaar? ›</p>`;
    return `<article class="glas wgkaart">
      <div class="wgkop"><span class="wgik">${ik(soort)}</span><div><b>${k.toestel}</b><span>${k.merk} · Bijkeuken</span></div><span class="wgstand">Uit</span></div>
      <p class="wgzin">${k.programma ? `Laatst ${k.programma}.` : 'Staat uit.'}</p>
      ${onder}
    </article>`;
  }

  /** Het blad: zo zet je hem klaar, en zo start SunArc hem. */
  function blad(k) {
    const stappen = k.knop
      ? [
          ['Vul hem en kies een programma', 'Op de machine zelf, zoals altijd.'],
          [`Zet ${k.knop} aan`, k.stap],
          ['Kies hoe laat hij uiterlijk klaar moet zijn', 'Hier op de kaart. Geen haast: dan op zon, uiterlijk om 15:00.'],
        ]
      : [['Vul hem en kies een programma', 'Op de machine zelf, zoals altijd.'], ['Start hem zelf', 'Op de machine of in de app van het merk.']];
    const lijst = stappen.map(([b, s], i) => `<li${i === 1 && k.knop ? ' class="nu"' : ''}><i>${i + 1}</i><b>${b}</b><span>${s}</span></li>`).join('');
    const mist = k.mist ? `<div class="mist"><span class="stip"></span><p>${k.mist.zin}</p>${k.mist.knop ? `<button type="button" class="doe">${k.mist.knop}</button>` : ''}</div>` : '';
    return `<h2>${k.toestel}</h2>
      <p class="wat">Zo zet je hem klaar</p>
      <ol>${lijst}</ol>
      ${mist}
      ${k.start ? `<div class="zo"><span class="zoik">${ik('zon', 'var(--zon)')}</span><div><b>Zo start SunArc hem</b><span>${k.start} Op zon, en anders op tijd om uiterlijk klaar te zijn.</span></div></div>` : ''}
      <p class="via">Via ${k.via}</p>
      <div class="onder"><button type="button" class="knop-zacht">Begrepen</button></div>`;
  }

  /** De keuze van de koppeling: alleen in de schets. */
  function keuze(actief) {
    return KOPPELINGEN.map((k) => `<a href="#${k.id}${regel() === 'merk' ? '' : '/kort'}"${k.id === actief ? ' aria-current="page"' : ''}><b>${k.merk}</b><span>${k.via}</span></a>`).join('');
  }

  const regel = () => (location.hash.includes('/kort') ? 'kort' : 'merk');

  function teken() {
    const id = location.hash.slice(1).split('/')[0] || 'hca';
    const k = KOPPELINGEN.find((x) => x.id === id) ?? KOPPELINGEN[1];
    document.getElementById('keuze').innerHTML = keuze(k.id);
    document.getElementById('kaart').innerHTML = kaart(k, regel());
    document.getElementById('blad').innerHTML = blad(k);
    for (const a of document.querySelectorAll('[data-regel]')) a.setAttribute('aria-current', a.dataset.regel === regel() ? 'page' : 'false');
    for (const a of document.querySelectorAll('[data-regel]')) a.href = `#${k.id}${a.dataset.regel === 'kort' ? '/kort' : ''}`;
  }
  addEventListener('hashchange', teken);
  teken();
})();
