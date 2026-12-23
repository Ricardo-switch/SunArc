/*
 * Waarom je telefoon een bewoner is en de wand niet (schets bij Inrichten, stap
 * Wie woont hier), voor Wand-Telefoon-Wand en Tel-Telefoon-Wand. Je tikt wie er
 * thuis is; de telefoon die er is, licht op en de wand wordt van diegene.
 * Standen: #sam (standaard) #noa #beide, en #kiezen voor de eerste keer inloggen.
 */
(function (global) {
  const KLEUR = { sam: '#a9e6ff', noa: '#ff9cc2' };
  const NAAM = { sam: 'Sam', noa: 'Noa' };
  const wie = (id) => `<b style="color:${KLEUR[id]}">${NAAM[id]}</b>`;
  /** Wie er thuis is: van wie de wand dan is, en wat er in huis gebeurt. */
  const STANDEN = {
    sam: { knop: 'Sam', thuis: ['sam'], kop: `${wie('sam')} is thuis`, zin: `De woonkamer gaat naar <b>20,5°</b> en de wand toont de kaarten van Sam.` },
    noa: { knop: 'Noa', thuis: ['noa'], kop: `${wie('noa')} is thuis`, zin: `De woonkamer gaat naar <b>21°</b> en de wand toont de kaarten van Noa.` },
    beide: { knop: 'Allebei', thuis: ['sam', 'noa'], kop: `${wie('sam')} en ${wie('noa')} zijn thuis`, zin: 'De wand begroet allebei. Sam staat bovenaan bij de bewoners, dus het wordt <b>20,5°</b>.' },
  };
  const KANT = {
    telefoon: {
      kop: 'Je telefoon ben jij',
      waarom: 'Je logt één keer in met je eigen naam. Je telefoon gaat met je mee, dus het huis ziet eraan of je thuis bent.',
      punten: [
        ['graden', 'Jouw eigen temperatuur', 'Wil jij 21° en je huisgenoot 20,5°? Het huis volgt wie er thuis is.'],
        ['bel', 'Wat je kiest, is van jou', 'Je meldingen, kaarten en kleur. Op de telefoon van een ander verandert er niets.'],
      ],
    },
    wand: {
      kop: 'De wand is van het huis',
      waarom: 'Een tablet gaat nooit de deur uit. Het huis kan er dus niet aan zien wie er is. Daarom volgt de wand jullie telefoons.',
      punten: [
        ['kleur', 'Hij wordt van wie er thuis is', 'Kom je thuis, dan groet hij je. Na tien minuten heeft hij jouw kleur, kaarten en favorieten.'],
        ['samen', 'Iedereen kan erbij', 'Ook kinderen en bezoek doen een lamp aan of vragen iets, zonder telefoon.'],
      ],
    },
  };
  const LET = '<b>Geef de tablet een eigen account.</b> Log je er met jouw naam in, dan groet hij alleen jou.';
  const lijn = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IK = {
    graden: lijn('<path d="M10 13.500V5.500a2.500 2.500 0 0 1 5 0v8a4.500 4.500 0 1 1-5 0z"/><path d="M12.500 9v8"/>'),
    bel: lijn('<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15z"/><path d="M10 21h4"/>'),
    kleur: lijn('<rect x="3" y="5" width="18" height="13" rx="2.500"/><path d="M8.500 14.500c.500-1.700 1.800-2.500 3.500-2.500s3 .800 3.500 2.500"/><circle cx="12" cy="9.300" r="1.500"/>'),
    samen: lijn('<circle cx="9" cy="8" r="3"/><path d="M3.500 19c.500-3.300 2.700-5 5.500-5s5 1.700 5.500 5"/><path d="M15.500 5.300a3 3 0 0 1 0 5.400M17.500 14.500c1.700.700 2.700 2.200 3 4.500"/>'),
  };
  const telefoon = (id) => `<div class="tw-tel" data-tel="${id}" style="--k:${KLEUR[id]}"><div class="tw-glas"><img src="beelden/tw-tel-${id}.jpg" alt="SunArc op de telefoon van ${NAAM[id]}"></div><p><b>${NAAM[id]}</b><span></span></p></div>`;
  const toneel = () => `<div class="tw-toneel" data-toneel>
    <svg class="tw-draad" data-draad aria-hidden="true"></svg>
    ${telefoon('noa')}${telefoon('sam')}
    <p class="tw-zin" data-zin role="status"></p>
    <div class="tw-tablet">${Object.keys(STANDEN).map((s) => `<img data-wand="${s}" src="beelden/tw-wand-${s}.jpg" alt="${s === 'beide' ? 'De wand voor Sam en Noa' : `De wand als ${NAAM[s]} thuis is`}">`).join('')}</div>
  </div>`;
  const keuze = () => `<div class="tw-keuze" role="group" aria-label="Wie is er thuis?"><span>Wie is er thuis?</span><div>${Object.entries(STANDEN).map(([s, o]) => `<button type="button" data-stand="${s}">${o.knop}</button>`).join('')}</div></div>`;
  const uitleg = (k, knop = '') => {
    const o = KANT[k];
    return `<section class="tw-uitleg k-${k}"><h2>${o.kop}</h2><p>${o.waarom}</p><div class="tw-punten">${o.punten.map(([ik, b, z]) => `<div class="tw-punt"><i>${IK[ik]}</i><div><b>${b}</b><span>${z}</span></div></div>`).join('')}</div>${knop}</section>`;
  };
  /** Zet wie er thuis is, en trek de draad van elke telefoon die er is naar de wand. */
  function zet(s) {
    const o = STANDEN[s];
    const van = o.thuis[0];
    const t = document.querySelector('[data-toneel]');
    t.style.setProperty('--van', KLEUR[van]);
    document.querySelectorAll('[data-stand]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.stand === s)));
    t.querySelectorAll('[data-wand]').forEach((i) => i.classList.toggle('nu', i.dataset.wand === s));
    t.querySelectorAll('[data-tel]').forEach((e) => {
      const er = o.thuis.includes(e.dataset.tel);
      e.classList.toggle('weg', !er);
      e.querySelector('p span').textContent = er ? 'thuis' : 'onderweg';
    });
    t.querySelector('[data-zin]').innerHTML = kiezen() ? '<strong>De wand volgt de telefoons</strong>Daar staan de kleur en kaarten van wie er thuis is.' : `<strong>${o.kop}</strong>${o.zin}`;
    const r = t.getBoundingClientRect();
    const w = t.querySelector('.tw-tablet').getBoundingClientRect();
    const draad = t.querySelector('[data-draad]');
    draad.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`);
    draad.innerHTML = o.thuis.map((id, i) => {
      const g = t.querySelector(`[data-tel="${id}"] .tw-glas`).getBoundingClientRect();
      const [x1, y1, x2, y2] = [g.left + g.width / 2 - r.left, g.top - r.top, w.left - r.left + w.width * (0.3 + i * -0.12), w.top - r.top];
      const top = Math.min(y1, y2) - Math.min(34, r.width * 0.05);
      const d = `M${x1} ${y1} C${x1 + (x2 - x1) * 0.25} ${top} ${x1 + (x2 - x1) * 0.75} ${top} ${x2} ${y2}`;
      return `<path d="${d}" stroke="${KLEUR[id]}" class="licht"/><path d="${d}" stroke="${KLEUR[id]}" class="stip"/><circle cx="${x2}" cy="${y2}" r="4" fill="${KLEUR[id]}"/>`;
    }).join('');
  }
  function begin() {
    const s = location.hash.slice(1);
    document.querySelectorAll('[data-stand]').forEach((b) => b.addEventListener('click', () => zet(b.dataset.stand)));
    const nu = () => zet(STANDEN[s] ? s : kiezen() ? 'beide' : 'sam');
    nu();
    addEventListener('load', nu);
  }
  const kiezen = () => location.hash === '#kiezen';
  global.telefoonWand = { toneel, keuze, uitleg, LET, begin, kiezen };
})(window);
