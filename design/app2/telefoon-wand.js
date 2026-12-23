/*
 * Wie woont hier (schets bij Inrichten), voor Wand-Telefoon-Wand en
 * Tel-Telefoon-Wand: eerst een profiel kiezen, dan wat het is (bewoner, scherm
 * of gast), en meteen zien wat dat op de telefoon en op de wand doet.
 * Standen: #sam #noa #noa-weg #tablet #els (nog kiezen) #els-gast #els-bewoner #lijst (telefoon).
 */
(function (global) {
  const GRIJS = '#aab6c6';
  const SCHERM = '#ffd08a';
  /** De accounts uit Home Assistant, met wat SunArc eruit opmaakt. */
  const PROFIEL = {
    sam: { naam: 'Sam', kleur: '#a9e6ff', soort: 'bewoner', jij: true, waarom: 'Je bent ingelogd en hebt een persoon in Home Assistant.' },
    noa: { naam: 'Noa', kleur: '#ff9cc2', soort: 'bewoner', waarom: 'Noa heeft een persoon in Home Assistant.' },
    tablet: { naam: 'Tablet hal', kleur: SCHERM, soort: 'scherm', waarom: 'Dit account mag alleen thuis inloggen, zoals de meeste tablets.' },
    els: { naam: 'Els', kleur: GRIJS, soort: null, waarom: 'Els heeft geen persoon in Home Assistant.' },
  };
  const lijn = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IK = {
    graden: lijn('<path d="M10 13.5V5.5a2.5 2.5 0 0 1 5 0v8a4.5 4.5 0 1 1-5 0z"/><path d="M12.5 9v8"/>'),
    kaarten: lijn('<rect x="4" y="4" width="7" height="9" rx="2"/><rect x="13" y="4" width="7" height="5" rx="2"/><rect x="4" y="15" width="7" height="5" rx="2"/><rect x="13" y="11" width="7" height="9" rx="2"/>'),
    bel: lijn('<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 21h4"/>'),
    groet: lijn('<path d="M4 6.5a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z"/>'),
    samen: lijn('<circle cx="9" cy="8" r="3"/><path d="M3.5 19c.5-3.3 2.7-5 5.5-5s5 1.7 5.5 5"/><path d="M15.5 5.3a3 3 0 0 1 0 5.4M17.5 14.5c1.7.7 2.7 2.2 3 4.5"/>'),
    huis: lijn('<path d="M4 11l8-7 8 7v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/><path d="M10 20.5V14h4v6.5"/>'),
    knop: lijn('<path d="M9 17.5h6M10 20.5h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2v.6h5v-.6c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>'),
    wis: lijn('<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>'),
    sleutel: lijn('<circle cx="8.5" cy="15.5" r="4"/><path d="M11.5 12.5L20 4M16 8l3 3"/>'),
    praten: lijn('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>'),
  };
  /** Wat het profiel doet: links op de telefoon, rechts op de wand. */
  const UITLEG = {
    bewoner: (n, jij) => [
      [jij ? 'Jouw telefoon' : `De telefoon van ${n}`, [
        ['graden', 'Een eigen temperatuur', jij ? 'Je telefoon gaat met je mee. Zo ziet het huis dat je thuis bent, en verwarmt het zoals jij het wilt.' : `De telefoon gaat met ${n} mee. Zo ziet het huis wanneer ${n} thuis is, en verwarmt het dan ${n === 'Noa' ? 'naar 21°' : `zoals ${n} het wil`}.`],
        ['kaarten', 'Eigen kaarten en kleur', jij ? 'Wat jij kiest, verandert niets op een andere telefoon.' : `Wat ${n} kiest, verandert niets op jouw telefoon.`],
        ['bel', 'Eigen meldingen', `${jij ? 'Je kiest' : `${n} kiest`} zelf waarover, ook onderweg.`],
      ]],
      ['De wand volgt de telefoon', [
        ['groet', jij ? 'Hij begroet je' : `Hij begroet ${n}`, `Zodra ${jij ? 'je' : n} thuiskomt.`],
        ['kaarten', jij ? 'Hij krijgt jouw kleur en kaarten' : `Hij krijgt de kleur en kaarten van ${n}`, 'Na tien minuten thuis. Zijn er meer bewoners thuis, dan geldt wie bovenaan staat.'],
        ['samen', 'Hij blijft van iedereen', 'Ook kinderen en bezoek doen er een lamp aan.'],
      ]],
    ],
    scherm: () => [
      ['Een tablet is geen bewoner', [
        ['huis', 'Hij gaat nooit de deur uit', 'Het huis kan er niet aan zien wie er thuis is. Daarvoor kijkt het naar jullie telefoons.'],
        ['graden', 'Geen eigen temperatuur of kaarten', 'Hij neemt over wat de bewoners kozen.'],
        ['sleutel', 'Wel een eigen account', 'Log je er met jouw naam in, dan groet hij alleen jou.'],
      ]],
      ['De wand is van iedereen', [
        ['groet', 'Hij begroet wie er thuis is', 'En krijgt de kleur, kaarten en favorieten van diegene.'],
        ['bel', 'Meldingen in beeld', 'Wat aandacht vraagt, en wie er aanbelt.'],
        ['praten', 'Hij luistert naar "Hé huis"', 'Als je dat aanzet. Tikken kan altijd.'],
      ]],
    ],
    gast: (n) => [
      [`De telefoon van ${n}`, [
        ['knop', 'Kijkt mee en bedient', `Lampen en screens doen het alleen als ${n} thuis is.`],
        ['graden', 'Geen eigen temperatuur', 'Het huis houdt die van de bewoners aan.'],
        ['wis', 'Er wordt niets bewaard', 'Geen eigen kaarten, kleur of meldingen.'],
      ]],
      ['De wand blijft van de bewoners', [
        ['groet', `Hij begroet ${n} ook`, `Zolang ${n} er is.`],
        ['kaarten', 'De kleur en kaarten veranderen niet', 'Die zijn van de bewoner die thuis is.'],
        ['huis', `${n} telt mee als iemand thuis`, 'Het huis gaat dan niet op Afwezig.'],
      ]],
    ],
  };
  const SOORT = { bewoner: 'Bewoner', scherm: 'Scherm', gast: 'Gast' };
  const KIES = {
    bewoner: ['Woont hier', 'Het huis let op de telefoon, en houdt rekening met een eigen temperatuur, kaarten en meldingen.'],
    scherm: ['Een tablet aan de wand', 'Hangt er voor iedereen, en volgt de telefoons van de bewoners.'],
    gast: ['Komt langs', 'Zoals familie of een oppas. Kijkt mee en bedient het huis, maar bewaart niets.'],
  };
  /** Wat elke soort heeft, om de drie naast elkaar te leggen. */
  const HEEFT = [['Eigen temperatuur', ['bewoner']], ['Eigen kaarten en meldingen', ['bewoner']], ['Telt als iemand thuis', ['bewoner', 'gast']]];
  const heeft = (s) => `<ul>${HEEFT.map(([n, w]) => `<li class="${w.includes(s) ? 'wel' : 'niet'}">${w.includes(s) ? lijn('<path d="M5 12.5l4.5 4.5L19 7.5"/>') : lijn('<path d="M7 12h10"/>')}<span>${w.includes(s) ? n : n.replace(/^Eigen/, 'Geen eigen').replace(/^Telt/, 'Telt niet')}</span></li>`).join('')}</ul>`;
  const soortVan = {};
  let wie = 'sam';
  let weg = false;
  const soort = (id = wie) => soortVan[id] ?? PROFIEL[id].soort;

  const gezicht = (id) => `<i class="tw-g" style="--k:${PROFIEL[id].kleur}">${id === 'tablet' ? lijn('<rect x="3" y="5" width="18" height="13" rx="2.5"/>') : PROFIEL[id].naam[0]}</i>`;
  const rij = (id) => `<button type="button" class="tw-rijtje" data-wie="${id}" aria-pressed="${id === wie}">${gezicht(id)}<span><b>${PROFIEL[id].naam}${PROFIEL[id].jij ? ' <small>jij</small>' : ''}</b><em class="${soort(id) ? '' : 'mist'}">${soort(id) ? SOORT[soort(id)] : 'Nog kiezen'}</em></span></button>`;
  const lijst = () => `${Object.keys(PROFIEL).map(rij).join('')}<button type="button" class="tw-rijtje erbij"><i class="tw-g">+</i><span><b>Iemand toevoegen</b></span></button>`;
  const keus = () => `<div class="tw-soort" role="group" aria-label="Wat is ${PROFIEL[wie].naam}?">${Object.entries(SOORT).map(([s, n]) => `<button type="button" data-soort="${s}" aria-pressed="${soort() === s}">${n}</button>`).join('')}</div>`;
  const kop = () => `<header class="tw-kop">${gezicht(wie)}<div><h2>${soort() ? (PROFIEL[wie].jij ? `Jij bent bewoner` : `${PROFIEL[wie].naam} is ${soort() === 'scherm' ? 'een scherm' : soort() === 'gast' ? 'gast' : 'bewoner'}`) : `Wat is ${PROFIEL[wie].naam}?`}</h2><p>${soort() && soortVan[wie] ? 'Veranderen kan altijd bij Instellingen › Bewoners.' : PROFIEL[wie].waarom}</p></div>${soort() ? keus() : ''}</header>`;
  const tel = (f, k, onder, klasse = '') => `<div class="tw-tel ${klasse}" data-tel style="--k:${k}"><div class="tw-glas"><img src="beelden/tw-tel-${f}.jpg" alt=""></div>${onder ? `<p>${onder}</p>` : ''}</div>`;
  const wand = (f, k) => `<div class="tw-tablet" style="--van:${k}"><img class="nu" src="beelden/tw-wand-${f}.jpg" alt="De wand"></div>`;
  const aanuit = (n, jij) => `<div class="tw-thuis"><button type="button" role="switch" aria-checked="${!weg}" data-thuis><i></i></button><b>${jij ? 'Jij bent' : `${n} is`} ${weg ? 'weg' : 'thuis'}</b><span>${weg ? `De wand is nu van ${jij ? 'Noa' : 'Sam'}.` : `De wand is nu van ${jij ? 'jou' : n}.`}</span></div>`;
  function toneel() {
    const p = PROFIEL[wie];
    if (soort() === 'bewoner') {
      const f = ['sam', 'noa'].includes(wie) ? wie : 'els';
      const ander = wie === 'sam' ? 'noa' : 'sam';
      return `${tel(f, p.kleur, '', weg ? 'weg' : '')}${wie === 'els' ? '<div class="tw-thuis"><b>Welke telefoon is van Els?</b><span>Zo ziet het huis wanneer Els thuis is.</span><button type="button" class="tw-knop">Kies telefoon</button></div>' : aanuit(p.naam, p.jij)}${wand(weg ? ander : wie === 'els' ? 'els' : wie, PROFIEL[weg ? ander : wie].kleur)}`;
    }
    if (soort() === 'scherm') return `<div class="tw-duo">${tel('sam', PROFIEL.sam.kleur, 'Sam')}${tel('noa', PROFIEL.noa.kleur, 'Noa')}</div><div class="tw-thuis"><b>Sam en Noa zijn thuis</b><span>De wand begroet allebei.</span></div>${wand('beide', PROFIEL.sam.kleur)}`;
    return `${tel('els', GRIJS, '')}<div class="tw-thuis"><b>Els is op bezoek</b><span>De wand blijft van Sam, en begroet Els erbij.</span></div>${wand('els', PROFIEL.sam.kleur)}`;
  }
  const punt = ([ik, b, z]) => `<div class="tw-punt"><i>${IK[ik]}</i><div><b>${b}</b><span>${z}</span></div></div>`;
  const uitleg = () => UITLEG[soort()](PROFIEL[wie].naam, PROFIEL[wie].jij).map(([h, ps]) => `<section class="tw-uitleg"><h3>${h}</h3>${ps.map(punt).join('')}</section>`).join('');
  const kaarten = () => `<div class="tw-kies">${Object.entries(KIES).map(([s, [b, z]]) => `<button type="button" class="tw-kaart" data-soort="${s}"><span class="tw-beeld">${s === 'scherm' ? wand('beide', SCHERM) : tel(s === 'gast' ? 'els' : 'noa', s === 'gast' ? GRIJS : PROFIEL.noa.kleur, '')}</span><b>${SOORT[s]}</b><strong>${b}</strong><span>${z}</span>${heeft(s)}</button>`).join('')}</div>`;
  const paneel = () => (soort() ? `${kop()}<div class="tw-toneel" data-toneel><svg class="tw-draad" data-draad aria-hidden="true"></svg>${toneel()}</div><div class="tw-twee">${uitleg()}</div>` : `${kop()}${kaarten()}`);

  /** De draad van elke telefoon die thuis is naar de wand. */
  function draden() {
    const t = document.querySelector('[data-toneel]');
    if (!t) return;
    const r = t.getBoundingClientRect();
    const w = t.querySelector('.tw-tablet').getBoundingClientRect();
    const svg = t.querySelector('[data-draad]');
    svg.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`);
    svg.innerHTML = soort() === 'gast' || (wie === 'els' && soort() === 'bewoner') ? '' : [...t.querySelectorAll('[data-tel]:not(.weg)')].map((e, i) => {
      const g = e.querySelector('.tw-glas').getBoundingClientRect();
      const k = e.style.getPropertyValue('--k');
      const [x1, y1, x2, y2] = [g.left + g.width / 2 - r.left, g.top - r.top, w.left - r.left + w.width * (0.3 - i * 0.12), w.top - r.top];
      const top = Math.min(y1, y2) - Math.min(30, r.width * 0.05);
      const d = `M${x1} ${y1} C${x1 + (x2 - x1) * 0.25} ${top} ${x1 + (x2 - x1) * 0.75} ${top} ${x2} ${y2}`;
      return `<path d="${d}" stroke="${k}" class="licht"/><path d="${d}" stroke="${k}" class="stip"/><circle cx="${x2}" cy="${y2}" r="4" fill="${k}"/>`;
    }).join('');
  }
  /** `teken` zet de pagina neer; de rest is van allebei de schetsen. */
  function begin(teken) {
    const doe = () => { teken(); draden(); };
    const lees = () => {
      const [id, extra] = location.hash.slice(1).split('-');
      if (!PROFIEL[id]) return;
      wie = id;
      weg = extra === 'weg';
      if (SOORT[extra]) soortVan[id] = extra;
    };
    lees();
    document.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.wie) { wie = b.dataset.wie; weg = false; global.telefoonWand.open = true; } else if (b.dataset.soort) { soortVan[wie] = b.dataset.soort; weg = false; } else if (b.hasAttribute('data-thuis')) weg = !weg; else if (b.hasAttribute('data-lijst')) global.telefoonWand.open = false; else return;
      doe();
    });
    doe();
    addEventListener('load', draden);
  }
  const open = () => Object.keys(PROFIEL).filter((id) => !soort(id)).map((id) => PROFIEL[id].naam);
  global.telefoonWand = { lijst, paneel, begin, nogOpen: open, gekozen: () => !!soort(), open: !!location.hash && location.hash !== '#lijst', nu: () => wie };
})(window);
