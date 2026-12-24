/*
 * SunArc Link ontbreekt nog (schets, 24 december 2026, wens Ricardo).
 *
 * Wat er al is: Inrichten heeft na Welkom de stap Koppelen. Met de add-on doet SunArc daar na één tik alles zelf
 * (neerzetten, Home Assistant herstarten, toevoegen), en de bel heeft een melding als het later werd. Wat mist:
 *   1. de reden is van toen het alleen om spraak ging; de losse app op je telefoon staat er niet bij;
 *   2. staat hij er via HACS maar is hij niet toegevoegd, dan zegt de bel niets;
 *   3. op een eigen server, zonder add-on, zegt de bel ook niets, en wat je zelf moet doen staat ver weg;
 *   4. de knop gaat naar Instellingen in plaats van dat je het meteen kunt regelen;
 *   5. wegtikken is voorgoed. Later is nu een week.
 *
 * Alleen de beheerder krijgt de melding, want alleen die kan het doen. De melding gaat vanzelf naar Eerder als het werkt.
 *
 * Standen (#): bel, uitleg, bezig, klaar, mislukt, bel-hacs, hacs, bel-zelf, zelf.
 */
'use strict';

(() => {
  const tel = document.body.classList.contains('is-tel');
  const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IK = {
    link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3A4.5 4.5 0 0 0 13 4.6l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3A4.5 4.5 0 0 0 11 19.4l1-1"/>',
    praten: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
    telefoon: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    vangnet: '<path d="M12 3l7.5 3v5.5c0 4.6-3.1 7.9-7.5 9.5-4.4-1.6-7.5-4.9-7.5-9.5V6z"/><path d="m8.8 12 2.3 2.3 4.2-4.6"/>',
    regelt: '<rect x="2.5" y="7" width="19" height="10" rx="5"/><circle cx="7.5" cy="12" r="2.4"/>',
    goed: '<path d="M5 12l5 5 9-10"/>',
  };
  const KEUZES = [['bel', 'De melding'], ['uitleg', 'Waarom, met de knop'], ['bezig', 'Terwijl het loopt'], ['klaar', 'Gelukt'], ['mislukt', 'Lukte niet'], ['hacs', 'Staat er via HACS'], ['bel-zelf', 'Eigen server: melding'], ['zelf', 'Eigen server: zelf doen']];

  /** Praten, je telefoon, het vangnet en regelen: eerst wat je er nu aan hebt. */
  const WAT = [
    ['praten', 'Praten met je huis', 'Vraag iets via Home Assistant, ook met je stem.', 'werkt nog niet', 'werkt'],
    ['telefoon', 'SunArc als app op je telefoon', 'Met een eigen icoon, en ook als je niet thuis bent.', 'werkt nog niet', 'kan nu'],
    ['vangnet', 'Een vangnet', 'Valt SunArc uit, dan weet Home Assistant wat terug moet.', 'werkt nog niet', 'kijkt mee'],
    ['regelt', 'SunArc laten regelen', 'De schakelaar daarvoor zit in SunArc Link. Hij staat uit.', 'voor later', 'voor later'],
  ];
  const wat = (af) => `<ul class="sl-wat">${WAT.map(([ik, b, z, nu, dan]) => `<li><span class="ik${af && ik !== 'regelt' ? ' af' : ''}">${svg(IK[af && ik !== 'regelt' ? 'goed' : ik])}</span><b>${b}</b><em class="${ik === 'regelt' ? 'straks' : af ? 'goed' : ''}">${af ? dan : nu}</em><span class="z">${z}</span></li>`).join('')}</ul>`;

  /** De verbinding: SunArc boven, Home Assistant onder, met het teken van SunArc Link ertussen: vaag zolang hij er niet is. */
  function beeld(hoe, anders) {
    const lijn = hoe === 'dicht'
      ? '<path d="M150 116V136M150 184V204" stroke="var(--mint)" stroke-width="5" stroke-linecap="round"/><image href="../../frontend/kit/link.svg" x="126" y="136" width="48" height="48"/>'
      : hoe === 'bezig'
        ? '<path class="stroom" d="M150 118V202" stroke="var(--ijs)" stroke-width="6" stroke-linecap="round"/>'
        : '<path d="M150 117V124M150 196V203" stroke="var(--zon)" stroke-width="5" stroke-linecap="round"/><circle cx="150" cy="160" r="30" fill="none" stroke="var(--zon)" stroke-width="2.5" stroke-dasharray="4 6"/><image href="../../frontend/kit/link.svg" x="129" y="138" width="42" height="42" opacity="0.65"/>';
    const zin = anders ?? { dicht: 'SunArc Link werkt', bezig: 'Bezig met koppelen', open: 'SunArc Link ontbreekt nog' }[hoe];
    return `<div class="sl-beeld ${hoe}"><svg viewBox="0 0 300 320" role="img" aria-label="${zin}">
      ${lijn}
      <circle cx="150" cy="62" r="52" fill="#101b2e" stroke="rgb(255 255 255 / .16)" stroke-width="1.5"/>
      <image href="../../frontend/kit/icoon.svg" x="112" y="24" width="76" height="76"/>
      <circle cx="150" cy="258" r="52" fill="#101b2e" stroke="rgb(255 255 255 / .16)" stroke-width="1.5"/>
      <path d="M121 262 150 233l29 29M129 256v28h42v-28" fill="none" stroke="#6fd3ff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="216" y="67" fill="#c9d4e6" font-size="16" font-weight="600">SunArc</text>
      <text x="216" y="254" fill="#c9d4e6" font-size="16" font-weight="600">Home</text><text x="216" y="274" fill="#c9d4e6" font-size="16" font-weight="600">Assistant</text>
    </svg><p>${zin}</p></div>`;
  }

  const kop = (h, lead) => `<div class="sl-kop"><div><h2>${h}</h2>${lead ? `<p class="sl-lead">${lead}</p>` : ''}</div><button type="button" class="sl-sluit" data-naar="bel" aria-label="Sluit">×</button></div>`;
  const blad = (h, lead, hoe, rechts, bij) => `<section class="sl-blad" role="dialog" aria-label="${h}">${kop(h, lead)}${beeld(hoe, bij)}<div class="sl-rechts">${rechts}</div></section>`;
  const doe = (knop, naar, later = 'Later') => `<div class="sl-doe"><button type="button" class="knop knop-licht" data-naar="${naar}">${knop}</button>${later ? `<button type="button" class="knop zacht" data-naar="bel">${later}</button>` : ''}</div>`;
  const stappen = (n) => `<ol class="kp-stappen">${['SunArc Link neerzetten', 'Home Assistant opnieuw starten', 'SunArc Link toevoegen'].map((s, i) => `<li class="${i < n ? 'klaar' : i === n ? 'nu' : ''}"><span class="nr">${i < n ? '✓' : i === n ? '' : i + 1}</span><span>${s}</span><small>${i === n && i === 1 ? 'nog zo’n 40 tellen' : ''}</small></li>`).join('')}</ol>`;

  function bel(titel, tekst, knop, naar) {
    return `<section class="sl-bel" aria-label="Meldingen"><div class="sl-kop"><h2 class="kop-2">Meldingen</h2><button type="button" class="sl-sluit" aria-label="Sluit">×</button></div>
      <h3>Vraagt aandacht</h3>
      <div class="sl-meld"><span class="ik" style="background: none"><img src="../../frontend/kit/link.svg" alt="" style="width: 32px; height: 32px; display: block"></span><b>${titel}</b><p>${tekst}</p><div class="sl-acties"><button type="button" class="licht" data-naar="${naar}">${knop}</button><button type="button">Later</button><span class="tijd">vandaag</span></div></div>
      <h3>Eerder</h3>
      <div class="sl-meld oud"><span class="ik">${svg(IK.goed)}</span><b>Airco zolder weer goed</b><p>Na 20 minuten zonder verbinding, om 14:05.</p></div></section>`;
  }
  const ZONDER = 'Zonder SunArc Link kun je niet via Home Assistant met je huis praten, en komt SunArc niet als app op je telefoon.';
  const WAAROM = 'SunArc Link is het stukje van SunArc dat in Home Assistant zelf draait.';

  const STANDEN = {
    bel: () => bel('SunArc Link ontbreekt nog', ZONDER, 'Bekijk en koppel', 'uitleg'),
    uitleg: () => blad('Voeg SunArc Link toe', `${WAAROM} Dit werkt er alleen mee:`, 'open', `${wat(false)}<p class="sl-noot">SunArc doet het zelf na jouw tik. Home Assistant start één keer opnieuw: zo’n minuut werken je automatiseringen niet.</p>${doe('Koppel nu', 'bezig')}`),
    bezig: () => blad('Even geduld', 'Valt het scherm even weg, dan gaat SunArc daarna hier verder.', 'bezig', `${stappen(1)}<p class="sl-noot">Je hoeft niets te doen.</p>`),
    klaar: () => blad('SunArc Link werkt', 'SunArc en Home Assistant werken nu samen.', 'dicht', `${wat(true)}${doe('Zet SunArc op je telefoon', 'klaar', 'Klaar')}`),
    mislukt: () => blad('Koppelen lukte niet', 'SunArc zelf werkt gewoon door.', 'open', `${stappen(2).replace('class="nu"', 'class=""').replace('<span class="nr"></span>', '<span class="nr">3</span>')}<p class="sl-noot fout">Home Assistant kon SunArc niet bereiken bij het toevoegen.</p><p class="sl-noot">Probeer het nog eens. Lukt het dan weer niet, voeg hem dan zelf toe: zoek in Home Assistant bij Integraties naar SunArc Link.</p><div class="sl-doe"><button type="button" class="knop knop-licht" data-naar="bezig">Probeer opnieuw</button><button type="button" class="knop zacht">Open Integraties</button></div>`),
    hacs: () => blad('SunArc Link is nog niet toegevoegd', `Hij staat al in Home Assistant, via HACS, maar doet nog niets. ${WAAROM}`, 'open', `${wat(false)}<p class="sl-noot">SunArc voegt hem toe na jouw tik. Home Assistant hoeft daarvoor niet opnieuw te starten.</p>${doe('Voeg toe', 'klaar')}`, 'Nog niet toegevoegd'),
    'bel-zelf': () => bel('SunArc Link ontbreekt nog', ZONDER, 'Zo voeg je hem toe', 'zelf'),
    zelf: () => blad('Voeg SunArc Link toe', 'SunArc draait bij jou op een eigen server. Daarom doe je dit zelf in Home Assistant, één keer.', 'open', `<ol class="sl-stap">
      <li class="af"><span class="nr">✓</span><b>Haal SunArc Link op via HACS</b><span class="z">Hij staat er.</span></li>
      <li class="af"><span class="nr">✓</span><b>Start Home Assistant opnieuw</b><span class="z">Gedaan.</span></li>
      <li><span class="nr">3</span><b>Voeg hem toe bij Integraties</b><button type="button" class="licht">Open Integraties</button><span class="z">Home Assistant vraagt om deze twee:</span>
        <div class="sl-kopie"><span>Adres</span><code>http://192.168.1.20:8099</code><button type="button">Kopieer</button><span>Sleutel</span><code>••••••••••••</code><button type="button">Kopieer</button></div></li></ol>
      <p class="sl-noot">SunArc ziet het vanzelf als het gelukt is.</p>`),
  };

  const vak = document.getElementById('sl');
  function teken() {
    const nu = STANDEN[location.hash.slice(1)] ? location.hash.slice(1) : 'bel';
    vak.innerHTML = STANDEN[nu]();
    document.getElementById('schets').innerHTML = KEUZES.map(([k, n]) => `<button type="button" data-naar="${k}" aria-pressed="${k === nu}">${n}</button>`).join('');
    if (tel) scrollTo(0, 0);
  }
  addEventListener('click', (e) => {
    const k = e.target.closest('[data-naar]');
    if (k) location.hash = k.dataset.naar;
  });
  addEventListener('hashchange', teken);
  teken();
})();
