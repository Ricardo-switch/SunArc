/*
 * Je huis › Dak: wat er onder het dak is (schets, 28 november 2026). Bij de
 * ouders van Ricardo: begane grond en 1e verdieping, en onder het schuine dak
 * alleen een lage vliering. De tekening liet de bovenste etage altijd
 * doorlopen tot in de nok (huis-maat.js), alsof het een zolder was; de 1e
 * verdieping kreeg zo schuine muren. Nu zegt de bewoner wat er onder het dak
 * is: een zolder met kamers, een vliering (laag, geen kamer), of niets.
 *
 *   (zonder)   vliering: de 1e verdieping heeft een plafond, het dak is dicht
 *   #zolder    zolder: de bovenste etage ligt onder het dak, met kamers
 *   #geen      niets onder het dak: het dak ligt dicht op de 1e verdieping
 */
(function (global) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const ik = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${global.iconen.binnen(n)}</svg>`;
  const WIJS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M12 10.5V9a1.5 1.5 0 0 1 3 0v2"/><path d="M15 11a1.5 1.5 0 0 1 3 0v3.5c0 3.6-2.2 6-5.6 6-2.4 0-3.7-.9-5-2.9L5 14.3c-.6-1 .6-2.2 1.6-1.4L9 15"/></svg>';
  const stand = (location.hash.slice(1) || 'vliering').split('/')[0];
  const nl = (n) => String(n).replace('.', ',');

  // Het huis van opzij: 7 m diep, twee etages van 2,8 m, goot 5,6 m en nok 7,6 m (bij een zolder hoger).
  const H = { diep: 7, etage: 2.8, goot: 5.6, nok: stand === 'zolder' ? 9.4 : stand === 'geen' ? 6.6 : 7.6 };

  /** Een klein huisje van opzij per keuze, met wat er onder het dak is. */
  function mini(soort) {
    const lijn = 'rgb(255 255 255 / 0.4)';
    const blauw = 'rgb(111 211 255 / 0.3)';
    const nok = soort === 'zolder' ? 4 : soort === 'geen' ? 14 : 9;
    let s = `<path d="M12 34V20H52V34" fill="${blauw}" stroke="${lijn}" stroke-width="1.5"/><line x1="12" x2="52" y1="27" y2="27" stroke="${lijn}" stroke-width="1"/>`;
    if (soort === 'zolder') s += `<path d="M10 20L32 ${nok}L54 20Z" fill="${blauw}" stroke="#6fd3ff" stroke-width="1.6" stroke-linejoin="round"/><rect x="27" y="12" width="10" height="5" rx="1" fill="#6fd3ff" opacity="0.7"/>`;
    if (soort === 'vliering') s += `<path d="M10 20L32 ${nok}L54 20Z" fill="rgb(160 170 180 / 0.35)" stroke="#c9d3dc" stroke-width="1.6" stroke-linejoin="round"/><line x1="14" x2="50" y1="20" y2="20" stroke="#eef3f7" stroke-width="2"/>`;
    if (soort === 'geen') s += `<path d="M10 20L32 ${nok}L54 20Z" fill="none" stroke="#c9d3dc" stroke-width="1.6" stroke-linejoin="round"/><line x1="14" x2="50" y1="20" y2="20" stroke="#eef3f7" stroke-width="2"/>`;
    return `<svg viewBox="0 0 64 38" width="64" height="38" aria-hidden="true">${s}<line x1="2" x2="62" y1="35" y2="35" stroke="rgb(110 231 183 / 0.5)" stroke-width="1.5"/></svg>`;
  }
  const KEUZES = [
    ['zolder', 'Zolder', 'een etage met kamers'],
    ['vliering', 'Vliering', 'laag, geen kamer'],
    ['geen', 'Niets', 'het dak ligt erop'],
  ];

  /* ---------------------------------------------------------- de doorsnede */

  function teken(svg, wand) {
    const r = svg.getBoundingClientRect();
    const W = r.width || 600;
    const Hh = r.height || 500;
    const nok = H.nok;
    const links = -3.2;
    const rechts = H.diep + 3.2;
    const k = Math.min((W - 40) / (rechts - links), (Hh - 70) / (nok + 0.8));
    const x0 = (W - (rechts - links) * k) / 2 - links * k;
    // Het huis in het midden van de hoogte, maar nooit onder de rand.
    const y0 = Math.min(Hh - 34, (Hh + nok * k) / 2 + 10);
    const X = (u) => x0 + u * k;
    const Y = (z) => y0 - z * k;
    const tekst = (u, z, t, kleur = 'rgb(255 255 255 / 0.85)', grootte = wand ? 15 : 12, anker = 'middle', dik = 700) => `<text x="${X(u)}" y="${Y(z)}" text-anchor="${anker}" font-family="Figtree, sans-serif" font-size="${grootte}" font-weight="${dik}" fill="${kleur}">${esc(t)}</text>`;
    let s = `<defs><pattern id="vl" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="rgb(160 170 180 / 0.16)"/><line x1="0" y1="0" x2="0" y2="9" stroke="rgb(201 211 220 / 0.35)" stroke-width="2"/></pattern></defs>`;
    // De grond.
    s += `<line x1="${X(links)}" x2="${X(rechts)}" y1="${Y(0)}" y2="${Y(0)}" stroke="#3f7d55" stroke-width="5" stroke-linecap="round"/>`;
    // De etages: de begane grond en de 1e verdieping, elk met hun naam en hoogte.
    const etage = (z0, naam, aan) => `<rect x="${X(0)}" y="${Y(z0 + H.etage)}" width="${H.diep * k}" height="${H.etage * k}" fill="${aan ? 'rgb(111 211 255 / 0.2)' : 'rgb(120 190 255 / 0.12)'}" stroke="#eef3f7" stroke-width="4"/>` + tekst(H.diep / 2, z0 + H.etage / 2 + 0.15, naam) + tekst(H.diep / 2, z0 + H.etage / 2 - 0.45, `${nl(H.etage)} m hoog`, 'rgb(255 255 255 / 0.5)', wand ? 13 : 10, 'middle', 600);
    s += etage(0, 'Begane grond', false);
    s += etage(H.etage, '1e verdieping', stand !== 'zolder');
    // Het dak: een zadeldak van goot tot nok, met wat eronder is.
    const dak = `M${X(-0.4)} ${Y(H.goot - 0.15)}L${X(H.diep / 2)} ${Y(nok)}L${X(H.diep + 0.4)} ${Y(H.goot - 0.15)}`;
    if (stand === 'zolder') {
      // De zolder: een derde etage onder het schuine dak, met een kamer erin (de muren schuin tot de nok).
      s += `<path d="M${X(0)} ${Y(H.goot)}L${X(H.diep / 2)} ${Y(nok - 0.2)}L${X(H.diep)} ${Y(H.goot)}Z" fill="rgb(111 211 255 / 0.2)" stroke="#6fd3ff" stroke-width="3" stroke-linejoin="round"/>`;
      s += tekst(H.diep / 2, H.goot + 1.25, 'Zolder', '#eef3f7');
      s += tekst(H.diep / 2, H.goot + 0.65, 'slaapkamer 2', 'rgb(255 255 255 / 0.55)', wand ? 13 : 10, 'middle', 600);
    } else if (stand === 'vliering') {
      // De vliering: dicht, gearceerd, boven het plafond van de 1e verdieping. Geen kamer, wel een plek voor apparaten.
      s += `<path d="M${X(0)} ${Y(H.goot)}L${X(H.diep / 2)} ${Y(nok - 0.2)}L${X(H.diep)} ${Y(H.goot)}Z" fill="url(#vl)" stroke="#c9d3dc" stroke-width="2" stroke-linejoin="round"/>`;
      s += tekst(H.diep / 2, H.goot + 0.75, 'Vliering', '#eef3f7', wand ? 14 : 11);
      // Een luik in het plafond van de overloop.
      s += `<rect x="${X(4.6)}" y="${Y(H.goot) - 3}" width="${0.8 * k}" height="6" rx="2" fill="#ffd27f"/>`;
      s += tekst(5.0, H.goot - 0.45, 'luik', 'rgb(255 210 127 / 0.85)', wand ? 12 : 9, 'middle', 600);
    } else {
      // Niets: het dak ligt dicht op het plafond van de 1e verdieping.
      s += `<path d="M${X(0)} ${Y(H.goot)}L${X(H.diep / 2)} ${Y(nok - 0.15)}L${X(H.diep)} ${Y(H.goot)}Z" fill="rgb(255 255 255 / 0.04)" stroke="rgb(255 255 255 / 0.25)" stroke-width="1.5" stroke-linejoin="round"/>`;
    }
    s += `<path d="${dak}" fill="none" stroke="#e8836b" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`;
    // De maten links: de goot en de nok.
    const maat = (z, t) => `<line x1="${X(-1.2)}" x2="${X(-0.5)}" y1="${Y(z)}" y2="${Y(z)}" stroke="rgb(255 255 255 / 0.45)" stroke-width="1.5"/>` + tekst(-1.4, z - 0.12, t, 'rgb(255 255 255 / 0.6)', wand ? 13 : 10, 'end', 600);
    s += maat(H.goot, `goot ${nl(H.goot)} m`);
    s += maat(nok, `nok ${nl(nok)} m`);
    if (stand === 'vliering' && wand) s += tekst(H.diep / 2, H.goot + 0.3, `${nl((nok - H.goot).toFixed(1))} m in de nok`, 'rgb(255 255 255 / 0.55)', wand ? 12 : 9, 'middle', 600);
    svg.setAttribute('viewBox', `0 0 ${W} ${Hh}`);
    svg.innerHTML = s;
  }

  /* ---------------------------------------------------------- het blad */

  const rij = (o) => `<button type="button" class="ht-rij"><span class="ik"${o.kleur ? ` style="color: ${o.kleur}"` : ''}>${ik(o.ik)}</span><span class="t"><b>${esc(o.titel)}</b>${o.zin ? `<small>${esc(o.zin)}</small>` : ''}</span>${o.rechts ? `<em>${esc(o.rechts)}</em>` : ''}</button>`;
  const stapper = (titel, waarde) => `<div class="dk-stap"><span>${titel}</span><button type="button" aria-label="Lager">−</button><b>${waarde}</b><button type="button" aria-label="Hoger">+</button></div>`;

  function blad() {
    const tegels = `<div class="wn-soorten">${KEUZES.map(([id, naam, zin]) => `<button type="button" class="wn-soort${id === stand ? ' aan' : ''}" aria-pressed="${id === stand}">${mini(id)}<b>${naam}</b><small>${zin}</small></button>`).join('')}</div>`;
    const kop = `<header><h3>Onder het dak</h3><span>${stand === 'zolder' ? 'zolder' : stand === 'geen' ? 'niets' : 'vliering'}</span></header>${tegels}`;
    if (stand === 'zolder') {
      return `${kop}
        ${rij({ ik: 'etages', titel: 'Etage onder het dak', zin: 'Zolder · 1 kamer', rechts: '›' })}
        <p class="ht-zin">De muren van de zolder lopen schuin tot het dak. Zo tekende SunArc de bovenste etage altijd.</p>`;
    }
    if (stand === 'geen') {
      return `${kop}
        <p class="ht-zin">De 1e verdieping krijgt een plafond en het dak ligt er dicht op. Er is geen ruimte onder het dak.</p>`;
    }
    return `${kop}
      ${stapper('Hoogte in de nok', '2,0 m')}
      ${rij({ ik: 'trap', titel: 'Luik in', zin: 'Overloop', rechts: 'Wijzig ›' })}
      <p class="ht-zin">De 1e verdieping krijgt een plafond. Een vliering is geen kamer: SunArc regelt er niets. Een apparaat kan er wel staan, zoals een omvormer.</p>
      <p class="ht-voet">De hoogte komt van de 3D-kaart als die het dak kent.</p>`;
  }

  const UITLEG = {
    vliering: 'Een lage vliering onder het dak. De 1e verdieping houdt op bij het plafond, het dak erboven is dicht.',
    zolder: 'Een zolder is een etage met kamers onder het schuine dak.',
    geen: 'Niets onder het dak: het dak ligt dicht op de 1e verdieping.',
  };

  function start(tel) {
    const svg = $('tekening');
    const doe = () => teken(svg, !tel);
    doe();
    addEventListener('resize', doe);
    $('blad').innerHTML = blad();
    // Een doorsnede van opzij: geen straat eronder.
    document.querySelector('.hm-straat')?.remove();
    $('uitleg').innerHTML = `${WIJS}<span>${esc(UITLEG[stand] ?? UITLEG.vliering)}</span>`;
    // De etages links: bij een vliering een dun laagje in het dak, zonder kamers.
    const stapel = $('stapel');
    if (stapel) {
      const laag = (naam, zin, aan, extra = '') => `<button type="button" class="ht-laag${aan ? ' aan' : ''}" aria-pressed="${aan}"${extra}><b>${naam}</b><small>${zin}</small></button>`;
      const dakLaag = stand === 'zolder' ? laag('Zolder', '1 kamer', false) : stand === 'vliering' ? laag('Vliering', 'geen kamer', false, ' style="height: 46px; background: repeating-linear-gradient(45deg, rgb(201 211 220 / 0.10) 0 6px, transparent 6px 12px); opacity: 0.85"') : '';
      stapel.innerHTML = `<div class="ht-dak" aria-hidden="true"></div>${dakLaag}${laag('1e', '2,8 m hoog', false)}${laag('Begane grond', '2,8 m hoog', false)}<div class="ht-grond" aria-hidden="true"></div><button type="button" class="ht-laag buiten"><b>Buiten</b><small>oprit, tuin</small></button>`;
    }
    const etages = document.querySelector('.tk-etages');
    if (etages) {
      const namen = [...(stand === 'zolder' ? ['Zolder'] : stand === 'vliering' ? ['Vliering'] : []), '1e', 'Begane grond', 'Buiten'];
      etages.innerHTML = namen.map((x) => `<button type="button" aria-pressed="false">${x}</button>`).join('');
      etages.style.gridTemplateColumns = `repeat(${namen.length}, 1fr)`;
    }
    document.querySelectorAll('[data-stand]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.stand === 'dak')));
  }

  global.vlieringSchets = { start };
})(window);
