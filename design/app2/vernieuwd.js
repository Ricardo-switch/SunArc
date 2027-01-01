/*
 * SunArc is vernieuwd (schets, 7 december 2026). Eén keer, over Thuis, voor wie
 * van 0.178.2 naar de eerste main gaat: zes bladzijden om door te vegen, met aan
 * het eind de keuze om SunArc per kamer te laten regelen. Daarna staat het blad
 * bij Versie. Dezelfde bladzijden op de wand en de telefoon (niet dubbel).
 *
 * Keuzes van 7-12: eenmalig over Thuis; een paar bladzijden. De getallen komen
 * uit nieuw.json (0.179.0 t/m 0.286.2).
 *
 * Keuzes van 11-12 (blok 9): de eerste main komt pas na de wintertest, dus het
 * laatste blad blijft regelen per kamer. Meteen na het begin één blad met de
 * grootste verbeteringen sinds 0.178.2, de rest als één punt; de vier losse
 * bladen over Je huis, Thuis, Klimaat en de vaste plek zijn weg. Met de hand en
 * het vangnet staan op het laatste blad, dus niet nog eens bij de tegels. Voor
 * het laatste blad een eigen blad: Ga verder of Loop het inrichten door.
 */
(() => {
  const tel = document.body.dataset.scherm === 'tel';
  const beeld = (naam) => `screens/vernieuwd/${tel ? 'tel' : 'wand'}-${naam}.png`;

  const KAMERS = [
    { naam: 'Woonkamer', zin: 'airco en warmtepomp', aan: true },
    { naam: 'Badkamer', zin: 'thermostaat', aan: false },
    { naam: 'Zolder', zin: 'airco, nog een paar dagen leren', aan: false, leert: true },
  ];
  // De grootste verbeteringen sinds 0.178.2 (uit nieuw.json, 0.179.0 t/m 0.298.0), de rest als één punt.
  const BETER = [
    ['huis', 'Je eigen huis', 'Stap voor stap getekend: van de kaart, over je plattegrond of zelf. Thuis tekent het zo.'],
    ['klok', 'Vandaag en morgen', 'Elke kamer als lint. Kijk terug, of zie hoe warm het wordt en wanneer de verwarming aangaat.'],
    ['klimaat', 'Klimaat per kamer', 'Hoe warm je het wilt en wat ervoor zorgt in één blad. Je tuinhuis warm op de tijd die jij kiest.'],
    ['energie', 'Al je energie', 'Je aansluiting per fase, het sluipverbruik per nacht, de auto, en wie de zon krijgt.'],
    ['apparaten', 'Meer apparaten', 'Camera’s en deurbellen, rolluiken en sensoren. Witgoed van meer merken start op zon.'],
    ['stem', 'Praat met je huis', 'Vraag wat er gebeurde en waarom, plan iets met een zin, of vraag hoe iets werkt.'],
    ['tel', 'Een app op je telefoon', 'Met een eigen icoon, een menu en meldingen in de bel. Ook als je niet thuis bent.'],
    ['boek', 'Een echte handleiding', 'Alles wat SunArc doet en hoe je het instelt. Je kunt erin zoeken.'],
  ];
  const REST = ['plus', 'En nog veel meer', 'Zoals een strook die zegt wat SunArc doet en waarom, een zoekveld bij Instellingen en bewoners toevoegen in vier stappen. Alles bij elkaar 507 keer nieuw of beter, en 332 fouten opgelost.'];
  // De stappen van Inrichten die nieuw zijn of nog open staan.
  const STAPPEN = [
    ['Je huis', 'nieuw: stap voor stap tekenen'],
    ['Wie woont hier?', 'nieuw: bewoner, scherm of gast'],
    ['Koppelen met Home Assistant', 'nieuw: praten, de app en het vangnet'],
  ];
  let keuze = 'rondleiding';

  const BLADEN = [
    {
      id: 'start',
      soort: 'held',
      kicker: 'Sinds je laatste update',
      kop: 'SunArc is <em>vernieuwd.</em>',
      zin: 'Gebouwd op wat jullie meldden. Dit is wat er anders is, en wat SunArc nu voor je kan doen.',
      cijfers: [['287', 'versies'], ['507', 'nieuw of beter'], ['332', 'opgelost']],
      beeld: 'thuis',
    },
    {
      id: 'beter',
      soort: 'beter',
      kicker: 'Sinds 0.178.2',
      kop: 'Dit werd <em>veel beter.</em>',
    },
    {
      id: 'verder',
      soort: 'verder',
      kicker: 'Je instellingen bleven',
      kop: 'Alles staat er <em>nog.</em>',
      zin: 'Je instellingen, wat je huis leerde en het logboek zijn er nog. Bij Inrichten kwamen er een paar stappen bij.',
    },
    {
      id: 'regelen',
      soort: 'regelen',
      kicker: 'Als jij dat wilt',
      kop: 'SunArc mag nu <em>regelen.</em>',
      zin: 'SunArc kijkt mee tot jij het aanzet. Kies per kamer of het je verwarming en airco’s zelf zet, binnen jouw comfort.',
      veilig: [
        ['hand', 'Met de hand gaat altijd voor', 'Zet je zelf iets, dan wacht SunArc tot je eindtijd.'],
        ['terug', 'Eén tik terug', 'Per kamer weer naar Kijkt mee, wanneer je wilt.'],
        ['vangnet', 'Het vangnet kijkt mee', 'Valt SunArc stil, dan zet Home Assistant je verwarming op een veilige stand.'],
      ],
    },
  ];

  const ICOON = {
    hand: '<path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12m0-6.5v-1a1.5 1.5 0 0 1 3 0V12m0-6a1.5 1.5 0 0 1 3 0v6m0-3.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1.5a6 6 0 0 1-4.6-2.2L5 15.5a1.5 1.5 0 0 1 2.3-1.9L8 14.5"/>',
    terug: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    vangnet: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"/><path d="m9 12 2 2 4-4"/>',
    oog: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    klok: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pijl: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    huis: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    thuis: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 15h10M7 11h6"/>',
    klimaat: '<path d="M10 14V5a2 2 0 1 1 4 0v9a4 4 0 1 1-4 0z"/><path d="M12 9v6"/>',
    energie: '<path d="M13 3 5 14h6l-1 7 8-11h-6l1-7z"/>',
    snel: '<path d="M4 15a8 8 0 1 1 16 0"/><path d="m12 15 4-5"/><circle cx="12" cy="15" r="1.4"/>',
    apparaten: '<rect x="3" y="7" width="8" height="13" rx="2"/><circle cx="7" cy="15" r="2"/><path d="M15 4h3l1 4h-5z"/><path d="M16.5 8v5"/><path d="M14 20h5"/>',
    tel: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    boek: '<path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500z"/><path d="M12 6.500v13"/>',
    plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    zoek: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    stem: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/>',
    lijst: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/>',
  };
  const svg = (pad) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${pad}</svg>`;

  const wortel = document.querySelector('[data-vernieuwd]');
  let nu = 0;

  function kamers() {
    const aan = KAMERS.filter((k) => k.aan).length;
    return `<div class="vn-kamers" role="group" aria-label="Kamers">
      ${KAMERS.map((k, i) => `<button type="button" class="vn-kamer${k.aan ? ' aan' : ''}"${k.leert ? ' disabled style="opacity:.72"' : ''} data-kamer="${i}" aria-pressed="${k.aan}">
        <span class="vn-kamer-naam"><b>${k.naam}</b><small>${k.zin}</small></span>
        <span class="vn-stand">${k.leert ? 'Leert nog' : k.aan ? 'Regelt' : 'Kijkt mee'}</span>
        <span class="vn-schuif" aria-hidden="true"><i></i></span>
      </button>`).join('')}
      <p class="vn-telt">${aan === 0 ? 'Nog geen kamer: SunArc blijft meekijken.' : `${aan} van ${KAMERS.length} kamers regelt SunArc. Een kamer die nog leert, kun je later aanzetten.`}</p>
    </div>`;
  }

  /* Het blad Dit werd veel beter: acht tegels, en de rest als één brede regel. */
  function beter() {
    const tegel = ([ic, k, z], rest = false) => `<li class="vn-tegel${rest ? ' vn-rest' : ''}"><span class="vn-ic">${svg(ICOON[ic])}</span><b>${k}</b><small>${z}</small></li>`;
    return `<ul class="vn-tegels">${BETER.map((b) => tegel(b)).join('')}${tegel(REST, true)}</ul>`;
  }

  /*
   * Het blad Ga verder: drie keuzes (de rondleiding opnieuw, Ricardo 11-12: op de
   * main krijgt iedereen hem weer), en wat er bij Inrichten bij kwam.
   */
  const KEUZES = [
    ['rondleiding', 'oog', 'Doe de rondleiding', 'Langs alle pagina’s en wat nieuw is, in een paar minuten.'],
    ['verder', 'pijl', 'Ga verder', 'Alles blijft zoals je het had. De rondleiding kan later, bij het vraagteken.'],
    ['inrichten', 'lijst', 'Loop het inrichten door', 'Alleen langs wat nieuw is of nog open staat. Wat je al koos, blijft.'],
  ];
  function verder() {
    return `<div class="vn-keuzes" role="radiogroup" aria-label="Hoe verder">
      ${KEUZES.map(([id, ic, k, z]) => `<button type="button" class="vn-keuze${keuze === id ? ' aan' : ''}" role="radio" aria-checked="${keuze === id}" data-keuze="${id}">
        <span class="vn-ic">${svg(ICOON[ic])}</span>
        <span><b>${k}</b><small>${z}</small></span>
      </button>`).join('')}
    </div>
    <ul class="vn-stappen">${STAPPEN.map(([n, z]) => `<li><b>${n}</b><small>${z}</small></li>`).join('')}</ul>
    <p class="vn-klein">Helemaal opnieuw beginnen kan bij Instellingen › App en bewoners › Je gegevens, eerst met een back-up.</p>`;
  }

  function blad(b, i) {
    const stippen = `<div class="vn-stippen" aria-hidden="true">${BLADEN.map((_, n) => `<i class="${n === i ? 'nu' : ''}"></i>`).join('')}</div>`;
    const laatste = i === BLADEN.length - 1;
    const knoppen = laatste
      ? `<div class="vn-knoppen"><button type="button" class="vn-licht" data-later>Later kiezen</button><button type="button" class="vn-hoofd" data-klaar>Laat SunArc regelen</button></div>`
      : `<div class="vn-knoppen">${i === 0 ? '<button type="button" class="vn-licht" data-sluit>Sla over</button>' : '<button type="button" class="vn-licht" data-vorige>Vorige</button>'}<button type="button" class="vn-hoofd" data-volgende>${i === 0 ? 'Laat zien' : 'Volgende'}</button></div>`;
    const tekst = `<div class="vn-tekst">
      <span class="vn-kicker">${b.kicker}</span>
      <h1 class="vn-kop">${b.kop}</h1>
      ${b.zin ? `<p class="vn-zin">${b.zin}</p>` : ''}
      ${b.cijfers ? `<div class="vn-cijfers">${b.cijfers.map(([n, w]) => `<span><b>${n}</b>${w}</span>`).join('')}</div>` : ''}
      ${b.punten ? `<ul class="vn-punten">${b.punten.map((p) => `<li>${p}</li>`).join('')}</ul>` : ''}
      ${b.soort === 'verder' ? verder() : ''}
      ${b.soort === 'beter' ? beter() : ''}
      ${b.veilig ? `<ul class="vn-veilig">${b.veilig.map(([ic, k, z]) => `<li><span class="vn-ic">${svg(ICOON[ic])}</span><span><b>${k}</b><small>${z}</small></span></li>`).join('')}</ul>` : ''}
      <div class="vn-onder">${stippen}${knoppen}</div>
    </div>`;
    const plaatje = b.soort === 'verder' || b.soort === 'beter'
      ? ''
      : b.soort === 'regelen'
      ? `<div class="vn-beeld vn-beeld-regelen"><div class="vn-zon" aria-hidden="true"></div>${kamers()}</div>`
      : `<div class="vn-beeld"><div class="vn-lijst tint-${b.kleur ?? 'zon'}"><img src="${beeld(b.beeld)}" alt=""></div></div>`;
    return `<article class="vn-blad vn-${b.soort ?? 'gewoon'}" data-blad="${b.id}" aria-roledescription="bladzijde" aria-label="${i + 1} van ${BLADEN.length}">${plaatje}${tekst}</article>`;
  }

  function teken(richting = 0) {
    wortel.innerHTML = blad(BLADEN[nu], nu);
    const a = wortel.querySelector('.vn-blad');
    if (richting) a.classList.add(richting > 0 ? 'van-rechts' : 'van-links');
    a.querySelector('.vn-hoofd')?.focus({ preventScroll: true });
  }

  const ga = (n) => {
    const naar = Math.max(0, Math.min(BLADEN.length - 1, n));
    if (naar === nu) return;
    const r = naar - nu;
    nu = naar;
    teken(r);
  };

  wortel.addEventListener('click', (e) => {
    const k = e.target.closest('button');
    if (!k) return;
    if (k.hasAttribute('data-volgende')) ga(nu + 1);
    else if (k.hasAttribute('data-vorige')) ga(nu - 1);
    else if (k.hasAttribute('data-sluit') || k.hasAttribute('data-later')) document.body.classList.add('dicht');
    else if (k.hasAttribute('data-klaar')) document.body.classList.add('dicht', 'regelt', ...(keuze === 'verder' ? [] : [keuze]));
    else if (k.hasAttribute('data-kamer')) {
      const kamer = KAMERS[Number(k.dataset.kamer)];
      kamer.aan = !kamer.aan;
      wortel.querySelector('.vn-kamers').outerHTML = kamers();
      wortel.querySelector(`[data-kamer="${k.dataset.kamer}"]`)?.focus();
    }
    else if (k.hasAttribute('data-keuze')) {
      keuze = k.dataset.keuze;
      teken();
      wortel.querySelector(`[data-keuze="${k.dataset.keuze}"]`)?.focus();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') ga(nu + 1);
    if (e.key === 'ArrowLeft') ga(nu - 1);
    if (e.key === 'Escape') document.body.classList.add('dicht');
  });
  // Vegen met een vinger.
  let x0 = null;
  wortel.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') x0 = e.clientX; });
  wortel.addEventListener('pointerup', (e) => {
    if (x0 == null) return;
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 50) ga(nu + (dx < 0 ? 1 : -1));
  });
  document.querySelector('[data-opnieuw]')?.addEventListener('click', () => { document.body.classList.remove('dicht', 'regelt', 'inrichten', 'rondleiding'); keuze = 'rondleiding'; nu = 0; teken(); });

  const start = BLADEN.findIndex((b) => `#${b.id}` === location.hash);
  nu = start < 0 ? 0 : start;
  teken();
})();
