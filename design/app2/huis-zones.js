/*
 * Zones in één ruimte (schets, 4 december 2026). Een woonkamer in het huis en
 * een eetkamer en keuken in de uitbouw, zonder muren ertussen: drie zones van
 * één ruimte. Keuze van Ricardo: losse vakken tekenen, de grens tikken en Open
 * kiezen. Dan is daar geen muur maar een stippellijn, en elk vak is een zone
 * van dezelfde kamer. Dat werkt ook als de ruimte een L is, over de grens van
 * het huis en de uitbouw heen.
 *
 * Het huis is verzonnen: 6,0 × 6,8 m met een garage van 3,1 m ernaast en een
 * uitbouw van 9,1 × 2,9 m achter allebei. Alle getallen worden uit deze
 * gegevens geteld.
 *
 * Gedeeld door Wand-Huis-Zones.html en Tel-Huis-Zones.html. Standen:
 *   #grens   de grens tussen woonkamer en eetkamer getikt, nog een muur
 *   #open    dezelfde grens op Open: een stippellijn, de eetkamer een zone
 *   #ruimte  beide grenzen open, de ruimte gekozen: drie zones
 *   #zone    één zone gekozen (de keuken)
 *   #thuis   Bekijken: zo staat het op Thuis, zonder muren tussen de zones
 *
 * Maten in meters: x van links naar rechts (gezien vanaf de straat), y van de
 * voorgevel naar achter.
 */
(function (global) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const TEL = document.body.classList.contains('is-tel');
  const ik = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${global.iconen.binnen(n)}</svg>`;
  const nl = (n) => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',');
  const el = (tag, attrs, inner) => `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ')}>${inner || ''}</${tag}>`;

  /* ------------------------------------------------------------ het huis */

  const B = 6.0; // breedte van het huis
  const D = 6.8; // diepte van het huis
  const G = 3.1; // breedte van de garage
  const U = 2.9; // diepte van de uitbouw
  const W = B + G;
  const T = D + U;
  const VAKKEN = [
    { id: 'hal', naam: 'Hal', x: 0, y: 0, w: 1.8, d: 2.8, ik: 'hal' },
    { id: 'toilet', naam: 'Toilet', x: 0, y: 2.8, w: 1.8, d: 1.1, ik: 'toilet' },
    { id: 'trap', naam: 'Trap', x: 0, y: 3.9, w: 1.8, d: D - 3.9, ik: 'trap', trap: true },
    { id: 'woon', naam: 'Woonkamer', x: 1.8, y: 0, w: B - 1.8, d: D, ik: 'woonkamer', zone: true, t: '20,5°', meter: 'Nest', apparaten: ['Thermostaat', 'Lamp bank'] },
    { id: 'eet', naam: 'Eetkamer', x: 0, y: D, w: B, d: U, ik: 'eetkamer', zone: true, t: '20,0°', meter: 'airco', apparaten: ['Airco eetkamer', 'Lamp tafel'] },
    { id: 'keuken', naam: 'Keuken', x: B, y: D, w: G, d: U, ik: 'keuken', zone: true, t: '19,5°', meter: 'radiatorknop', apparaten: ['Radiatorknop', 'Vaatwasser'] },
    { id: 'garage', naam: 'Garage', x: B, y: 0, w: G, d: D, ik: 'garage' },
  ];
  const vak = (id) => VAKKEN.find((v) => v.id === id);
  const opp = (v) => v.w * v.d;
  // De binnenmuren tussen vakken. Twee daarvan kunnen open.
  const GRENZEN = [
    { id: 'a', a: [1.8, 0], b: [1.8, D], tussen: ['woon', 'hal'] },
    { id: 'b', a: [0, 2.8], b: [1.8, 2.8], tussen: ['hal', 'toilet'] },
    { id: 'c', a: [0, 3.9], b: [1.8, 3.9], tussen: ['toilet', 'trap'] },
    { id: 'd', a: [0, D], b: [1.8, D], tussen: ['trap', 'eet'] },
    { id: 'woon-eet', a: [1.8, D], b: [B, D], tussen: ['woon', 'eet'], kan: true },
    { id: 'e', a: [B, 0], b: [B, D], tussen: ['woon', 'garage'], gevel: true },
    { id: 'f', a: [B, D], b: [W, D], tussen: ['garage', 'keuken'], gevel: true },
    { id: 'eet-keuken', a: [B, D], b: [B, T], tussen: ['eet', 'keuken'], kan: true },
  ];
  const grens = (id) => GRENZEN.find((g) => g.id === id);
  const lengte = (g) => Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1]);
  // De buitenmuur, rondom.
  const OMTREK = [[0, 0], [W, 0], [W, T], [0, T]];
  const OPENINGEN = [
    { s: 'voordeur', a: [0.45, 0], b: [1.35, 0] },
    { s: 'raam', a: [2.5, 0], b: [5.3, 0] },
    { s: 'deur', a: [1.8, 1.0], b: [1.8, 1.85] },
    { s: 'deur', a: [0.5, 2.8], b: [1.3, 2.8] },
    { s: 'garagedeur', a: [B + 0.35, 0], b: [W - 0.35, 0] },
    { s: 'deur', a: [B + 1.1, D], b: [B + 1.95, D] },
    { s: 'pui', a: [0.8, T], b: [4.6, T] },
    { s: 'raam', a: [B + 0.6, T], b: [W - 0.6, T] },
  ];

  /* ------------------------------------------------------------ de standen */

  const STANDEN = [
    ['grens', 'De grens tikken'],
    ['open', 'Open: geen muur'],
    ['ruimte', 'Eén ruimte, drie zones'],
    ['zone', 'Eén zone'],
    ['thuis', 'Zo op Thuis'],
  ];
  let st = {};
  function zet(stand) {
    st = { stand, open: {}, grens: null, kies: null, bekijk: false };
    if (stand === 'grens') st.grens = 'woon-eet';
    if (stand === 'open') Object.assign(st, { grens: 'woon-eet', open: { 'woon-eet': true } });
    if (stand === 'ruimte') Object.assign(st, { open: { 'woon-eet': true, 'eet-keuken': true }, kies: 'ruimte' });
    if (stand === 'zone') Object.assign(st, { open: { 'woon-eet': true, 'eet-keuken': true }, kies: 'keuken' });
    if (stand === 'thuis') Object.assign(st, { open: { 'woon-eet': true, 'eet-keuken': true }, kies: 'ruimte', bekijk: true });
  }
  /** De vakken die met open grenzen aan elkaar vastzitten: één ruimte. */
  function ruimteVan(id) {
    const in_ = new Set([id]);
    let meer = true;
    while (meer) {
      meer = false;
      for (const g of GRENZEN) {
        if (!g.kan || !st.open[g.id]) continue;
        const [p, q] = g.tussen;
        if (in_.has(p) !== in_.has(q)) { in_.add(p); in_.add(q); meer = true; }
      }
    }
    return [...in_].map(vak);
  }
  const openGrenzen = () => GRENZEN.filter((g) => g.kan && st.open[g.id]);

  /* ------------------------------------------------------- de tekening */

  const hoeken = (r) => [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.d], [r.x, r.y + r.d]];
  /** Van meters naar beeldpunten, de straat onderaan. */
  function raam(Wb, Hb, pad) {
    const s = Math.min((Wb - pad.l - pad.r) / W, (Hb - pad.t - pad.b) / T);
    const ox = pad.l + (Wb - pad.l - pad.r - W * s) / 2;
    const oy = pad.t + (Hb - pad.t - pad.b - T * s) / 2;
    const P = ([x, y]) => [ox + x * s, oy + (T - y) * s];
    return { P, s, poly: (r) => hoeken(r).map(P).map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' '), mid: (r) => P([r.x + r.w / 2, r.y + r.d / 2]) };
  }
  const tekst = (x, y, t, o = {}) => el('text', { x: x.toFixed(1), y: y.toFixed(1), 'text-anchor': 'middle', 'font-family': 'Figtree', 'font-size': o.size || 13, 'font-weight': o.w || 700, fill: o.fill || '#eef3f7', 'pointer-events': 'none', 'paint-order': 'stroke', stroke: o.rand || 'none', 'stroke-width': o.rand ? 3 : 0 }, esc(t));
  const lijn = (a, b, o) => el('line', { x1: a[0].toFixed(1), y1: a[1].toFixed(1), x2: b[0].toFixed(1), y2: b[1].toFixed(1), ...o });

  function tekening() {
    const svg = $('tekening');
    const box = svg.getBoundingClientRect();
    if (!box.width || !box.height) return;
    svg.innerHTML = st.bekijk ? thuis(box.width, box.height) : plattegrond(box.width, box.height);
  }

  function plattegrond(Wb, Hb) {
    const R = raam(Wb, Hb, TEL ? { l: 14, r: 14, t: 16, b: 34 } : { l: 40, r: 40, t: 24, b: 50 });
    const d = [];
    d.push('<defs><pattern id="hz-trap" width="7" height="7" patternUnits="userSpaceOnUse"><line x1="0" y1="0" x2="7" y2="0" stroke="rgb(255 255 255 / 0.22)" stroke-width="1.4"/></pattern></defs>');
    const ruimte = ruimteVan('woon');
    const een = ruimte.length > 1;
    // De vakken. Een ruimte met zones heeft één kleur; de gekozen zone licht op.
    for (const v of VAKKEN) {
      const deRuimte = een && ruimte.includes(v);
      const gekozen = (st.kies === 'ruimte' && deRuimte) || st.kies === v.id;
      d.push(el('polygon', {
        points: R.poly(v),
        fill: v.trap ? 'url(#hz-trap)' : gekozen ? 'rgb(111 211 255 / 0.26)' : v.zone ? 'rgb(111 211 255 / 0.12)' : 'rgb(255 255 255 / 0.04)',
        stroke: 'none',
        'data-doe': v.zone ? (een && deRuimte ? 'kies:ruimte' : `kies:${v.id}`) : '',
        style: v.zone ? 'cursor:pointer' : '',
      }));
    }
    // De gekozen zone in een ruimte: een rand om dat ene vak.
    if (st.kies && st.kies !== 'ruimte') d.push(el('polygon', { points: R.poly(vak(st.kies)), fill: 'none', stroke: '#6fd3ff', 'stroke-width': 2.5, 'stroke-dasharray': '7 5', 'pointer-events': 'none' }));
    // De binnenmuren, en de open grenzen als stippellijn.
    for (const g of GRENZEN) {
      const a = R.P(g.a);
      const b = R.P(g.b);
      const open = g.kan && st.open[g.id];
      if (open) d.push(lijn(a, b, { stroke: '#6ee7b7', 'stroke-width': 2.5, 'stroke-dasharray': '7 6', 'stroke-linecap': 'round' }));
      else d.push(lijn(a, b, { stroke: g.gevel ? 'rgb(238 243 247 / 0.85)' : 'rgb(255 255 255 / 0.5)', 'stroke-width': g.gevel ? 2.5 : 1.6 }));
      if (st.grens === g.id) {
        d.push(lijn(a, b, { stroke: '#6fd3ff', 'stroke-width': open ? 3 : 6, 'stroke-linecap': 'round', 'stroke-dasharray': open ? '7 6' : 'none' }));
        const stip = (p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="8" fill="#0b1424" stroke="#6fd3ff" stroke-width="3"/>`;
        d.push(stip(a), stip(b));
      }
      if (g.kan) d.push(lijn(a, b, { stroke: 'transparent', 'stroke-width': 26, 'data-doe': `grens:${g.id}`, style: 'cursor:pointer' }));
    }
    // De buitenmuur.
    d.push(el('polygon', { points: OMTREK.map(R.P).map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' '), fill: 'none', stroke: '#eef3f7', 'stroke-width': 3, 'stroke-linejoin': 'round', 'pointer-events': 'none' }));
    for (const o of OPENINGEN) {
      const kleur = { voordeur: '#6ee7b7', deur: '#0b1424', raam: '#6fd3ff', pui: '#6fd3ff', garagedeur: '#9aaabb' }[o.s];
      d.push(lijn(R.P(o.a), R.P(o.b), { stroke: kleur, 'stroke-width': o.s === 'deur' ? 5 : 4.5 }));
    }
    // De namen. In een ruimte met zones: de naam van de zone, met ZONE erboven.
    for (const v of VAKKEN) {
      const m = R.mid(v);
      const klein = v.w * R.s < 70 || v.d * R.s < 40;
      if (v.trap) continue;
      const zone = een && ruimte.includes(v);
      if (zone) d.push(tekst(m[0], m[1] - 11, 'ZONE', { size: 9.5, w: 700, fill: '#6ee7b7' }).replace('<text ', '<text letter-spacing="1.5" '));
      d.push(tekst(m[0], m[1] + (zone ? 5 : 4), v.naam, { size: klein ? 11 : 13.5, w: klein ? 600 : 700 }));
      if (v.zone) d.push(tekst(m[0], m[1] + (zone ? 21 : 20), `${nl(opp(v))} m²`, { size: 11, w: 600, fill: '#b8c4cf' }));
    }
    // De straat.
    const s0 = R.P([W / 2, 0]);
    d.push(tekst(s0[0], s0[1] + (TEL ? 22 : 30), 'STRAAT', { size: 10.5, fill: 'rgb(255 255 255 / 0.35)' }).replace('<text ', '<text letter-spacing="3" '));
    return d.join('');
  }

  /* -------------------------------------- Bekijken: zo staat het op Thuis */

  function thuis(Wb, Hb) {
    const a = (24 * Math.PI) / 180;
    const kant = (52 * Math.PI) / 180;
    const H = 1.1; // de muren laag, zoals het poppenhuis
    const rot = ([x, y]) => [x * Math.cos(a) + y * Math.sin(a), -x * Math.sin(a) + y * Math.cos(a)];
    const ruw = ([x, y], z) => { const [u, v] = rot([x, y]); return [u, -v * Math.sin(kant) - z * Math.cos(kant)]; };
    const alle = OMTREK.flatMap((p) => [ruw(p, 0), ruw(p, H)]);
    const minX = Math.min(...alle.map((p) => p[0]));
    const maxX = Math.max(...alle.map((p) => p[0]));
    const minY = Math.min(...alle.map((p) => p[1]));
    const maxY = Math.max(...alle.map((p) => p[1]));
    const pad = TEL ? 18 : 46;
    const s = Math.min((Wb - 2 * pad) / (maxX - minX), (Hb - 2 * pad) / (maxY - minY));
    const ox = (Wb - (maxX - minX) * s) / 2;
    const oy = (Hb - (maxY - minY) * s) / 2;
    const P = (p, z = 0) => { const [x, y] = ruw(p, z); return [ox + (x - minX) * s, oy + (y - minY) * s]; };
    const pts = (l) => l.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
    const diepte = ([x, y]) => rot([x, y])[1];
    const d = [];
    const ruimte = ruimteVan('woon');
    // De vloeren.
    for (const v of VAKKEN) {
      const z = ruimte.includes(v);
      d.push(el('polygon', { points: pts(hoeken(v).map((p) => P(p))), fill: v.trap ? '#1a2840' : z ? 'rgb(110 231 183 / 0.16)' : '#172539', stroke: 'none' }));
    }
    // De open grenzen: een stippellijn over de vloer.
    for (const g of openGrenzen()) d.push(lijn(P(g.a), P(g.b), { stroke: '#6ee7b7', 'stroke-opacity': 0.75, 'stroke-width': 1.8, 'stroke-dasharray': '6 5' }));
    // De muren: buiten rondom, binnen alleen waar geen open grens is. Van achter naar voor.
    const muren = [];
    for (let i = 0; i < OMTREK.length; i++) muren.push({ a: OMTREK[i], b: OMTREK[(i + 1) % OMTREK.length], buiten: true });
    for (const g of GRENZEN) if (!(g.kan && st.open[g.id])) muren.push({ a: g.a, b: g.b, buiten: false });
    muren.sort((m1, m2) => diepte([(m2.a[0] + m2.b[0]) / 2, (m2.a[1] + m2.b[1]) / 2]) - diepte([(m1.a[0] + m1.b[0]) / 2, (m1.a[1] + m1.b[1]) / 2]));
    for (const m of muren) {
      const vlak = [P(m.a), P(m.b), P(m.b, H), P(m.a, H)];
      d.push(el('polygon', { points: pts(vlak), fill: m.buiten ? 'rgb(214 226 238 / 0.22)' : 'rgb(214 226 238 / 0.16)', stroke: 'rgb(238 243 247 / 0.5)', 'stroke-width': 1, 'stroke-linejoin': 'round' }));
      d.push(lijn(P(m.a, H), P(m.b, H), { stroke: '#eef3f7', 'stroke-width': m.buiten ? 2.2 : 1.6, 'stroke-linecap': 'round' }));
    }
    // De namen: de zones met hun temperatuur, de rest alleen de naam.
    for (const v of VAKKEN) {
      if (v.trap) continue;
      const m = P([v.x + v.w / 2, v.y + v.d / 2], 0);
      if (v.zone) {
        d.push(tekst(m[0], m[1] - 4, v.t, { size: TEL ? 15 : 19, w: 700, rand: '#0d1a30' }));
        d.push(tekst(m[0], m[1] + (TEL ? 11 : 13), v.naam, { size: TEL ? 10.5 : 12, w: 600, fill: '#b8c4cf', rand: '#0d1a30' }));
      } else d.push(tekst(m[0], m[1] + 4, v.naam, { size: TEL ? 10 : 11.5, w: 600, fill: 'rgb(238 243 247 / 0.55)', rand: '#0d1a30' }));
    }
    return d.join('');
  }

  /* ------------------------------------------------------------ de kop */

  const TABS = [['vorm', 'Vorm'], ['dak', 'Dak'], ['kamers', 'Etages en kamers'], ['erf', 'Erf'], ['apparaten', 'Apparaten']];
  function kop() {
    $('tabs').innerHTML = TABS.map(([id, t]) => `<button type="button" aria-pressed="${id === 'kamers' && !st.bekijk}">${TEL ? t.replace('Etages en kamers', 'Etages en<br>kamers') : t}</button>`).join('');
    $('begin').innerHTML = `${ik('kaarten')}Van de kaart<i>▾</i>`;
    $('bekijk').classList.toggle('aan', st.bekijk);
  }
  function links() {
    const E = [['e1', '1e verdieping', '1e', 4], ['bg', 'Begane grond', 'Begane grond', ruimteVan('woon').length > 1 ? VAKKEN.length - ruimteVan('woon').length + 1 : VAKKEN.length]];
    $('links').innerHTML = TEL
      ? E.map(([id, , kort]) => `<button type="button" class="${id === 'bg' ? 'aan' : ''}">${kort}</button>`).join('') + '<button type="button" class="erbij" aria-label="Etage erbij">+</button>'
      : `<div class="ht-stapel"><div class="ht-dak" aria-hidden="true"></div>${E.map(([id, naam, , n]) => `<button type="button" class="ht-laag${id === 'bg' ? ' aan' : ''}"><b>${naam}</b><small>${n} ruimtes</small></button>`).join('')}<div class="ht-grond" aria-hidden="true"></div></div><button type="button" class="ho-erbij">+ Etage erbij</button>`;
  }

  /* ------------------------------------------------------------ het blad */

  const rij = (o) => `<button type="button" class="ht-rij${o.kl ? ` ${o.kl}` : ''}"${o.doe ? ` data-doe="${o.doe}"` : ''}><span class="ik">${ik(o.ik)}</span><span class="t"><b>${esc(o.b)}</b>${o.s ? `<small>${esc(o.s)}</small>` : ''}</span>${o.em != null ? `<em>${o.em}</em>` : ''}</button>`;
  const MINI = {
    muur: '<svg viewBox="0 0 64 34" width="56" height="30" aria-hidden="true"><rect x="5" y="5" width="25" height="24" rx="2" fill="rgb(111 211 255 / 0.14)"/><rect x="34" y="5" width="25" height="24" rx="2" fill="rgb(111 211 255 / 0.14)"/><line x1="32" y1="3" x2="32" y2="31" stroke="#eef3f7" stroke-width="3"/></svg>',
    open: '<svg viewBox="0 0 64 34" width="56" height="30" aria-hidden="true"><rect x="5" y="5" width="54" height="24" rx="2" fill="rgb(110 231 183 / 0.16)"/><line x1="32" y1="5" x2="32" y2="29" stroke="#6ee7b7" stroke-width="2.2" stroke-dasharray="4 3.5"/></svg>',
  };
  function bladGrens() {
    const g = grens(st.grens);
    const [p, q] = g.tussen.map(vak);
    const open = !!st.open[g.id];
    let s = `<header><h3>Grens</h3><span>${nl(lengte(g))} m</span></header>`;
    s += `<p class="ht-zin">Tussen ${esc(p.naam)} en ${esc(q.naam)}.</p>`;
    s += `<div class="ho-kanten"><button type="button" class="ho-kant${open ? '' : ' aan'}" data-doe="dicht:${g.id}">${MINI.muur}<b>Muur</b><small>twee kamers</small></button><button type="button" class="ho-kant${open ? ' aan' : ''}" data-doe="open:${g.id}">${MINI.open}<b>Open</b><small>één ruimte</small></button></div>`;
    if (!open) {
      s += `<p class="ht-voet">Open: geen muur maar een stippellijn. ${esc(p.naam)} en ${esc(q.naam)} worden dan zones van één ruimte.</p>`;
      s += '<h4>In deze muur</h4>';
      s += rij({ ik: 'deur', b: 'Deur erin', s: 'Tik op de muur waar de deur komt' });
      return s;
    }
    const r = ruimteVan(p.id);
    s += '<h4>Nu</h4>';
    s += `<ul class="ho-lijst"><li><b>${esc(q.naam)}</b> is een zone van <b>${esc(p.naam)}</b>: één ruimte van ${nl(r.reduce((t, v) => t + opp(v), 0))} m².</li><li>Zijn meter, apparaten en regeling blijven bij die zone.</li><li>Op Thuis staat hier geen muur, alleen de stippellijn.</li></ul>`;
    s += '<p class="ht-voet">Kies Muur en het zijn weer twee kamers, met alles erin zoals het was.</p>';
    return s;
  }
  function bladRuimte() {
    const r = ruimteVan('woon');
    const totaal = r.reduce((t, v) => t + opp(v), 0);
    let s = `<header><h3>Woonkamer</h3><span>${nl(totaal)} m² · ${r.length} zones</span></header>`;
    s += '<p class="ht-zin">Eén ruimte zonder muren, in het huis en de uitbouw.</p>';
    s += '<h4>Zones</h4>';
    for (const v of r) s += rij({ ik: v.ik, b: v.naam, s: `${nl(opp(v))} m² · ${v.meter}`, em: v.t, doe: `kies:${v.id}` });
    s += '<h4>Grenzen</h4>';
    s += rij({ ik: 'los', b: `${openGrenzen().length} open grenzen`, s: 'Tik er een voor een muur' });
    if (!TEL) s += rij({ ik: 'naam', b: 'Naam', em: 'Woonkamer' });
    return s;
  }
  function bladZone() {
    const v = vak(st.kies);
    let s = `<header><h3>${esc(v.naam)}</h3><span>zone van Woonkamer</span></header>`;
    s += `<p class="ht-zin">${nl(v.w)} × ${nl(v.d)} m, in de uitbouw. Geen muur naar de andere zones.</p>`;
    s += rij({ ik: 'thermostaat', b: 'Meter', s: `de ${v.meter}`, em: v.t });
    s += rij({ ik: 'apparaten', b: 'Apparaten', s: v.apparaten.join(', '), em: v.apparaten.length });
    s += rij({ ik: 'klimaat', b: 'Regelen', s: 'Apart van de andere zones', em: 'eigen' });
    s += rij({ ik: 'woonkamer', b: 'Hele ruimte', s: 'Woonkamer, 3 zones', doe: 'kies:ruimte' });
    s += '<p class="ht-voet">Wordt de keuken weer een kamer? Tik de stippellijn ernaast en kies Muur.</p>';
    return s;
  }
  function bladThuis() {
    const r = ruimteVan('woon');
    let s = '<header><h3>Woonkamer</h3><span>3 zones</span></header>';
    s += '<p class="ht-zin">Zo op Thuis: geen muren tussen de zones. De stippellijn laat zien waar de ene zone overgaat in de andere.</p>';
    for (const v of r) s += rij({ ik: v.ik, b: v.naam, s: v.meter === 'Nest' ? 'op temperatuur' : v.meter === 'airco' ? 'airco uit' : 'radiator dicht', em: v.t });
    return s;
  }
  function blad() {
    let s;
    if (st.bekijk) s = bladThuis();
    else if (st.grens) s = bladGrens();
    else if (st.kies === 'ruimte') s = bladRuimte();
    else if (st.kies) s = bladZone();
    else s = '<header><h3>Begane grond</h3></header><p class="ht-zin">Tik op een vak of op de grens tussen twee vakken.</p>';
    $('blad').innerHTML = s;
  }

  function uitleg() {
    const hand = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M12 10.5V9a1.5 1.5 0 0 1 3 0v2"/><path d="M15 11a1.5 1.5 0 0 1 3 0v3.5c0 3.6-2.2 6-5.6 6-2.4 0-3.7-.9-5-2.9L5 14.3c-.6-1 .6-2.2 1.6-1.4L9 15"/></svg>';
    const t = st.bekijk ? 'Bekijken: zo staat het op Thuis.' : st.grens ? 'Ook de grens tussen het huis en de uitbouw mag open.' : 'Tik op de grens tussen twee vakken om er een muur of een open grens van te maken.';
    $('uitleg').innerHTML = `${hand}<span>${t}</span>`;
  }

  function alles() {
    kop();
    links();
    blad();
    uitleg();
    requestAnimationFrame(tekening);
    const sel = $('schets-kies');
    if (sel) sel.value = st.stand;
    history.replaceState(null, '', `#${st.stand}`);
  }

  function doe(actie) {
    const [a, v] = actie.split(':');
    if (a === 'grens') Object.assign(st, { grens: v, kies: null, bekijk: false });
    else if (a === 'open') st.open = { ...st.open, [v]: true };
    else if (a === 'dicht') st.open = { ...st.open, [v]: false };
    else if (a === 'kies') Object.assign(st, { kies: v, grens: null });
    else if (a === 'bekijk') st.bekijk = !st.bekijk;
    alles();
  }

  function schets() {
    const box = document.createElement('div');
    box.className = 'ho-schets';
    box.innerHTML = `<select id="schets-kies" aria-label="Stand van de schets">${STANDEN.map(([id, naam], i) => `<option value="${id}">${i + 1}. ${naam}</option>`).join('')}</select><span class="ho-schets-r2"><button type="button" data-stap="-1" aria-label="Vorige stand">‹</button><button type="button" data-stap="1" aria-label="Volgende stand">›</button></span>`;
    (TEL ? document.querySelector('.tel') : document.body).appendChild(box);
    box.querySelector('select').addEventListener('change', (e) => { zet(e.target.value); alles(); });
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-stap]');
      if (!b) return;
      const i = STANDEN.findIndex((x) => x[0] === st.stand);
      zet(STANDEN[(i + +b.dataset.stap + STANDEN.length) % STANDEN.length][0]);
      alles();
    });
  }

  function start() {
    const h = location.hash.slice(1);
    zet(STANDEN.some((x) => x[0] === h) ? h : 'grens');
    document.addEventListener('click', (e) => {
      const t = e.target.closest('[data-doe]');
      if (!t || !t.dataset.doe || e.target.closest('.ho-schets')) return;
      doe(t.dataset.doe);
    });
    $('bekijk').addEventListener('click', () => doe('bekijk'));
    window.addEventListener('resize', () => requestAnimationFrame(tekening));
    window.addEventListener('hashchange', () => { const n = location.hash.slice(1); if (n !== st.stand && STANDEN.some((x) => x[0] === n)) { zet(n); alles(); } });
    schets();
    alles();
  }

  global.huisZones = { start };
})(window);
