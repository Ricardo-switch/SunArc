/*
 * Sensoren bij Apparaten (schets, 16 december 2026): een eigen soort, achteraan,
 * voor Wand-Apparaten-Sensoren en Tel-Apparaten-Sensoren. Bouwt op
 * apparaten-soorten.js en apparaten-cameras.js: dezelfde pagina, met Sensoren erbij.
 *
 * Alleen echte sensoren: een apparaat in Home Assistant met een merk en een
 * model dat er is om te meten (een deursensor, een bewegingsmelder, een
 * rookmelder), niet wat Home Assistant zelf uitrekent (helpers, sjablonen,
 * het weer) en niet een sensor die in een ander apparaat zit (de temperatuur
 * van een airco of thermostaat staat bij dat apparaat).
 *
 * Elke sensor zegt wat hij meet, met de waarde van nu, en waar hij zit: een
 * deur, een raam of een kamer. Heeft hij in Home Assistant geen gebied, dan
 * staat er oranje Nog geen plek, met de weg naar Je huis.
 *
 * Het voorbeeld is het huis van Ricardo op 16 december 2026, uit Home
 * Assistant (keuzes van Ricardo dezelfde dag: rookmelders horen hier, en de
 * temperatuur van een sensor kan de meter van zijn kamer worden, #beweging).
 * De Sensor voordeur (SONOFF) heeft geen gebied en staat daardoor
 * nergens; de Bewegingssensor entree heeft ook geen gebied, maar staat in Je
 * huis al in de hal. De Bewegingssensor zolder en drie Nest Protects hebben
 * een gebied.
 */
(function (global) {
  'use strict';
  const s = global.schets;
  const CONTACT = '<rect x="4.5" y="5" width="8" height="14" rx="2"/><rect x="14.5" y="7.5" width="5" height="9" rx="1.6"/><path d="M8.5 9v2"/>';
  const ik = (n) => (n === 'contact' ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CONTACT}</svg>` : s.ik(n));

  /*
   * `meet`: wat hij kan, met de waarde van nu. `plek`: waar hij zit, of null.
   * `via`: hoe de plek gekozen is (een deur in Je huis, of het gebied in
   * Home Assistant). `nu`: de stand in één woord, met de kleur van de stip.
   */
  const SENSOREN = [
    {
      id: 'voordeur', icoon: 'contact', naam: 'Sensor voordeur', model: 'SONOFF Contact sensor',
      nu: ['Dicht · sinds 14:02', 'var(--mint)'],
      meet: [['Open of dicht', 'Dicht'], ['Batterij', '100%'], ['Losgehaald', 'Nee']],
      plek: null, wat: 'deur of raam',
    },
    {
      id: 'entree', icoon: 'beweging', naam: 'Bewegingssensor entree', model: 'Philips Hue motion sensor',
      nu: ['Niemand gezien', 'rgba(255,255,255,0.28)'],
      meet: [['Beweging', 'Nee'], ['Temperatuur', '20,2°'], ['Licht', '14 lux'], ['Batterij', '39%']],
      plek: 'Hal · begane grond', via: 'in Je huis gekozen',
    },
    {
      id: 'zolder', icoon: 'beweging', naam: 'Bewegingssensor zolder', model: 'Philips Hue motion sensor',
      nu: ['Niemand gezien', 'rgba(255,255,255,0.28)'],
      meet: [['Beweging', 'Nee'], ['Temperatuur', '18,4°'], ['Licht', '21 lux'], ['Batterij', '100%']],
      plek: 'Wasruimte · zolder', via: 'uit Home Assistant',
    },
    {
      id: 'rook-keuken', icoon: 'rook', naam: 'Rookmelder keuken', model: 'Google Nest Protect',
      nu: ['Niets aan de hand', 'var(--mint)'],
      meet: [['Rook', 'Nee'], ['Koolmonoxide', '0 ppm'], ['Batterij', '86%']],
      plek: 'Woonkamer · begane grond', via: 'uit Home Assistant',
    },
    {
      id: 'rook-entree', icoon: 'rook', naam: 'Rookmelder entree', model: 'Google Nest Protect',
      nu: ['Niets aan de hand', 'var(--mint)'],
      meet: [['Rook', 'Nee'], ['Koolmonoxide', '0 ppm'], ['Batterij', '78%']],
      plek: 'Hal · begane grond', via: 'uit Home Assistant',
    },
    {
      id: 'rook-zolder', icoon: 'rook', naam: 'Rookmelder zolder', model: 'Google Nest Protect',
      nu: ['Niets aan de hand', 'var(--mint)'],
      meet: [['Rook', 'Nee'], ['Koolmonoxide', '0 ppm'], ['Batterij', '83%']],
      plek: 'Wasruimte · zolder', via: 'uit Home Assistant',
    },
  ];

  const SOORT = { id: 'sensoren', naam: 'Sensoren', icoon: 'beweging', kleur: '156, 192, 228', vorm: 'sensor', wat: 'Deur, raam, beweging, rook' };
  s.SOORTEN.push(SOORT);
  // Zodat de rij bovenaan ze telt.
  s.APPARATEN.push(...SENSOREN.map((x) => ({ ...x, soort: 'sensoren' })));
  const vlak = `background: rgba(${SOORT.kleur}, 0.14); color: rgb(${SOORT.kleur})`;

  const meetLijst = (m) => `<div class="sn-kan">${m.map(([naam, waarde]) => `<div><span>${naam}</span><b>${waarde}</b></div>`).join('')}</div>`;
  const plekRegel = (x) =>
    x.plek
      ? `<div class="sn-plek"><span>Zit in</span><b>${x.plek}</b></div>`
      : `<div class="sn-plek mist-plek"><span class="mist">Nog geen plek</span><a>Sleep naar een ${x.wat} ›</a></div>`;

  function sensorKaart(x, gekozen) {
    return `<section class="app glas sn${x.plek ? '' : ' zonder'}${gekozen ? ' gekozen' : ''}" data-sensor="${x.id}">
      <div class="kopje"><span class="ik" style="${vlak}">${ik(x.icoon)}</span><div><b>${x.naam}</b><span class="waar">${x.model}</span></div><div></div></div>
      <div class="stand"><i style="background: ${x.nu[1]}"></i>${x.nu[0]}</div>
      ${meetLijst(x.meet)}
      ${plekRegel(x)}
    </section>`;
  }

  /** De soort Sensoren: wat nog geen plek heeft eerst. */
  function sensorBlok(gekozen) {
    const voor = [...SENSOREN.filter((x) => !x.plek), ...SENSOREN.filter((x) => x.plek)];
    const zonder = SENSOREN.filter((x) => !x.plek).length;
    return `<section class="soort" id="soort-sensoren" style="--breed: 3">
      <h2><span class="ik" style="${vlak}">${ik('beweging')}</span>${SOORT.naam}<small>${SENSOREN.length} sensoren${zonder ? ` · <span class="oranje">${zonder} zonder plek</span>` : ''}</small></h2>
      <div class="kaarten">${voor.map((x) => sensorKaart(x, x.id === gekozen)).join('')}</div>
      <p class="voet">Alleen sensoren die echt in huis hangen. Een sensor in een ander apparaat staat bij dat apparaat: de temperatuur van de airco’s, de Nest en de radiatorknop. Wat Home Assistant zelf uitrekent, staat hier niet.</p>
    </section>`;
  }

  /*
   * Het blad van de Sensor voordeur (#blad): nog zonder plek. Kiezen kan hier
   * met een tik, of in Je huis door hem naar de deur te slepen; daar zie je
   * waar hij zit. Wat SunArc ermee doet staat erbij, zodat duidelijk is
   * waarom een plek telt.
   */
  function sensorBlad() {
    const x = SENSOREN[0];
    const deur = (naam, tip) => `<button type="button" class="sn-kies${tip ? ' tip' : ''}">${naam}</button>`;
    return `<aside class="blad glas snblad">
      <div class="bkop"><div><h2>${x.naam}</h2><p>${x.model} · deursensor</p></div><span class="sluit">×</span></div>
      <div class="sn-groot"><i></i><b>Dicht</b><span>sinds 14:02</span></div>
      <div><h3 class="bh">Wat hij meet</h3>${meetLijst(x.meet)}</div>
      <div><h3 class="bh">Zit op <span class="mist">Nog geen plek</span></h3>
        <div class="sn-keuzes">${deur('Voordeur', true)}${deur('Deur hal')}${deur('Deur toilet')}${deur('Schuifpui')}${deur('Raam links')}${deur('Raam rechts')}</div>
        <a class="sn-naar">${ik('huis3d')}<span><b>In Je huis slepen</b><small>Sleep hem op de tekening naar zijn deur of raam</small></span><em>›</em></a>
      </div>
      <div><h3 class="bh">Met een plek doet SunArc</h3>
        <ul class="sn-wat"><li><b>Thuis</b> zegt het boven het huis als de deur openstaat.</li><li><b>Te doen</b> zet hem bovenaan na een half uur open.</li><li><b>Leren</b> telt een kwartier met een deur naar buiten of een raam open niet mee. Een binnendeur alleen op Thuis.</li></ul>
      </div>
      <p class="hoe">In Home Assistant heeft hij geen gebied. Daarom stond hij nergens.</p>
    </aside>`;
  }

  /*
   * Het blad van de Bewegingssensor entree (#beweging). Keuze van Ricardo
   * (16 december 2026): de temperatuur van een sensor kan de meter van zijn
   * kamer worden. Thuis toont dan die temperatuur bij de kamer; hoort de kamer
   * bij een zone, dan kies je bij Meten en regeling of hij meetelt.
   */
  function bewegingBlad() {
    const x = SENSOREN[1];
    return `<aside class="blad glas snblad">
      <div class="bkop"><div><h2>${x.naam}</h2><p>${x.model} · Hal</p></div><span class="sluit">×</span></div>
      <div class="sn-groot rustig"><i></i><b>Niemand gezien</b><span>laatst 13:48</span></div>
      <div><h3 class="bh">Wat hij meet</h3>${meetLijst(x.meet)}</div>
      <div class="instelling"><span class="ik" style="${vlak}">${ik('klimaat')}</span><div><b>Meter van de hal</b><small>Thuis toont 20,2° bij de hal. Hoort de kamer bij een zone, dan kies je bij Meten en regeling of hij meetelt.</small></div><span class="schakel" role="switch" aria-checked="true" aria-label="Meter van de hal"></span></div>
      <div><h3 class="bh">Zit in</h3><a class="sn-naar">${ik('hal')}<span><b>Hal</b><small>Begane grond · in Je huis gekozen</small></span><em>›</em></a></div>
      <div><h3 class="bh">Wat SunArc ermee doet</h3>
        <ul class="sn-wat"><li><b>Thuis</b> laat beweging in de hal zien, ook op het always-on display.</li><li><b>Batterij</b> staat bij Te doen als hij onder de 20% komt.</li></ul>
      </div>
      <p class="hoe">In Home Assistant heeft hij geen gebied. De hal is in Je huis gekozen.</p>
    </aside>`;
  }

  const oudBlok = s.soortBlok;
  s.soortBlok = (x, gekozen) => (x.id === 'sensoren' ? sensorBlok(gekozen) : oudBlok(x));
  Object.assign(s, { SENSOREN, sensorBlok, sensorBlad, bewegingBlad, sensorKaart });
})(window);
