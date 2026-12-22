/*
 * De plekken in SunArc waar je een tijd kiest, elk met dezelfde schuif (schets,
 * 22 december 2026). Voorbeeldgetallen: het is in de schets altijd kwart voor acht.
 */
(() => {
  const { maak, klein, lucht, naarPct } = globalThis.tijdschuif;
  const NU = 19 * 60 + 45;
  const twee = (n) => String(n).padStart(2, '0');
  const klok = (m) => { const x = ((m % 1440) + 1440) % 1440; return `${twee(Math.floor(x / 60))}:${twee(x % 60)}`; };
  const totKlok = (m) => (m >= 1440 ? `morgen ${klok(m)}` : klok(m));
  const duur = (m) => { const u = Math.floor(m / 60); const r = m % 60; return !u ? `${r} min` : r ? `${u} uur ${r} min` : `${u} uur`; };
  const bel = (s) => (s < 60 ? `${s} sec` : s % 60 ? `${Math.floor(s / 60)} min ${s % 60}` : `${s / 60} min`);
  const ZON = 'linear-gradient(90deg, #f7b548, #ffd27a)';
  const DIM = 'rgb(8 13 26 / 0.66)';
  const IK = {
    klimaat: '<path d="M12 3v10.5a4 4 0 1 0 4 0V7a4 4 0 0 0-4-4Z" transform="translate(-2 0)"/>',
    auto: '<path d="M4 16v-4l2-5h12l2 5v4M4 16h16M4 16v2M20 16v2M7.5 13h.01M16.5 13h.01"/>',
    stekker: '<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0ZM12 17v4"/>',
    bel: '<path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 1.5h-15ZM10 21h4"/>',
    scherm: '<rect x="4" y="5" width="16" height="11" rx="2"/><path d="M9 20h6"/>',
    dag: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
    lamp: '<path d="M8.5 15a6 6 0 1 1 7 0v2.5h-7ZM10 21h4"/>',
    later: '<path d="M4 12a8 8 0 1 0 2.5-5.8M6 3v4h4M12 8v4l3 2"/>',
  };

  /** Hoe lang, vanaf nu: kort heeft meer ruimte, met de kloktijd eronder. */
  const duurBalk = (min, mijlpalen, plekken) => ({
    schaal: plekken,
    stap: (v) => (v < 60 ? (min === 15 ? 15 : 5) : v < 240 ? 15 : 30),
    merken: mijlpalen.map((v) => ({ v, boven: v < 60 ? `${v} min` : `${v / 60} uur`, onder: klok(NU + v) })),
    vlakken: ([v]) => [{ van: plekken[0][0] - 1, tot: v, kleur: ZON }],
    zegt: (_, v) => `${duur(v)}, tot ${totKlok(NU + v)}`,
    namen: ['Hoe lang'],
  });
  /** Een balk van een hele dag, met de lucht van die dag erin; begint om `van`. */
  const dagBalk = (van, om, extra) => ({
    schaal: [[van, 0], [van + 1440, 100]],
    achter: lucht(van, van + 1440),
    merken: om.map((v) => ({ v, onder: klok(v) })),
    zegt: (_, v) => klok(v),
    in: [[760, 'zon'], [1440, 'maan'], [2200, 'zon']].filter(([v]) => v > van + 30 && v < van + 1410).map(([v, k]) => `<span class="ts-in ${k}" style="left:${naarPct([[van, 0], [van + 1440, 100]], v)}%"></span>`).join(''),
    ...extra,
  });
  /** Van en tot: het gekozen stuk krijgt een kleur (geel is aan, violet is nacht), de rest blijft de lucht. */
  const AAN = 'linear-gradient(90deg, rgb(247 181 72 / 0.86), rgb(255 210 122 / 0.86))';
  const NACHT = 'linear-gradient(90deg, rgb(143 134 255 / 0.72), rgb(168 160 255 / 0.72))';
  const stuk = (kleur) => ([a, b]) => [{ van: a, tot: b, kleur }];

  const st = { soort: 'nu', aan: 'aan', zon: 'onder' };
  const PLEKKEN = [
    {
      id: 'klimaat', ik: 'klimaat', naam: 'Airco woonkamer', nu: 'Met de hand op 21°, nu 19,6°',
      of: [['doel', 'Tot het 21° is'], ['dagdeel', 'Tot de nacht, 22:00']], ofBij: { dagdeel: 135 },
      delen: [{ vraag: 'Hoe lang', g: [105], c: { ...duurBalk(15, [30, 60, 120, 240, 480], [[15, 0], [60, 25], [240, 64], [720, 100]]), in: '<span class="ts-in streep" data-v="135"></span>' }, groot: ([v]) => [duur(v), `tot ${totKlok(NU + v)}`] }],
      zin: ([v], of) => (of === 'doel' ? 'Is het 21°, dan gaat de regeling verder. Uiterlijk om 22:00.' : `Om ${klok(NU + v)} gaat de regeling verder.`),
      zet: ([v], of) => (of === 'doel' ? 'Zet op 21° tot het doel' : `Zet op 21° tot ${klok(NU + v)}`),
      kaart: ([v], of) => (of === 'doel' ? 'tot het 21° is' : `tot ${klok(NU + v)}`),
    },
    {
      id: 'auto', ik: 'auto', naam: 'Auto laden', nu: 'Met 10 A, de batterij is 46%',
      of: [['pct', 'Tot 80%'], ['kabel', 'Tot de kabel eruit is']],
      delen: [{ vraag: 'Hoe lang', g: [180], c: duurBalk(15, [30, 60, 120, 240, 480], [[15, 0], [60, 25], [240, 64], [720, 100]]), groot: ([v]) => [duur(v), `tot ${totKlok(NU + v)}`] }],
      zin: ([v], of) => (of === 'pct' ? 'Bij 80% stopt het laden.' : of === 'kabel' ? 'Het laden gaat door tot je de kabel eruit haalt.' : `Om ${klok(NU + v)} gaat de regeling verder.`),
      zet: () => 'Laad met 10 A',
      kaart: ([v], of) => (of === 'pct' ? 'tot 80%' : of === 'kabel' ? 'tot de kabel eruit is' : `tot ${klok(NU + v)}`),
    },
    {
      id: 'stekker', ik: 'stekker', naam: 'Kerstboom', nu: 'Slimme stekker, staat uit',
      seg: { sleutel: 'soort', keuzes: [['nu', 'Nu aan'], ['vast', 'Elke dag aan']] },
      delen: [
        { bij: 'nu', vraag: 'Hoe lang', g: [120], c: duurBalk(5, [30, 60, 120, 240, 480], [[5, 0], [60, 32], [240, 68], [720, 100]]), groot: ([v]) => [duur(v), `tot ${totKlok(NU + v)}`] },
        { bij: 'vast', vraag: 'Van en tot', g: [16 * 60 + 30, 22 * 60 + 30], tijden: ['Aan', 'Uit'], c: dagBalk(300, [300, 540, 720, 960, 1200, 1440, 1740], { stap: () => 5, afstand: 5, vlakken: stuk(AAN), namen: ['Aan', 'Uit'] }) },
      ],
      zin: (g) => (st.soort === 'nu' ? `Om ${klok(NU + g[0])} gaat hij weer uit.` : `Elke dag ${duur(g[1] - g[0])} aan. Dit komt bij Vast en gepland.`),
      zet: (g) => (st.soort === 'nu' ? `Zet aan tot ${klok(NU + g[0])}` : `Elke dag van ${klok(g[0])} tot ${klok(g[1])}`),
      kaart: (g) => (st.soort === 'nu' ? `aan tot ${klok(NU + g[0])}` : `${klok(g[0])} tot ${klok(g[1])}`),
    },
    {
      id: 'zon', ik: 'lamp', naam: 'Lampen in de tuin', nu: 'Vast en gepland, elke dag',
      seg: { sleutel: 'zon', keuzes: [['op', 'Rond zonsopkomst'], ['onder', 'Rond zonsondergang']] },
      delen: ['op', 'onder'].map((k) => {
        const m = k === 'op' ? 526 : 989;
        return {
          bij: k, vraag: 'Hoe laat gaan ze aan', g: [k === 'op' ? 0 : -30],
          c: { schaal: [[-180, 0], [180, 100]], stap: () => 5, achter: lucht(m - 180, m + 180), merken: [-180, -120, -60, 0, 60, 120, 180].map((v) => ({ v, onder: v === 0 ? `zon ${k}` : Math.abs(v) === 60 ? '' : `${v < 0 ? '−' : '+'}${Math.abs(v) / 60} uur` })), in: '<span class="ts-in streep" style="left:50%"></span>', vlakken: ([v]) => [{ van: -181, tot: v, kleur: DIM }], namen: ['Voor of na de zon'], zegt: (_, v) => klok(m + v) },
          groot: ([v]) => [v === 0 ? `Als de zon ${k === 'op' ? 'opkomt' : 'ondergaat'}` : `${duur(Math.abs(v))} ${v < 0 ? 'ervoor' : 'erna'}`, `vandaag om ${klok(m + v)}`],
        };
      }),
      zin: () => 'De tijd schuift het hele jaar mee met de zon.',
      zet: () => 'Bewaar',
      kaart: ([v]) => `om ${klok((st.zon === 'op' ? 526 : 989) + v)}`,
    },
    {
      id: 'nacht', ik: 'scherm', naam: 'Scherm uit', nu: 'Op deze tablet',
      delen: [
        { vraag: "'s Nachts", g: [1380, 1860], tijden: ['Uit om', 'Weer aan om'], c: dagBalk(720, [720, 1080, 1440, 1800, 2160], { stap: () => 15, afstand: 15, vlakken: stuk(NACHT), namen: ['Uit om', 'Weer aan om'] }) },
        { vraag: 'Overdag uit als er niemand beweegt', g: [10], kort: true, c: { schaal: [[1, 0], [10, 45], [30, 78], [60, 100]], stap: (v) => (v < 10 ? 1 : v < 30 ? 5 : 10), merken: [1, 5, 10, 30, 60].map((v) => ({ v, boven: `${v} min` })), vlakken: ([v]) => [{ van: 0, tot: v, kleur: ZON }], namen: ['Na hoeveel minuten'], zegt: (_, v) => `na ${v} minuten` }, groot: ([v]) => [`Na ${v} min`, ''] },
      ],
      zin: null, zet: null,
      kaart: ([a, b]) => `${klok(a)} tot ${klok(b)}`,
    },
    {
      id: 'dagdelen', ik: 'dag', naam: 'Dagdelen', nu: 'Klimaat, voor het hele huis',
      delen: [{ vraag: 'Wanneer begint', g: [360, 480, 1320], tijden: ['Voorverwarmen', 'Dag', 'Nacht'], c: dagBalk(0, [0, 360, 720, 1080, 1440], { stap: () => 60, afstand: 60, vlakken: ([a, b, d]) => [{ van: 0, tot: a, kleur: 'rgb(143 134 255 / 0.5)' }, { van: a, tot: b, kleur: 'rgb(255 122 77 / 0.85)' }, { van: b, tot: d, kleur: 'rgb(247 181 72 / 0.72)' }, { van: d, tot: 1440, kleur: 'rgb(143 134 255 / 0.5)' }], achter: 'rgb(var(--wit) / 0.07)', in: '', namen: ['Voorverwarmen', 'Dag', 'Nacht'] }) }],
      zin: ([a, b, d]) => `Voorverwarmen duurt ${duur(b - a)}, de dag ${duur(d - b)} en de nacht ${duur(1440 - d + a)}.`,
      zet: null,
      kaart: ([, b, d]) => `dag van ${klok(b)} tot ${klok(d)}`,
    },
    {
      id: 'bel', ik: 'bel', naam: 'Deurbel', nu: 'Beeld op het scherm als er iemand belt',
      delen: [{ vraag: 'Hoe lang het beeld blijft', g: [120], c: { schaal: [[30, 0], [60, 20], [120, 44], [300, 75], [600, 100]], stap: (v) => (v < 120 ? 15 : v < 300 ? 30 : 60), merken: [30, 60, 120, 300, 600].map((v) => ({ v, boven: bel(v) })), vlakken: ([v]) => [{ van: 29, tot: v, kleur: ZON }], namen: ['Hoe lang het beeld blijft'], zegt: (_, v) => bel(v) }, groot: ([v]) => [bel(v), ''] }],
      zin: () => 'Tik je het beeld weg, dan is het meteen weg.',
      zet: null,
      kaart: ([v]) => bel(v),
    },
    {
      id: 'later', ik: 'later', naam: 'Container buiten zetten', nu: 'Herinnering, Te doen',
      of: [['m10', 'Over 10 min'], ['u1', 'Over 1 uur'], ['anders', 'Anders']], ofBij: { m10: 10, u1: 60 }, ofEerst: true,
      delen: [{ alleenBij: 'anders', vraag: 'Herinner me over', g: [60], c: duurBalk(5, [30, 60, 120, 240, 480], [[5, 0], [60, 32], [240, 68], [720, 100]]), groot: ([v]) => [duur(v), `om ${totKlok(NU + v)}`] }],
      zin: null, zet: ([v]) => `Herinner me om ${klok(NU + v)}`,
      kaart: ([v]) => `om ${klok(NU + v)}`,
    },
  ];
  PLEKKEN.find((p) => p.id === 'later').of_ = 'u1';

  const actief = (p) => p.delen.filter((d) => !d.bij || d.bij === st[p.seg?.sleutel]);
  const zichtbaar = (p) => actief(p).filter((d) => !d.alleenBij || d.alleenBij === p.of_);
  const eerste = (p) => actief(p)[0];
  const icoon = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IK[p.ik]}</svg>`;
  /** De regel en de kleine balk op een kaart: loopt mee terwijl je schuift. */
  const kaart = (p) => `<span class="ik">${icoon(p)}</span><span class="l"><b>${p.naam}</b><small>${p.kaart(eerste(p).g, p.of_)}</small></span>${klein(eerste(p).c, eerste(p).g)}`;

  /** Het blad van een plek. `bij` hoort elke verandering, `sluit` het kruis en de knop onderaan. */
  function blad(el, p, { bij, sluit } = {}) {
    const zin = () => p.zin?.(eerste(p).g, p.of_);
    const ofRij = () => (p.of ? `<div class="tk-of" role="group" aria-label="Of">${p.of.map(([k, x]) => `<button type="button" data-of="${k}" aria-pressed="${p.of_ === k}">${x}</button>`).join('')}</div>` : '');
    const delen = zichtbaar(p);
    el.className = 'tk-blad';
    el.innerHTML = `<div class="tk-boven"><div><h2>${p.naam}</h2><p>${p.nu}</p></div><button type="button" class="tk-sluit" aria-label="Sluiten">×</button></div>
      ${p.seg ? `<div class="tk-seg">${p.seg.keuzes.map(([k, x]) => `<button type="button" data-seg="${k}" aria-pressed="${st[p.seg.sleutel] === k}">${x}</button>`).join('')}</div>` : ''}
      ${p.ofEerst ? ofRij() : ''}
      ${delen.map((d, i) => `<div class="tk-deel" data-deel="${i}"><span class="tk-vraag">${d.vraag}</span>
        <div class="tk-groot"><button type="button" data-stap="-1" aria-label="Eerder of korter">−</button>${d.tijden ? `<div class="tk-tijden">${d.tijden.map((x, n) => `<button type="button" data-tijd="${n}"><span>${x}</span><b></b></button>`).join('')}</div>` : '<div class="getal" aria-live="polite"><b></b><span></span></div>'}<button type="button" data-stap="1" aria-label="Later of langer">+</button></div>
        <div data-schuif></div></div>`).join('')}
      ${p.ofEerst ? '' : ofRij()}
      ${p.zin ? '<div class="tk-hoe"></div>' : ''}
      ${p.zet ? '<button type="button" class="tk-zet"></button>' : ''}`;
    const schuiven = [];
    function woorden() {
      delen.forEach((d, i) => {
        const vak = el.querySelector(`[data-deel="${i}"]`);
        if (d.tijden) vak.querySelectorAll('[data-tijd]').forEach((b, n) => { b.querySelector('b').textContent = klok(d.g[n]); b.setAttribute('aria-pressed', String(schuiven[i]?.gekozen() === n)); });
        else {
          const [a, b] = p.of_ === 'doel' ? ['Tot het 21° is', 'uiterlijk om 22:00'] : p.of_ === 'pct' ? ['Tot 80%', 'ongeveer 23:30'] : p.of_ === 'kabel' ? ['Tot de kabel eruit is', ''] : d.groot(d.g);
          const g = vak.querySelector('.getal');
          g.querySelector('b').textContent = a;
          g.querySelector('b').style.fontSize = a.length > 16 ? '27px' : a.length > 12 ? '33px' : '';
          g.querySelector('span').textContent = b;
          g.querySelector('span').hidden = !b;
        }
        vak.querySelector('[data-schuif]').classList.toggle('dof', ['doel', 'pct', 'kabel'].includes(p.of_));
      });
      if (p.zin) el.querySelector('.tk-hoe').textContent = zin();
      if (p.zet) el.querySelector('.tk-zet').textContent = p.zet(eerste(p).g, p.of_);
      el.querySelectorAll('[data-of]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.of === p.of_)));
      bij?.(p);
    }
    delen.forEach((d, i) => {
      const vak = el.querySelector(`[data-deel="${i}"] [data-schuif]`);
      schuiven[i] = maak(vak, { ...d.c, grepen: d.g, op: (g) => { d.g = g; if (p.of && !p.ofEerst) p.of_ = null; woorden(); } });
      vak.querySelectorAll('.ts-in[data-v]').forEach((x) => (x.style.left = `${naarPct(d.c.schaal, Number(x.dataset.v))}%`));
    });
    woorden();
    let tik = null;
    const stop = () => { clearInterval(tik); clearTimeout(tik); tik = null; };
    el.onpointerdown = (e) => {
      const b = e.target.closest('[data-stap]');
      if (!b) return;
      const s = schuiven[Number(b.closest('[data-deel]').dataset.deel)];
      // Ingedrukt houden loopt door.
      stop();
      tik = setTimeout(() => { tik = setInterval(() => s.stapje(s.gekozen(), Number(b.dataset.stap)), 110); }, 450);
    };
    el.onpointerup = el.onpointercancel = el.onpointerleave = stop;
    el.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const deel = b.closest('[data-deel]');
      const s = deel ? schuiven[Number(deel.dataset.deel)] : null;
      if (b.dataset.stap) s.stapje(s.gekozen(), Number(b.dataset.stap));
      else if (b.dataset.tijd) { s.kies(Number(b.dataset.tijd)); woorden(); }
      else if (b.dataset.seg) { st[p.seg.sleutel] = b.dataset.seg; blad(el, p, { bij, sluit }); }
      else if (b.dataset.of) {
        const v = p.ofBij?.[b.dataset.of];
        if (v != null) eerste(p).g = [v];
        p.of_ = b.dataset.of === p.of_ && !p.ofEerst ? null : b.dataset.of;
        blad(el, p, { bij, sluit });
      } else if (b.matches('.tk-sluit, .tk-zet')) sluit?.(p);
    };
  }

  globalThis.tijdplekken = { PLEKKEN, kaart, blad };
})();
