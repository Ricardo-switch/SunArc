/*
 * Je huis opnieuw opgezet (schets G, 30 november 2026): stap 1 (geen werk
 * kwijtraken) en stap 2 (straat, muren en garage zelf kiezen, en Thuis
 * klopt), in het eindbeeld met de nieuwe tabs. Elke stand zegt of hij in
 * december komt of na januari. Keuzes van Ricardo (30 november): drie
 * manieren (Van de kaart, Zelf tekenen, Standaardhuis), elk apart bewaard;
 * tabs Vorm, Dak, Etages en kamers, Erf, Apparaten, met Bekijken als knop;
 * de manier als knop in de kop; Thuis met een regel voor kamers zonder vak.
 *
 * Het huis is verzonnen: een hoekhuis van 6,2 × 7,0 m met een garage van
 * 3,0 × 6,0 m ernaast, een uitbouw van 9,2 × 2,8 m erachter en de buren
 * links. De voorkant kijkt naar het westen. Alle getallen in de schets
 * worden uit deze gegevens geteld.
 *
 * Maten in meters, vanuit het huis: x van links naar rechts (gezien vanaf de
 * straat, dus van noord naar zuid), y van de voorgevel naar achter (van west
 * naar oost).
 */
(function (global) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const TEL = document.body.classList.contains('is-tel');
  const ik = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${global.iconen.binnen(n)}</svg>`;
  const nl = (n) => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',');
  const maat = (w, d) => `${nl(w)} × ${nl(d)} m`;
  const SVGNS = 'http://www.w3.org/2000/svg';

  /* ------------------------------------------------------------ het huis */

  const BUUR = { x: -2.4, y: 0, w: 2.4, d: 7.4 };
  const gebouwen = () => [
    { id: 'huis', naam: 'Huis', x: 0, y: 0, w: 6.2, d: 7.0, hoog: true, dak: 'Zadeldak', hoogte: '8,6 m nok · 5,1 m goot' },
    { id: 'laag1', x: 6.2, y: 1.0, w: 3.0, d: 6.0, dak: 'Plat dak', hoogte: '2,8 m' },
    { id: 'laag2', x: 0, y: 7.0, w: 9.2, d: st.uitbouwD, dak: 'Plat dak', hoogte: '3,0 m' },
  ];
  // Welke kant van het huis een muur of laag deel is, op het kompas.
  const MUREN = [
    { id: 'links', van: 'huis', a: [0, 0], b: [0, 7.0], kompas: 'noord' },
    { id: 'voor', van: 'huis', a: [0, 0], b: [6.2, 0], kompas: 'west' },
    { id: 'gvoor', van: 'laag1', a: [6.2, 1.0], b: [9.2, 1.0], kompas: 'west' },
    { id: 'grechts', van: 'laag1', a: [9.2, 1.0], b: [9.2, 7.0], kompas: 'zuid' },
    { id: 'urechts', van: 'laag2', a: [9.2, 7.0], b: [9.2, 9.8], kompas: 'zuid' },
    { id: 'achter', van: 'laag2', a: [0, 9.8], b: [9.2, 9.8], kompas: 'oost' },
    { id: 'ulinks', van: 'laag2', a: [0, 7.0], b: [0, 9.8], kompas: 'noord' },
  ];
  const LAAG_KOMPAS = { laag1: 'zuid', laag2: 'oost' };

  const RUIMTES = {
    bg: [
      { naam: 'Hal', x: 0, y: 0, w: 2.0, d: 3.0, ik: 'hal' },
      { naam: 'Toilet', x: 0, y: 3.0, w: 2.0, d: 1.2, ik: 'toilet' },
      { naam: 'Trap', x: 0, y: 4.2, w: 2.0, d: 2.8, ik: 'trap', trap: true },
      { naam: 'Woonkamer', x: 2.0, y: 0, w: 4.2, d: 7.0, ik: 'woonkamer', kamer: true },
      { naam: 'Keuken', x: 0, y: 7.0, w: 6.2, d: 2.8, ik: 'keuken', kamer: true },
      { naam: 'Bijkeuken', x: 6.2, y: 7.0, w: 3.0, d: 2.8, ik: 'berging', los: true },
      { naam: 'Garage', x: 6.2, y: 1.0, w: 3.0, d: 6.0, ik: 'garage' },
    ],
    e1: [
      { naam: 'Badkamer', x: 0, y: 0, w: 2.0, d: 2.6, ik: 'badkamer' },
      { naam: 'Overloop', x: 0, y: 2.6, w: 2.0, d: 4.4, ik: 'trap', trap: true },
      { naam: 'Slaapkamer voor', x: 2.0, y: 0, w: 4.2, d: 3.6, ik: 'slaapkamer', kamer: true },
      { naam: 'Slaapkamer achter', x: 2.0, y: 3.6, w: 4.2, d: 3.4, ik: 'slaapkamer', kamer: true },
    ],
  };
  const OPENINGEN = [
    { e: 'bg', s: 'voordeur', a: [0.5, 0], b: [1.4, 0] },
    { e: 'bg', s: 'raam', a: [2.8, 0], b: [5.4, 0] },
    { e: 'bg', s: 'deur', a: [2.0, 1.0], b: [2.0, 1.9] },
    { e: 'bg', s: 'deur', a: [0.5, 3.0], b: [1.3, 3.0] },
    { e: 'bg', s: 'deur', a: [3.0, 7.0], b: [3.9, 7.0] },
    { e: 'bg', s: 'pui', a: [1.0, 9.8], b: [4.0, 9.8] },
    { e: 'bg', s: 'deur', a: [6.2, 8.0], b: [6.2, 8.9] },
    { e: 'bg', s: 'achterdeur', a: [7.2, 9.8], b: [8.1, 9.8] },
    { e: 'bg', s: 'deur', a: [7.0, 7.0], b: [7.9, 7.0] },
    { e: 'bg', s: 'garagedeur', a: [6.5, 1.0], b: [8.9, 1.0] },
    { e: 'e1', s: 'deur', a: [0.5, 2.6], b: [1.3, 2.6] },
    { e: 'e1', s: 'deur', a: [2.0, 2.7], b: [2.0, 3.5] },
    { e: 'e1', s: 'deur', a: [2.0, 4.0], b: [2.0, 4.8] },
    { e: 'e1', s: 'raam', a: [2.6, 0], b: [5.6, 0] },
    { e: 'e1', s: 'raam', a: [2.6, 7.0], b: [5.6, 7.0] },
    { e: 'e1', s: 'raam', a: [0.4, 0], b: [1.6, 0] },
  ];
  const isDeur = (o) => o.s !== 'raam';
  const BUITEN = [
    { naam: 'Voortuin', x: 0, y: -4.0, w: 6.2, d: 4.0, soort: 'tuin' },
    { naam: 'Oprit', x: 6.2, y: -4.0, w: 3.0, d: 5.0, soort: 'oprit' },
    { naam: 'Achtertuin', x: 0, y: 9.8, w: 9.2, d: 12.2, soort: 'tuin' },
    { naam: 'Terras', x: 0, y: 9.8, w: 5.0, d: 4.0, soort: 'terras' },
    { naam: 'Schuur', x: 0.3, y: 19.0, w: 3.0, d: 2.4, soort: 'schuur' },
  ];
  const ERF = { x: 0, y: -4.0, w: 9.2, d: 26.0 };
  const APPARATEN = [
    { e: 'bg', naam: 'Thermostaat', ik: 'thermostaat', x: 2.5, y: 3.6, kamer: 'Woonkamer' },
    { e: 'bg', naam: 'Airco', ik: 'airco', x: 5.6, y: 6.3, kamer: 'Woonkamer' },
    { e: 'bg', naam: 'Vaatwasser', ik: 'vaat', x: 5.4, y: 7.6, kamer: 'Keuken' },
    { e: 'bg', naam: 'Wasmachine', ik: 'witgoed', x: 8.5, y: 7.6, kamer: 'Washok' },
    { e: 'bg', naam: 'Droger', ik: 'droger', x: 8.5, y: 8.9, kamer: 'Washok' },
    { e: 'erf', naam: 'Laadpaal', ik: 'laadpaal', x: 8.7, y: 0.3, kamer: 'Buiten' },
    { e: 'e1', naam: 'Airco', ik: 'airco', x: 5.6, y: 0.6, kamer: 'Slaapkamer voor' },
    { e: 'e1', naam: 'Radiatorknop', ik: 'verwarming', x: 5.6, y: 6.4, kamer: 'Slaapkamer achter' },
    { e: 'e1', naam: 'Ventilator', ik: 'ventilatie', x: 0.6, y: 0.6, kamer: 'Badkamer' },
  ];
  // Kamers in SunArc (uit Home Assistant). Hobbykamer en Washok hebben nog geen vak.
  const KAMERS = [
    { naam: 'Woonkamer', t: '20,5°', vak: true },
    { naam: 'Keuken', t: '20,0°', vak: true },
    { naam: 'Slaapkamer voor', t: '18,5°', vak: true },
    { naam: 'Slaapkamer achter', t: '18,0°', vak: true },
    { naam: 'Hobbykamer', t: '19,0°', vak: false },
    { naam: 'Washok', t: '16,5°', vak: false },
  ];
  const ETAGES = [['e1', '1e verdieping', '1e'], ['bg', 'Begane grond', 'Begane grond']];
  const etageNaam = (e) => ETAGES.find((x) => x[0] === e)[1];

  const TEL_ = {
    ruimtes: RUIMTES.bg.length + RUIMTES.e1.length,
    buiten: BUITEN.length,
    openingen: OPENINGEN.length,
    plekken: APPARATEN.length,
  };
  const telEtage = (e) => {
    const o = OPENINGEN.filter((x) => x.e === e);
    return { ruimtes: RUIMTES[e].length, deuren: o.filter(isDeur).length, ramen: o.filter((x) => !isDeur(x)).length, plekken: APPARATEN.filter((a) => a.e === e).length };
  };
  const meer = (n, een, veel) => `${n} ${n === 1 ? een : veel}`;

  /* -------------------------------------------------------- de kanten */

  const KOMPAS = ['noord', 'oost', 'zuid', 'west'];
  /** Gezien vanaf de straat aan kant `voor`: is kompaskant `k` voor, links, achter of rechts? */
  function kantVan(voor, k) {
    const i = KOMPAS.indexOf(voor);
    const j = KOMPAS.indexOf(k);
    return ['voor', 'links', 'achter', 'rechts'][(j - i + 4) % 4];
  }
  const KANT_NAAM = { voor: 'voorgevel', achter: 'achtermuur', links: 'linkermuur', rechts: 'rechtermuur' };
  const KOMPAS_MUUR = { noord: 'noordmuur', oost: 'oostmuur', zuid: 'zuidmuur', west: 'westmuur' };
  const VAN = { huis: 'van het huis', laag1: 'van de garage', laag2: 'van de uitbouw' };
  function muurNaam(m) {
    const van = st.straat ? VAN[m.van] : m.van === 'huis' ? 'van het huis' : 'van het lage deel';
    const naam = st.straat ? KANT_NAAM[kantVan(st.straat, m.kompas)] : KOMPAS_MUUR[m.kompas];
    return `${naam[0].toUpperCase()}${naam.slice(1)} ${van}`;
  }
  const lengte = (m) => Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]);
  /** Het voorstel voor een laag deel, uit waar het ligt: naast het huis een garage, voor of achter een uitbouw. */
  function voorstelSoort(id) {
    const k = kantVan(st.straat, LAAG_KOMPAS[id]);
    return k === 'links' || k === 'rechts' ? 'garage' : 'uitbouw';
  }
  const SOORT_NAAM = { garage: 'Garage', uitbouw: 'Uitbouw', schuur: 'Schuur', carport: 'Carport' };
  const soortVan = (id) => st.soort[id] || (st.straat ? voorstelSoort(id) : null);
  const gebouwNaam = (g) => (g.id === 'huis' ? 'Huis' : soortVan(g.id) ? SOORT_NAAM[soortVan(g.id)] : 'Laag deel');

  /* --------------------------------------------------------- de standen */

  const STANDEN = [
    ['straat', 'dec', 'stap 2', 'Straat onbekend'],
    ['voorstel', 'dec', 'stap 2', 'Het voorstel'],
    ['muur', 'dec', 'stap 2', 'Een muur'],
    ['gebouw', 'dec', 'stap 2', 'Uitbouw of garage'],
    ['etages', 'dec', 'stap 1', 'De etages'],
    ['etage-weg', 'dec', 'stap 1', 'Etage weghalen'],
    ['erf', 'dec', 'stap 1', 'Erf past niet'],
    ['thuis', 'dec', 'stap 2', 'Kamers zonder vak'],
    ['wissel', 'dec', 'stap 1', 'Wisselen'],
    ['versies', 'dec', 'stap 3', 'Versies en opnieuw'],
    ['zetterug', 'dec', 'stap 3', 'Zet terug'],
    ['proef', 'dec', 'stap 3', 'Probeer de kaart opnieuw'],
    ['verwijder', 'dec', 'stap 3', 'Definitief verwijderen'],
    ['beginnen', 'jan', 'stap 5', 'Hoe beginnen'],
    ['standaard', 'jan', 'stap 5', 'Standaardhuis'],
  ];
  let st = {};
  function zet(stand) {
    st = {
      stand,
      manier: 'kaart',
      tab: 'vorm',
      etage: 'bg',
      straat: 'west',
      soort: { laag1: 'garage', laag2: 'uitbouw' },
      gedeeld: { links: true },
      deel: false,
      muur: null,
      gebouw: null,
      uitbouwD: 2.8,
      terrasMee: false,
      laag: null,
      kopie: true,
      versie: 0,
      wis: 'alles',
      bekijk: false,
      fout: false,
      bevestigd: true,
      over: {},
      zeker: false,
    };
    if (stand === 'straat') Object.assign(st, { straat: null, soort: {}, fout: true, bevestigd: false });
    if (stand === 'voorstel') Object.assign(st, { soort: {}, bevestigd: false });
    if (stand === 'muur') st.muur = 'links';
    if (stand === 'gebouw') Object.assign(st, { gebouw: 'laag1', soort: { laag1: 'uitbouw', laag2: 'uitbouw' } });
    if (stand === 'etages') Object.assign(st, { tab: 'kamers', etage: 'e1' });
    if (stand === 'etage-weg') Object.assign(st, { tab: 'kamers', etage: 'e1', laag: 'etage-weg' });
    if (stand === 'erf') Object.assign(st, { tab: 'erf', uitbouwD: 4.2 });
    if (stand === 'thuis') Object.assign(st, { tab: 'kamers', etage: 'bg' });
    if (stand === 'wissel') st.laag = 'wissel';
    if (stand === 'beginnen') st.laag = 'beginnen';
    if (stand === 'versies') st.laag = 'versies';
    if (stand === 'zetterug') Object.assign(st, { laag: 'zetterug', versie: 1 });
    if (stand === 'proef') st.laag = 'proef';
    if (stand === 'verwijder') st.laag = 'verwijder';
    if (stand === 'standaard') Object.assign(st, { manier: 'standaard', tab: 'huis' });
  }

  /* ------------------------------------------------------- de tekening */

  const TF = {
    west: ([x, y]) => [x, -y],
    oost: ([x, y]) => [-x, y],
    zuid: ([x, y]) => [y, x],
    noord: ([x, y]) => [-y, -x],
  };
  const hoeken = (r) => [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.d], [r.x, r.y + r.d]];
  const el = (tag, attrs, inner) => `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ')}>${inner || ''}</${tag}>`;

  /** Rekent van meters naar beeldpunten: de kant `onder` ligt onderaan. */
  function raam(W, H, onder, fit, pad) {
    const tf = TF[onder];
    const pts = fit.flatMap((r) => hoeken(r).map(tf));
    const minA = Math.min(...pts.map((p) => p[0]));
    const maxA = Math.max(...pts.map((p) => p[0]));
    const minB = Math.min(...pts.map((p) => p[1]));
    const maxB = Math.max(...pts.map((p) => p[1]));
    const s = Math.min((W - pad.l - pad.r) / (maxA - minA), (H - pad.t - pad.b) / (maxB - minB));
    const ox = pad.l + (W - pad.l - pad.r - (maxA - minA) * s) / 2;
    const oy = pad.t + (H - pad.t - pad.b - (maxB - minB) * s) / 2;
    const P = (pt) => { const [a, b] = tf(pt); return [ox + (a - minA) * s, oy + (b - minB) * s]; };
    return { P, s, poly: (r) => hoeken(r).map(P).map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' '), mid: (r) => P([r.x + r.w / 2, r.y + r.d / 2]) };
  }
  const tekst = (x, y, t, o = {}) => el('text', { x: x.toFixed(1), y: y.toFixed(1), 'text-anchor': 'middle', 'font-family': 'Figtree', 'font-size': o.size || 13, 'font-weight': o.w || 700, fill: o.fill || '#eef3f7', 'pointer-events': 'none' }, esc(t));

  function tekening() {
    const svg = $('tekening');
    const box = svg.getBoundingClientRect();
    const W = box.width;
    const H = box.height;
    if (!W || !H) return;
    if (st.manier === 'standaard') { svg.innerHTML = standaardHuis(W, H); return; }
    if (st.bekijk) { svg.innerHTML = bekijken(W, H); return; }
    const erf = st.tab === 'erf';
    const onder = st.straat || 'zuid';
    const vraag = !TEL && vraagVan();
    const pad = { l: 30, r: 30, t: vraag ? 92 : 30, b: st.straat ? 18 : 30 };
    if (!st.straat) Object.assign(pad, { l: 92, r: 92, t: (vraag ? 92 : 30) + 34, b: 64 });
    if (TEL) Object.assign(pad, st.straat ? { l: 14, r: 14, t: 16, b: 10 } : { l: 96, r: 96, t: 44, b: 48 });
    const uitD = 7.0 + st.uitbouwD;
    const weg = erf ? { x: -2, y: -6.2, w: 13.2, d: 1.4 } : { x: -3.2, y: -2.6, w: 15.6, d: 1.4 };
    const fit = erf ? [ERF, { x: -1.6, y: -4, w: 1.6, d: 4 }] : [{ x: -2.4, y: 0, w: 11.6, d: Math.max(9.8, uitD) }];
    if (st.straat) fit.push(weg);
    const R = raam(W, H, onder, fit, pad);
    const d = [];
    d.push(`<defs><pattern id="ho-arc" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="rgb(247 181 72 / 0.08)"/><line x1="0" y1="0" x2="0" y2="8" stroke="rgb(247 181 72 / 0.55)" stroke-width="3"/></pattern><pattern id="ho-trap" width="7" height="7" patternUnits="userSpaceOnUse"><line x1="0" y1="0" x2="7" y2="0" stroke="rgb(255 255 255 / 0.22)" stroke-width="1.4"/></pattern></defs>`);
    // De straat, als die bekend is.
    if (st.straat) {
      d.push(el('polygon', { points: R.poly(weg), fill: 'rgb(255 255 255 / 0.05)' }));
      const m = R.mid(weg);
      d.push(tekst(m[0], m[1] + 4, 'STRAAT', { size: 11, fill: 'rgb(255 255 255 / 0.4)' }).replace('<text ', '<text letter-spacing="3" '));
    }
    if (erf) d.push(erfTekening(R));
    else d.push(binnenTekening(R));
    // Het kompas.
    const n0 = R.P([0, 0]);
    const n1 = R.P([-1, 0]);
    const hoek = (Math.atan2(n1[1] - n0[1], n1[0] - n0[0]) * 180) / Math.PI + 90;
    const kx = TEL ? 26 : 30;
    const ky = H - (TEL ? 26 : 30);
    d.push(`<g transform="translate(${kx} ${ky})"><circle r="17" fill="rgb(255 255 255 / 0.05)" stroke="rgb(255 255 255 / 0.14)"/><g transform="rotate(${hoek.toFixed(0)})"><path d="M0 -12 L4.5 3 L0 0.5 L-4.5 3Z" fill="#ff7a4d"/></g>${tekst(0, 4, 'N', { size: 9, fill: '#b8c4cf' })}</g>`);
    svg.innerHTML = d.join('');
  }

  function binnenTekening(R) {
    const d = [];
    const vorm = st.tab === 'vorm' || st.tab === 'dak';
    const e = vorm ? 'bg' : st.etage;
    const gs = gebouwen().filter((g) => e === 'bg' || g.id === 'huis');
    // De buren.
    if (e === 'bg') {
      d.push(el('polygon', { points: R.poly(BUUR), fill: 'rgb(255 255 255 / 0.03)', stroke: 'rgb(255 255 255 / 0.22)', 'stroke-dasharray': '5 5', 'stroke-width': 1.5 }));
      const bm = R.mid({ x: -1.2, y: 0, w: 0, d: BUUR.d });
      d.push(tekst(bm[0], bm[1] + 4, 'buren', { size: 11.5, fill: 'rgb(255 255 255 / 0.4)', w: 600 }));
    }
    // De gebouwen.
    for (const g of gs) {
      const soort = soortVan(g.id);
      const onzeker = g.id !== 'huis' && (!soort || (!st.bevestigd && !st.soort[g.id]));
      const gekozen = st.gebouw === g.id && st.tab === 'vorm';
      d.push(el('polygon', {
        points: R.poly(g),
        fill: gekozen ? 'rgb(111 211 255 / 0.2)' : g.id === 'huis' ? 'rgb(52 84 120 / 0.55)' : 'rgb(52 84 120 / 0.32)',
        stroke: gekozen ? '#6fd3ff' : onzeker ? 'rgb(111 211 255 / 0.75)' : '#eef3f7',
        'stroke-width': vorm ? 3 : 2.5,
        'stroke-dasharray': onzeker ? '7 5' : 'none',
        'stroke-linejoin': 'round',
        'data-doe': vorm && g.id !== 'huis' ? `gebouw:${g.id}` : '',
        style: vorm && g.id !== 'huis' ? 'cursor:pointer' : '',
      }));
    }
    if (vorm) {
      for (const g of gs) {
        const m = R.mid(g);
        const naam = gebouwNaam(g);
        const onzeker = g.id !== 'huis' && (!soortVan(g.id) || (!st.bevestigd && !st.soort[g.id]));
        d.push(tekst(m[0], m[1] - 2, onzeker && soortVan(g.id) ? `${naam}?` : naam, { size: 14 }));
        d.push(tekst(m[0], m[1] + 15, st.tab === 'dak' ? g.dak : maat(g.w, g.d), { size: 11.5, w: 600, fill: '#b8c4cf' }));
      }
      if (st.tab === 'dak') {
        const a = R.P([0.4, 3.5]);
        const b = R.P([5.8, 3.5]);
        d.push(el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: 'rgb(247 181 72 / 0.8)', 'stroke-width': 2.5, 'stroke-dasharray': '2 5', 'stroke-linecap': 'round' }));
      }
    } else {
      // De ruimtes van de etage.
      for (const r of RUIMTES[e]) {
        const los = st.stand === 'thuis' && r.los;
        d.push(el('polygon', {
          points: R.poly(r),
          fill: r.trap ? 'url(#ho-trap)' : los ? 'rgb(247 181 72 / 0.07)' : r.kamer ? 'rgb(111 211 255 / 0.12)' : 'rgb(255 255 255 / 0.04)',
          stroke: los ? 'rgb(247 181 72 / 0.85)' : 'rgb(255 255 255 / 0.5)',
          'stroke-width': 1.5,
          'stroke-dasharray': los ? '6 4' : 'none',
        }));
      }
      for (const g of gs) d.push(el('polygon', { points: R.poly(g), fill: 'none', stroke: '#eef3f7', 'stroke-width': 3, 'stroke-linejoin': 'round' }));
      for (const o of OPENINGEN.filter((x) => x.e === e)) {
        const a = R.P(o.a);
        const b = R.P(o.b);
        const kleur = { voordeur: '#6ee7b7', achterdeur: '#6ee7b7', deur: '#0b1424', raam: '#6fd3ff', pui: '#6fd3ff', garagedeur: '#9aaabb' }[o.s];
        d.push(el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: kleur, 'stroke-width': o.s === 'deur' ? 5 : 4.5, 'stroke-linecap': 'butt' }));
      }
      if (st.tab === 'apparaten') {
        for (const a of APPARATEN.filter((x) => x.e === e)) {
          const p = R.P([a.x, a.y]);
          d.push(`<g transform="translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})"><circle r="13" fill="#13213a" stroke="#6fd3ff" stroke-width="1.5"/><svg x="-8" y="-8" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#a9e6ff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${global.iconen.binnen(a.ik)}</svg></g>`);
        }
      }
      for (const r of RUIMTES[e]) {
        const m = R.mid(r);
        const klein = r.w * R.s < 70 || r.d * R.s < 34;
        const los = st.stand === 'thuis' && r.los;
        if (st.tab === 'apparaten' && r.trap) continue;
        d.push(tekst(m[0], m[1] + (los ? -3 : 4), r.naam, { size: klein ? 10.5 : 13, w: klein ? 600 : 700, fill: los ? '#ffd38a' : '#eef3f7' }));
        if (los) d.push(tekst(m[0], m[1] + 12, 'Wat is dit?', { size: 10.5, w: 600, fill: '#ffd38a' }));
      }
    }
    // De muren: de muur met de buren gestreept, de gekozen muur in ijsblauw.
    if (st.tab === 'vorm' || e === 'bg') {
      for (const m of MUREN) {
        if (e !== 'bg' && m.van !== 'huis') continue;
        const a = R.P(m.a);
        const b = R.P(m.b);
        if (st.gedeeld[m.id]) d.push(el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: '#ffb07a', 'stroke-width': 8, 'stroke-dasharray': '4 4' }));
        if (st.muur === m.id) {
          d.push(el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: '#6fd3ff', 'stroke-width': 5, 'stroke-linecap': 'round' }));
          const stip = (p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="9" fill="#0b1424" stroke="#6fd3ff" stroke-width="3"/>`;
          if (st.deel) {
            const t = 0.25;
            d.push(stip([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]), stip(b));
          } else d.push(stip(a), stip(b));
        }
        if (st.tab === 'vorm') d.push(el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: 'transparent', 'stroke-width': 22, 'data-doe': `muur:${m.id}`, style: 'cursor:pointer' }));
      }
      const g = MUREN.find((m) => st.gedeeld[m.id] && m.id === 'links');
      if (g && st.tab === 'vorm') {
        const a = R.P(g.a);
        const b = R.P(g.b);
        const mx = (a[0] + b[0]) / 2;
        const my = Math.min(a[1], b[1]) - 16;
        const hor = Math.abs(a[1] - b[1]) < 2;
        const x = hor ? mx : mx;
        const y = hor ? a[1] - 18 : my;
        if (!hor) d.push(`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><rect x="-58" y="-12" width="116" height="24" rx="12" fill="#2a1d14" stroke="#ffb07a"/>${tekst(0, 4.5, 'tegen de buren', { size: 11.5, fill: '#ffd0ad' })}</g>`);
        else d.push(`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><rect x="-58" y="-12" width="116" height="24" rx="12" fill="#2a1d14" stroke="#ffb07a"/>${tekst(0, 4.5, 'tegen de buren', { size: 11.5, fill: '#ffd0ad' })}</g>`);
      }
    }
    // Zonder straat: op elke kant de vraag of daar de straat is.
    if (!st.straat && st.tab === 'vorm') {
      const c = R.mid({ x: 0, y: 0, w: 9.2, d: 9.8 });
      const kanten = { noord: [-1, 0], zuid: [1, 0], west: [0, -1], oost: [0, 1] };
      for (const [k, v] of Object.entries(kanten)) {
        const rand = { noord: [-6.0, 4.9], zuid: [9.2, 4.9], west: [4.6, 0], oost: [4.6, 9.8] }[k];
        const p = R.P(rand);
        const q = R.P([rand[0] + v[0], rand[1] + v[1]]);
        const ux = q[0] - p[0];
        const uy = q[1] - p[1];
        const lang = Math.hypot(ux, uy);
        const bw = TEL ? 84 : 118;
        const opzij = Math.abs(ux) > Math.abs(uy);
        const afst = opzij ? bw / 2 + (TEL ? 6 : 12) : TEL ? 26 : 30;
        const x = p[0] + (ux / lang) * afst;
        const y = p[1] + (uy / lang) * afst;
        d.push(`<g data-doe="kant:${k}" style="cursor:pointer" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><rect x="${-bw / 2}" y="-16" width="${bw}" height="32" rx="16" fill="rgb(111 211 255 / 0.12)" stroke="#6fd3ff" stroke-dasharray="4 3" data-doe="kant:${k}"/>${tekst(0, 4.5, 'Straat hier?', { size: TEL ? 11.5 : 13, fill: '#a9e6ff' })}</g>`);
      }
      void c;
    }
    return d.join('');
  }

  function erfTekening(R) {
    const d = [];
    d.push(el('polygon', { points: R.poly({ x: -1.6, y: -4, w: 1.6, d: 4 }), fill: 'none' }));
    d.push(el('polygon', { points: R.poly(BUUR), fill: 'rgb(255 255 255 / 0.03)', stroke: 'rgb(255 255 255 / 0.2)', 'stroke-dasharray': '5 5' }));
    const kleur = { tuin: 'rgb(110 231 183 / 0.10)', oprit: 'rgb(255 255 255 / 0.08)', terras: 'rgb(214 170 120 / 0.2)', schuur: 'rgb(52 84 120 / 0.45)' };
    for (const b of BUITEN) d.push(el('polygon', { points: R.poly(b), fill: kleur[b.soort], stroke: b.soort === 'schuur' ? '#eef3f7' : 'rgb(255 255 255 / 0.3)', 'stroke-width': b.soort === 'schuur' ? 2.5 : 1.2 }));
    d.push(el('polygon', { points: R.poly(ERF), fill: 'none', stroke: '#6ee7b7', 'stroke-width': 2, 'stroke-dasharray': '8 5' }));
    for (const g of gebouwen()) d.push(el('polygon', { points: R.poly(g), fill: 'rgb(52 84 120 / 0.85)', stroke: '#eef3f7', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
    // Wat het huis nu bedekt van het terras.
    const terras = BUITEN.find((b) => b.naam === 'Terras');
    const uitEind = 7.0 + st.uitbouwD;
    const over = uitEind - terras.y;
    if (over > 0 && !st.terrasMee) d.push(el('polygon', { points: R.poly({ x: terras.x, y: terras.y, w: terras.w, d: over }), fill: 'url(#ho-arc)', stroke: '#f7b548', 'stroke-width': 1.5 }));
    if (over > 0) {
      const nieuw = { x: terras.x, y: uitEind, w: terras.w, d: terras.d };
      d.push(el('polygon', { points: R.poly(nieuw), fill: st.terrasMee ? 'rgb(214 170 120 / 0.3)' : 'none', stroke: '#6fd3ff', 'stroke-width': 1.8, 'stroke-dasharray': '6 4' }));
    }
    const m = R.mid({ x: 0, y: 0, w: 9.2, d: uitEind });
    d.push(tekst(m[0], m[1] + 4, 'Huis', { size: 14 }));
    for (const b of BUITEN) {
      if (b.soort === 'terras' && over > 0) continue;
      const c = b.soort === 'tuin' && b.naam === 'Achtertuin' ? R.mid({ x: 5.0, y: 13.8, w: 4.2, d: 5.2 }) : R.mid(b);
      d.push(tekst(c[0], c[1] + 4, b.naam, { size: 11.5, w: 600, fill: '#d6dee6' }));
    }
    if (over > 0) {
      const c = R.mid(st.terrasMee ? { x: terras.x, y: uitEind, w: terras.w, d: terras.d } : { x: terras.x, y: uitEind, w: terras.w, d: terras.d - over });
      d.push(tekst(c[0], c[1] + 4, 'Terras', { size: 11.5, w: 700, fill: st.terrasMee ? '#a9e6ff' : '#ffd38a' }));
    }
    const lp = APPARATEN.find((a) => a.e === 'erf');
    const p = R.P([lp.x, lp.y]);
    d.push(`<g transform="translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})"><circle r="11" fill="#13213a" stroke="#6fd3ff" stroke-width="1.5"/><svg x="-7" y="-7" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#a9e6ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${global.iconen.binnen(lp.ik)}</svg></g>`);
    return d.join('');
  }

  /** Het Standaardhuis van voren: de etages op elkaar, elke kamer een vak, de garage ernaast. */
  function standaardHuis(W, H) {
    const sw = Math.min(W - 40, (16.5 * (H - (TEL ? 90 : 150))) / 8.8);
    const s = sw / 16.5; // breedte: buren 2, huis 9, garage 4.5, ruimte 1; hoogte: 2 etages en het dak
    const gx = (W - sw) / 2;
    const grond = H / 2 + (8.8 * s) / 2 - (TEL ? 0 : 6);
    const lh = 2.8 * s;
    const hx = gx + 2.2 * s;
    const hb = 9 * s;
    const d = [];
    d.push(el('rect', { x: gx, y: grond - 2 * lh - 3.2 * s, width: 1.8 * s, height: 2 * lh + 3.2 * s, fill: 'rgb(255 255 255 / 0.05)', stroke: 'rgb(255 255 255 / 0.18)', 'stroke-dasharray': '5 5' }));
    const kamers = [['Woonkamer', '20,5°', 'Keuken', '20,0°', 'Washok', '16,5°'], ['Slaapkamer voor', '18,5°', 'Slaapkamer achter', '18,0°', 'Hobbykamer', '19,0°']];
    kamers.forEach((rij, i) => {
      const y = grond - (i + 1) * lh;
      const bw = hb / 3;
      for (let k = 0; k < 3; k++) {
        const x = hx + k * bw;
        d.push(el('rect', { x: x + 3, y: y + 3, width: bw - 6, height: lh - 6, rx: 10, fill: 'rgb(111 211 255 / 0.12)', stroke: 'rgb(111 211 255 / 0.4)' }));
        const naam = rij[k * 2];
        const fs = TEL ? 10.5 : 13;
        const regels = naam.length * fs * 0.55 > bw - 10 && naam.includes(' ') ? naam.split(' ') : [naam];
        regels.forEach((r, j) => d.push(tekst(x + bw / 2, y + lh / 2 - 4 - (regels.length - 1 - j) * (fs + 2), r, { size: fs })));
        d.push(tekst(x + bw / 2, y + lh / 2 + (TEL ? 12 : 16), rij[k * 2 + 1], { size: TEL ? 11 : 14, fill: '#a9e6ff', w: 600 }));
      }
    });
    d.push(el('rect', { x: hx, y: grond - 2 * lh, width: hb, height: 2 * lh, fill: 'none', stroke: '#eef3f7', 'stroke-width': 3 }));
    d.push(el('polygon', { points: `${hx - 6},${grond - 2 * lh} ${hx + hb / 2},${grond - 2 * lh - 3.2 * s} ${hx + hb + 6},${grond - 2 * lh}`, fill: 'rgb(255 255 255 / 0.1)', stroke: '#eef3f7', 'stroke-width': 3, 'stroke-linejoin': 'round' }));
    const gax = hx + hb;
    d.push(el('rect', { x: gax, y: grond - 2.6 * s, width: 4.2 * s, height: 2.6 * s, fill: 'rgb(52 84 120 / 0.5)', stroke: '#eef3f7', 'stroke-width': 2.5 }));
    d.push(tekst(gax + 2.1 * s, grond - 1.2 * s, 'Garage', { size: TEL ? 11 : 13 }));
    d.push(el('line', { x1: gx - 10, x2: gx + sw + 10, y1: grond, y2: grond, stroke: '#3f7d55', 'stroke-width': 5, 'stroke-linecap': 'round' }));
    d.push(tekst(gx + sw / 2, grond + 26, 'Je huis zoals bij je soort woning past. Geen kaart, niets getekend.', { size: TEL ? 10.5 : 12.5, w: 500, fill: '#7f8e9c' }));
    return d.join('');
  }

  function bekijken(W, H) {
    return `<svg x="${W / 2 - 28}" y="${H / 2 - 70}" width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#6fd3ff" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${global.iconen.binnen('huis3d')}</svg>${tekst(W / 2, H / 2 + 16, 'Hier draait je huis in 3D, zoals nu bij de tab Huis.', { size: 14, w: 600, fill: '#b8c4cf' })}${tekst(W / 2, H / 2 + 38, 'Alleen kijken: per etage, open of dicht, of buiten.', { size: 13, w: 500, fill: '#7f8e9c' })}`;
  }

  /** Een klein plaatje van boven, voor de versies en het wisselen. */
  function mini(w, h, soort) {
    const s = Math.min((w - 8) / 11.6, (h - 8) / 9.8);
    const ox = (w - 11.6 * s) / 2 + 2.4 * s;
    const oy = (h - 9.8 * s) / 2;
    const R = (r) => `x="${(ox + r.x * s).toFixed(1)}" y="${(oy + r.y * s).toFixed(1)}" width="${(r.w * s).toFixed(1)}" height="${(r.d * s).toFixed(1)}"`;
    // Van boven met de straat onder: y omkeren.
    const flip = (r) => ({ x: r.x, y: 9.8 - r.y - r.d, w: r.w, d: r.d });
    let o = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">`;
    if (soort === 'leeg') {
      o += `<rect ${R({ x: 0.5, y: 0.5, w: 8.2, d: 8.8 })} rx="3" fill="none" stroke="rgb(255 255 255 / 0.3)" stroke-dasharray="3 3"/>`;
      for (let i = 1; i < 6; i++) o += `<line x1="${(ox + 0.5 * s).toFixed(1)}" x2="${(ox + 8.7 * s).toFixed(1)}" y1="${(oy + (0.5 + i * 1.5) * s).toFixed(1)}" y2="${(oy + (0.5 + i * 1.5) * s).toFixed(1)}" stroke="rgb(255 255 255 / 0.08)"/>`;
      return o + '</svg>';
    }
    if (soort === 'standaard') {
      return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><g transform="translate(${w / 2 - 34} ${h / 2 - 30})"><polygon points="-2,22 22,4 46,22" fill="rgb(255 255 255 / 0.1)" stroke="#eef3f7" stroke-width="2" stroke-linejoin="round"/><rect x="0" y="22" width="44" height="36" fill="none" stroke="#eef3f7" stroke-width="2"/><rect x="3" y="25" width="18" height="14" rx="3" fill="rgb(111 211 255 / 0.25)"/><rect x="23" y="25" width="18" height="14" rx="3" fill="rgb(111 211 255 / 0.25)"/><rect x="3" y="41" width="18" height="14" rx="3" fill="rgb(111 211 255 / 0.25)"/><rect x="23" y="41" width="18" height="14" rx="3" fill="rgb(111 211 255 / 0.25)"/><rect x="44" y="40" width="22" height="18" fill="rgb(52 84 120 / 0.6)" stroke="#eef3f7" stroke-width="1.6"/><line x1="-6" x2="72" y1="58" y2="58" stroke="#3f7d55" stroke-width="3"/></g></svg>`;
    }
    o += `<rect ${R(flip(BUUR))} fill="none" stroke="rgb(255 255 255 / 0.2)" stroke-dasharray="3 3"/>`;
    for (const g of gebouwen()) o += `<rect ${R(flip({ ...g, d: g.id === 'laag2' ? 2.8 : g.d }))} fill="rgb(52 84 120 / 0.55)" stroke="#eef3f7" stroke-width="1.4"/>`;
    if (soort !== 'vorm') for (const r of RUIMTES.bg) o += `<rect ${R(flip(r))} fill="${r.kamer ? 'rgb(111 211 255 / 0.25)' : 'none'}" stroke="rgb(255 255 255 / 0.4)" stroke-width="0.8"/>`;
    o += `<line x1="${ox.toFixed(1)}" x2="${(ox + 6.2 * s).toFixed(1)}" y1="${(oy + 9.8 * s).toFixed(1)}" y2="${(oy + 9.8 * s).toFixed(1)}" stroke="#ffb07a" stroke-width="0" />`;
    return o + '</svg>';
  }

  /* ------------------------------------------------------ de vraagbalk */

  function vraagVan() {
    if (st.manier === 'standaard' || st.laag) return null;
    if (st.tab === 'vorm' && st.fout && !st.straat) {
      return { fout: true, ik: 'kaarten', b: 'OpenStreetMap geeft geen antwoord', s: 'Daar komt de straat vandaan. Kies de kant van de straat zelf, of probeer het opnieuw.', knoppen: [['Opnieuw proberen', 'opnieuw', false]] };
    }
    if (st.tab === 'vorm' && st.straat && !st.bevestigd) {
      const voorBuur = Object.keys(st.gedeeld).some((id) => st.gedeeld[id] && kantVan(st.straat, MUREN.find((m) => m.id === id).kompas) === 'voor');
      if (voorBuur) return { fout: true, ik: 'huis', b: 'Aan de straatkant staat een muur tegen de buren', s: 'Dat kan bijna niet. Kijk of de straat aan de goede kant ligt.', knoppen: [['Andere kant', 'andere', false], ['Klopt toch', 'ja', true]] };
      const g = voorstelSoort('laag1');
      const k1 = kantVan(st.straat, 'zuid');
      const k2 = kantVan(st.straat, 'oost');
      const deel1 = g === 'garage' ? `de garage ${k1}` : `een uitbouw ${k1 === 'voor' ? 'aan de straatkant' : 'achter'}`;
      const deel2 = voorstelSoort('laag2') === 'garage' ? `een garage ${k2}` : `een uitbouw ${k2 === 'voor' ? 'aan de straatkant' : 'erachter'}`;
      return { ik: 'huis', b: `Een hoekhuis met ${deel1} en ${deel2}`, s: `Zo ziet SunArc het met de straat aan de ${st.straat}kant. Klopt dit?`, knoppen: [['Aanpassen', 'aanpassen', false], ['Ja', 'ja', true]] };
    }
    if (st.tab === 'erf' && 7.0 + st.uitbouwD > 9.8 && !st.terrasMee && !st.erfZo) {
      return { fout: true, ik: 'terras', b: `Je huis is achter ${nl(st.uitbouwD - 2.8)} m dieper geworden`, s: 'Het terras ligt nu deels onder de uitbouw. Er is niets weggehaald.', knoppen: [['Laat zo', 'erfzo', false], ['Terras opschuiven', 'terras', true]] };
    }
    return null;
  }
  function vraag() {
    const v = vraagVan();
    const box = $('vraag');
    if (!v) { box.hidden = true; return; }
    box.hidden = false;
    box.className = `ho-vraag${v.fout ? ' fout' : ''}`;
    box.innerHTML = `<span class="hb-ik">${ik(v.ik)}</span><span class="hb-tekst"><b>${esc(v.b)}</b><span>${esc(v.s)}</span></span><span class="hb-knoppen">${v.knoppen.map(([t, doe, hoofd]) => `<button type="button" data-doe="${doe}"${hoofd ? ' class="hb-hoofd"' : ''}>${esc(t)}</button>`).join('')}</span>`;
  }

  /* ---------------------------------------------------------- de kop */

  const TABS = {
    kaart: [['vorm', 'Vorm'], ['dak', 'Dak'], ['kamers', 'Etages en kamers'], ['erf', 'Erf'], ['apparaten', 'Apparaten']],
    standaard: [['huis', 'Huis'], ['kamers', 'Etages en kamers'], ['apparaten', 'Apparaten']],
  };
  const MANIER = { kaart: ['Van de kaart', 'kaarten'], zelf: ['Zelf tekenen', 'kamers'], standaard: ['Standaardhuis', 'huis3d'] };
  function kop() {
    const seg = $('tabs');
    seg.classList.toggle('drie', st.manier === 'standaard');
    seg.innerHTML = TABS[st.manier].map(([id, t]) => `<button type="button" data-doe="tab:${id}" aria-pressed="${st.tab === id && !st.bekijk}">${TEL ? t.replace('Etages en kamers', 'Etages en<br>kamers') : t}</button>`).join('');
    const [naam, icoon] = MANIER[st.manier];
    $('begin').innerHTML = `${ik(icoon)}${naam}<i>▾</i>`;
    $('bekijk').classList.toggle('aan', st.bekijk);
  }

  /* --------------------------------------------------- etages en daken */

  function links() {
    const box = $('links');
    const tab = st.tab;
    let o = '';
    const etages = (metErf, erbij) => {
      if (TEL) {
        o = ETAGES.map(([id, , kort]) => `<button type="button" data-doe="etage:${id}" class="${st.etage === id && !st.opErf ? 'aan' : ''}">${kort}</button>`).join('');
        if (metErf) o += `<button type="button" data-doe="etage:erf" class="${st.opErf ? 'aan' : ''}">Erf</button>`;
        if (erbij) o += '<button type="button" class="erbij" aria-label="Etage erbij">+</button>';
        return;
      }
      o = `<div class="ht-stapel"><div class="ht-dak" aria-hidden="true"></div>${ETAGES.map(([id, naam]) => `<button type="button" data-doe="etage:${id}" class="ht-laag${st.etage === id && !st.opErf ? ' aan' : ''}"><b>${naam}</b><small>${telEtage(id).ruimtes} ruimtes</small></button>`).join('')}<div class="ht-grond" aria-hidden="true"></div></div>`;
      if (metErf) o += `<button type="button" data-doe="etage:erf" class="ht-laag buiten${st.opErf ? ' aan' : ''}"><b>Erf</b><small>${BUITEN.length} delen</small></button>`;
      if (erbij) o += '<button type="button" class="ho-erbij">+ Etage erbij</button>';
    };
    if (st.manier === 'standaard') {
      if (tab !== 'huis') etages(false, tab === 'kamers');
    } else if (tab === 'vorm') etages(false, false);
    else if (tab === 'kamers') etages(false, true);
    else if (tab === 'apparaten') etages(true, false);
    else if (tab === 'dak') {
      const daken = gebouwen().map((g) => [gebouwNaam(g), g.dak]).concat([['Onder het dak', 'Vliering']]);
      o = TEL
        ? daken.slice(0, 3).map(([n], i) => `<button type="button" class="${i === 0 ? 'aan' : ''}">${n}</button>`).join('')
        : `<div class="ho-daken">${daken.map(([n, s], i) => `<button type="button" class="${i === 0 ? 'aan' : ''}">${n}<small>${s}</small></button>`).join('')}</div>`;
    } else if (TEL) o = '';
    box.innerHTML = o;
  }

  /* ------------------------------------------------------------ het blad */

  const rij = (o) => `<button type="button" class="ht-rij${o.kl ? ` ${o.kl}` : ''}"${o.doe ? ` data-doe="${o.doe}"` : ''}><span class="ik">${ik(o.ik)}</span><span class="t"><b>${esc(o.b)}${o.tag ? `<span class="tag">${o.tag}</span>` : ''}</b>${o.s ? `<small>${esc(o.s)}</small>` : ''}</span>${o.em != null ? `<em${o.emKl ? ` class="${o.emKl}"` : ''}>${o.em}</em>` : ''}</button>`;
  function soortMini(soort) {
    const huis = (x, w, eigen) => `<path d="M${x} 30V16l${w / 2} -9l${w / 2} 9v14z" fill="${eigen ? 'rgb(111 211 255 / 0.35)' : 'rgb(255 255 255 / 0.1)'}" stroke="${eigen ? '#6fd3ff' : 'rgb(255 255 255 / 0.35)'}" stroke-width="1.6" stroke-linejoin="round"/>`;
    let s = '';
    if (soort === 'vrijstaand') s = huis(18, 26, true);
    if (soort === 'tweekap') s = huis(12, 20, true) + huis(32, 20, false);
    if (soort === 'hoek') s = huis(4, 18, true) + huis(22, 18, false) + huis(40, 18, false);
    if (soort === 'rij') s = huis(4, 18, false) + huis(22, 18, true) + huis(40, 18, false);
    if (soort === 'appartement') {
      s = '<rect x="16" y="4" width="32" height="26" rx="2" fill="rgb(255 255 255 / 0.1)" stroke="rgb(255 255 255 / 0.35)" stroke-width="1.6"/>';
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) s += `<rect x="${20 + c * 9}" y="${7 + r * 7.5}" width="5" height="4.5" rx="1" fill="${r === 1 && c === 1 ? '#6fd3ff' : 'rgb(255 255 255 / 0.25)'}"/>`;
    }
    return `<svg viewBox="0 0 64 34" width="${TEL ? 50 : 46}" height="${TEL ? 27 : 25}" aria-hidden="true">${s}<line x1="2" x2="62" y1="31" y2="31" stroke="rgb(110 231 183 / 0.5)" stroke-width="1.5"/></svg>`;
  }
  const SOORTEN = [['vrijstaand', 'Vrij&shy;staand'], ['tweekap', '2-onder-1-kap'], ['hoek', 'Hoek&shy;huis'], ['rij', 'Tussen&shy;woning'], ['appartement', 'Apparte&shy;ment']];
  const soorten = () => `<div class="ho-soorten">${SOORTEN.map(([id, n]) => `<button type="button" class="ho-soort${id === 'hoek' ? ' aan' : ''}">${soortMini(id)}<b>${n}</b></button>`).join('')}</div>`;

  /** Een kant van de straat: het huis van boven (noord boven) met de straat aan die kant. */
  function kantMini(k) {
    const w = 64;
    const h = 46;
    const weg = { noord: `<rect x="4" y="2" width="56" height="6" rx="2" fill="rgb(255 255 255 / 0.3)"/>`, zuid: `<rect x="4" y="38" width="56" height="6" rx="2" fill="rgb(255 255 255 / 0.3)"/>`, west: `<rect x="2" y="4" width="6" height="38" rx="2" fill="rgb(255 255 255 / 0.3)"/>`, oost: `<rect x="56" y="4" width="6" height="38" rx="2" fill="rgb(255 255 255 / 0.3)"/>` }[k];
    // Noord boven: x = y van het huis (oost), y = x van het huis (zuid).
    const s = 2.6;
    const R = (r) => `x="${(14 + r.y * s).toFixed(1)}" y="${(14 + r.x * s).toFixed(1)}" width="${(r.d * s).toFixed(1)}" height="${(r.w * s).toFixed(1)}"`;
    const buur = `<rect x="${14}" y="${14 - 3 * s}" width="${7.4 * s}" height="${3 * s}" fill="none" stroke="rgb(255 255 255 / 0.25)" stroke-dasharray="2 2"/>`;
    const g = gebouwen().map((x) => `<rect ${R({ ...x, d: x.id === 'laag2' ? 2.8 : x.d })} fill="${x.id === 'huis' ? 'rgb(111 211 255 / 0.35)' : 'rgb(255 255 255 / 0.1)'}" stroke="${x.id === 'huis' ? '#6fd3ff' : 'rgb(255 255 255 / 0.4)'}" stroke-width="1.2"/>`).join('');
    const muur = `<line x1="14" x2="${14 + 7 * s}" y1="14" y2="14" stroke="#ffb07a" stroke-width="2.5" stroke-dasharray="2 2"/>`;
    return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${weg}${buur}${g}${muur}</svg>`;
  }

  function blad() {
    const b = $('blad');
    let o = '';
    if (st.manier === 'standaard') o = bladStandaard();
    else if (st.bekijk) o = `<header><h3>Bekijken</h3><span>alleen kijken</span></header><p class="ht-zin">Draai met je vinger. Kies links een etage, of het erf. Wijzigen doe je in de tabs.</p>`;
    else if (st.tab === 'vorm') o = st.muur ? bladMuur() : st.gebouw ? bladGebouw() : !st.straat ? bladStraat() : bladVorm();
    else if (st.tab === 'dak') o = bladDak();
    else if (st.tab === 'kamers') o = bladKamers();
    else if (st.tab === 'erf') o = bladErf();
    else if (st.tab === 'apparaten') o = bladApparaten();
    b.innerHTML = o;
  }

  function bladStraat() {
    return `<header><h3>Waar is de straat?</h3><span>nog niet bekend</span></header>
      <p class="ht-zin">Tik op de kant waar je voordeur naar de straat kijkt. Dat kan hier of in de tekening.</p>
      <div class="ho-kanten">${KOMPAS.map((k) => `<button type="button" class="ho-kant" data-doe="kant:${k}">${kantMini(k)}<b>${k[0].toUpperCase()}${k.slice(1)}</b>${k === 'noord' ? '<small class="buur">daar staat een buurhuis</small>' : '<small>&nbsp;</small>'}</button>`).join('')}</div>
      <h4>De kaart</h4>
      ${rij({ ik: 'kaarten', b: 'Opnieuw proberen', s: 'OpenStreetMap gaf geen antwoord', em: '›', kl: 'mist', doe: 'opnieuw' })}
      ${rij({ ik: 'huis', b: 'Muur tegen de buren', s: 'noordmuur · gemeten', em: '7,0 m' })}
      <p class="ht-voet">Zolang de straat niet bekend is, noemt SunArc geen garage, voor of achter. De muur met de buren is gemeten met de 3D-kaart en blijft dezelfde muur.</p>`;
  }

  function bladVorm() {
    const gs = gebouwen();
    const gedeeld = MUREN.filter((m) => st.gedeeld[m.id]);
    return `<header><h3>Vorm</h3><span>3D-kaart</span></header>
      <h4>Wat voor huis</h4>${soorten()}
      <h4>De straat</h4>
      ${rij({ ik: 'oprit', b: `${st.straat[0].toUpperCase()}${st.straat.slice(1)}kant`, s: 'door jou gekozen', em: 'Wijzig ›', doe: 'wijzig-straat' })}
      <h4>Gebouwen</h4>
      ${gs.map((g) => rij({ ik: g.id === 'huis' ? 'huis' : soortVan(g.id) === 'garage' ? 'garage' : 'kamer', b: gebouwNaam(g), s: g.id === 'huis' ? '2 etages en een vliering' : !st.bevestigd && !st.soort[g.id] ? 'voorstel van de kaart' : 'van de kaart', em: maat(g.w, g.d), doe: g.id === 'huis' ? '' : `gebouw:${g.id}` })).join('')}
      <h4>Tegen de buren</h4>
      ${gedeeld.length ? gedeeld.map((m) => rij({ ik: 'huis', b: muurNaam(m), s: 'gemeten met de 3D-kaart', em: `${nl(lengte(m))} m`, doe: `muur:${m.id}` })).join('') : rij({ ik: 'huis', b: 'Geen muur tegen de buren', s: 'tik op een muur om dat te veranderen', em: '' })}
      <p class="ht-voet">Tik in de tekening op een muur of gebouw om het aan te passen.</p>`;
  }

  function bladMuur() {
    const m = MUREN.find((x) => x.id === st.muur);
    const gedeeld = !!st.gedeeld[m.id];
    const voor = st.straat && kantVan(st.straat, m.kompas) === 'voor';
    return `<header><h3>${esc(muurNaam(m))}</h3><span>${nl(lengte(m))} m</span></header>
      <div class="ht-twee twee"><button type="button" class="ht-klein${!gedeeld ? ' aan' : ''}" data-doe="gedeeld:nee">Van mij alleen</button><button type="button" class="ht-klein${gedeeld ? ' aan' : ''}" data-doe="gedeeld:ja">Gedeeld met de buren</button></div>
      <p class="ht-zin">${gedeeld ? (m.id === 'links' ? 'Gemeten met de 3D-kaart: hier staat het buurhuis tegen.' : 'Door jou gekozen.') + ' Hier komt geen raam of deur, en er gaat minder warmte door weg.' : 'Een buitenmuur. Hier kunnen ramen en deuren komen.'}</p>
      ${voor && gedeeld ? '<p class="ho-let">Dit is de kant van de straat. Kijk of de straat goed staat.</p>' : ''}
      ${gedeeld ? `<h4>Welk deel</h4><div class="ht-twee twee"><button type="button" class="ht-klein${!st.deel ? ' aan' : ''}" data-doe="deel:nee">De hele muur</button><button type="button" class="ht-klein${st.deel ? ' aan' : ''}" data-doe="deel:ja">Een deel</button></div>${st.deel ? '<p class="ht-zin">Sleep de stippen naar waar het buurhuis begint en ophoudt.</p>' : ''}` : ''}
      <div class="ht-onder"><p class="ht-voet">Links en rechts volgen uit de straat. Kies je later een andere straat, dan blijft dit dezelfde muur.</p><div class="ht-knoppen"><button type="button" class="knop" data-doe="klaar">Klaar</button></div></div>`;
  }

  function bladGebouw() {
    const g = gebouwen().find((x) => x.id === st.gebouw);
    const soort = soortVan(g.id);
    const wasUitbouw = st.stand === 'gebouw';
    return `<header><h3>${gebouwNaam(g)}</h3><span>${maat(g.w, g.d)}</span></header>
      <h4>Soort</h4>
      <div class="ht-twee vier">${['garage', 'uitbouw', 'schuur', 'carport'].map((s) => `<button type="button" class="ht-klein${soort === s ? ' aan' : ''}" data-doe="soort:${s}">${SOORT_NAAM[s]}</button>`).join('')}</div>
      ${wasUitbouw && soort === 'uitbouw' ? '<p class="ho-let">Staat naast het huis, dus misschien een garage. Kies een andere soort: wat erin getekend is, blijft staan.</p>' : ''}
      ${wasUitbouw && soort === 'garage' ? '<p class="ht-zin">Was een uitbouw. De ruimte Garage en de deur naar de bijkeuken blijven staan.</p>' : ''}
      <h4>Maat</h4>
      <div class="ht-stapper"><span>Breed</span><button type="button">−</button><b>${nl(g.w)} m</b><button type="button">+</button></div>
      <div class="ht-stapper"><span>Diep</span><button type="button">−</button><b>${nl(g.d)} m</b><button type="button">+</button></div>
      ${rij({ ik: 'kaarten', b: 'Maat van de kaart', s: 'van de 3D-kaart', em: maat(3.0, 6.0) })}
      <button type="button" class="ht-rij"><span class="ik">${ik('huis')}</span><span class="t"><b>Vast aan het huis</b><small>schuift mee met het huis</small></span><span class="ho-schak aan"></span></button>
      ${rij({ ik: 'kamers', b: 'Splitsen of samenvoegen', s: 'komt na januari', kl: 'later', em: '' })}
      <div class="ht-onder"><div class="ht-knoppen"><button type="button" class="knop" data-doe="klaar">Klaar</button></div></div>`;
  }

  function bladDak() {
    return `<header><h3>Dak</h3><span>3 daken</span></header>
      ${gebouwen().map((g) => rij({ ik: g.id === 'huis' ? 'dak' : soortVan(g.id) === 'garage' ? 'garage' : 'dak', b: `${gebouwNaam(g)}: ${g.dak}`, s: g.hoogte, em: '›' })).join('')}
      <h4>Onder het dak</h4>
      <div class="ht-twee drie"><button type="button" class="ht-klein">Zolder</button><button type="button" class="ht-klein aan">Vliering</button><button type="button" class="ht-klein">Niets</button></div>
      <p class="ht-voet">Elk dak staat hier, ook dat van de garage en de uitbouw. Een zolder of vliering kies je alleen hier.</p>`;
  }

  function bladKamers() {
    const e = st.etage;
    const t = telEtage(e);
    const isBoven = e === 'e1';
    const ruimtes = RUIMTES[e];
    const thuis = st.stand === 'thuis';
    const zonder = KAMERS.filter((k) => !k.vak);
    let o = `<header><h3>${etageNaam(e)}</h3><span>${meer(t.ruimtes, 'ruimte', 'ruimtes')}</span></header>`;
    if (thuis) o += `${rij({ ik: 'thuis', b: 'Thuis toont dit huis', s: `${zonder.length} kamers eronder, zonder vak`, em: 'Bekijk ›', kl: 'mist', doe: 'thuis' })}`;
    o += `<h4>Etage</h4>
      ${rij({ ik: 'naam', b: 'Naam', s: etageNaam(e), em: '›' })}
      ${isBoven ? `${rij({ ik: 'etages', b: 'Plek', s: 'boven de begane grond', em: '' })}<div class="ht-twee twee"><button type="button" class="ht-klein">Een etage erboven</button><button type="button" class="ht-klein" data-doe="etage-weg">Weghalen</button></div>` : '<p class="ht-zin">De begane grond blijft onderaan en kan niet weg.</p>'}
      <h4>Ruimtes</h4>`;
    const lijst = ruimtes.filter((r) => !r.trap || isBoven).slice(0, thuis ? 5 : 6);
    o += lijst.map((r) => {
      if (thuis && r.los) return rij({ ik: r.ik, b: r.naam, s: 'Wat is dit? Het Washok?', em: 'Koppel ›', kl: 'mist' });
      const k = KAMERS.find((x) => x.naam === r.naam);
      return rij({ ik: r.ik, b: r.naam, s: k ? `kamer · ${k.t}` : r.ik === 'garage' ? 'gebouw, maat bij Vorm' : 'zelf getekend', em: maat(r.w, r.d) });
    }).join('');
    if (lijst.length < ruimtes.length) o += `<p class="ht-voet">en nog ${meer(ruimtes.length - lijst.length, 'ruimte', 'ruimtes')}</p>`;
    if (!thuis) o += '<p class="ht-voet">Tik in de tekening op een ruimte, muur, deur of raam.</p>';
    return o;
  }

  function bladErf() {
    const over = 7.0 + st.uitbouwD - 9.8;
    return `<header><h3>Erf</h3><span>${maat(ERF.w, ERF.d)}</span></header>
      ${rij({ ik: 'tuin', b: 'Erfgrens', s: 'uit het kadaster', em: 'Wijzig ›' })}
      <h4>Delen</h4>
      ${BUITEN.map((b) => {
        if (b.naam === 'Terras' && over > 0 && !st.terrasMee) return rij({ ik: 'terras', b: 'Terras', s: `${nl(over)} m onder de uitbouw`, em: maat(b.w, b.d), kl: 'mist' });
        if (b.naam === 'Achtertuin') return rij({ ik: 'tuin', b: b.naam, s: 'met het terras erin', em: maat(b.w, 22.0 - (7.0 + st.uitbouwD)) });
        return rij({ ik: b.soort === 'schuur' ? 'schuur' : b.soort, b: b.naam, s: b.soort === 'schuur' ? 'gebouw, maat bij Vorm' : '', em: maat(b.w, b.d) });
      }).join('')}
      <p class="ht-voet">Wat buiten de erfgrens valt, blijft bewaard tot je kiest.</p>`;
  }

  function bladApparaten() {
    const e = st.opErf ? 'erf' : st.etage;
    const lijst = APPARATEN.filter((a) => a.e === e);
    return `<header><h3>Apparaten</h3><span>${st.opErf ? 'Erf' : etageNaam(e)}</span></header>
      ${lijst.map((a) => rij({ ik: a.ik, b: a.naam, s: a.kamer, em: '›' })).join('')}
      <p class="ht-voet">Sleep een apparaat naar zijn plek. De kamer blijft gelijk als je het verschuift.</p>`;
  }

  function bladStandaard() {
    if (st.tab === 'huis') {
      return `<header><h3>Huis</h3><span>Standaardhuis</span></header>
        <h4>Wat voor huis</h4>${soorten()}
        <h4>Dak</h4>
        <div class="ht-twee drie"><button type="button" class="ht-klein aan">Zadeldak</button><button type="button" class="ht-klein">Plat</button><button type="button" class="ht-klein">Schuin</button></div>
        <h4>Rond het huis</h4>
        ${[['garage', 'Garage', true], ['tuin', 'Tuin', true], ['schuur', 'Schuur', false], ['carport', 'Carport', false]].map(([i, n, aan]) => `<button type="button" class="ht-rij"><span class="ik">${ik(i)}</span><span class="t"><b>${n}</b></span><span class="ho-schak${aan ? ' aan' : ''}"></span></button>`).join('')}
        <p class="ht-voet">Je tekening van de kaart blijft bewaard. Kies bovenaan Van de kaart om terug te gaan.</p>`;
    }
    if (st.tab === 'kamers') {
      const e = st.etage;
      const namen = e === 'bg' ? ['Woonkamer', 'Keuken', 'Washok'] : ['Slaapkamer voor', 'Slaapkamer achter', 'Hobbykamer'];
      return `<header><h3>${etageNaam(e)}</h3><span>3 kamers</span></header>
        ${namen.map((n) => { const k = KAMERS.find((x) => x.naam === n); return rij({ ik: n.startsWith('Slaap') ? 'slaapkamer' : n === 'Washok' ? 'witgoed' : n.toLowerCase(), b: n, s: `kamer · ${k.t}`, em: '›' }); }).join('')}
        <p class="ht-voet">Bij het Standaardhuis teken je niets: elke kamer is een vak op zijn etage. De volgorde sleep je.</p>`;
    }
    return bladApparaten();
  }

  /* ---------------------------------------------------- de laag erover */

  function laag() {
    const box = $('laag');
    if (!st.laag) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.classList.toggle('tel-laag', TEL);
    const sluit = '<button type="button" class="sluit" data-doe="sluit" aria-label="Sluiten">×</button>';
    let o = '';
    if (st.laag === 'beginnen') o = laagBeginnen();
    if (st.laag === 'wissel') o = laagWissel();
    if (st.laag === 'etage-weg') o = laagEtageWeg();
    if (st.laag === 'versies') o = laagVersies();
    if (st.laag === 'zetterug') o = laagZetTerug();
    if (st.laag === 'proef') o = laagProef();
    if (st.laag === 'verwijder') o = laagVerwijder();
    box.innerHTML = `<div class="ho-kaart" role="dialog">${sluit}${o}</div>`;
  }
  const w = TEL ? 84 : 140;
  const h = TEL ? 70 : 88;

  function laagBeginnen() {
    const m = [
      ['kaart', 'Van de kaart', 'Je echte huis, zoals de 3D-kaart het vindt. Je past alles aan.', 'In gebruik · 3D-kaart', mini(w, h, 'kamers')],
      ['zelf', 'Zelf tekenen', 'Een leeg vel of een kopie van de kaartvorm. Er gaat niets naar een kaartdienst.', 'Nog niet begonnen', mini(w, h, 'leeg')],
      ['standaard', 'Standaardhuis', 'Een getekend huis dat past bij je soort woning. Geen kaart, niets tekenen.', 'Nog niet gekozen', mini(w, h, 'standaard')],
    ];
    return `<h2>Hoe wil je beginnen?</h2>
      <p>Je kunt altijd wisselen. Elke manier wordt apart bewaard, ook na een herstart of update.</p>
      <div class="ho-manieren">${m.map(([id, n, z, s, plaat]) => `<button type="button" class="ho-manier${st.manier === id ? ' aan' : ''}" data-doe="manier:${id}"><span class="plaat">${plaat}</span><b>${n}</b><span>${z}</span><small class="${st.manier === id ? 'nu' : ''}">${s}</small></button>`).join('')}</div>
      <h3>Je huis</h3>
      <div class="ho-rijen">
        ${rij({ ik: 'klok', b: 'Bewaarde versies', s: '5, de laatste vandaag om 14:32', em: '›', doe: 'versies' })}
        ${rij({ ik: 'terug', b: 'Opnieuw beginnen met je huis', s: 'alleen de tekening; kamers en klimaat blijven', em: '›', doe: 'versies' })}
      </div>`;
  }

  function laagWissel() {
    const naar = st.kopie ? 'Kopie van de kaartvorm' : 'Leeg vel';
    return `<h2>Naar Zelf tekenen?</h2>
      <div class="ho-voor-na"><div>${mini(w, h, 'kamers')}<b>Van de kaart</b><small>nu in gebruik</small></div><i>›</i><div>${mini(w, h, st.kopie ? 'kamers' : 'leeg')}<b>Zelf tekenen</b><small>${naar}</small></div></div>
      <div class="ht-twee twee"><button type="button" class="ht-klein${st.kopie ? ' aan' : ''}" data-doe="kopie:ja">Kopie van de kaartvorm</button><button type="button" class="ht-klein${!st.kopie ? ' aan' : ''}" data-doe="kopie:nee">Leeg vel</button></div>
      <div class="ho-twee">
        <div><h3>Wat verandert</h3><ul class="ho-lijst anders"><li>Thuis toont je zelf getekende huis.</li><li>${st.kopie ? 'Een nieuwe kaart past deze kopie niet meer aan.' : 'Je begint met een leeg vel op ruitjes.'}</li></ul></div>
        <div><h3>Wat bewaard blijft</h3><ul class="ho-lijst"><li><b>Van de kaart</b>, met ${TEL_.ruimtes} ruimtes, ${TEL_.buiten} delen buiten, ${TEL_.openingen} deuren en ramen en ${TEL_.plekken} plekken van apparaten. Terug kan altijd.</li><li>Kamers, klimaat, panelen en metingen veranderen niet.</li></ul></div>
      </div>
      <p class="ho-noot">Schets: in december komt deze vraag al bij elke andere bron (3D-kaart, Plattegrond). De vorige blijft bewaard op schijf.</p>
      <div class="ho-knoppen"><button type="button" data-doe="sluit">Niet wisselen</button><button type="button" class="hoofd" data-doe="sluit">Wissel</button></div>`;
  }

  function laagEtageWeg() {
    const e = 'e1';
    const t = telEtage(e);
    const kamers = RUIMTES[e].filter((r) => r.kamer).map((r) => r.naam);
    return `<h2>1e verdieping weghalen?</h2>
      <div class="ho-twee">
        <div><h3>Dit gaat weg uit de tekening</h3><ul class="ho-lijst weg"><li><b>${meer(t.ruimtes, 'ruimte', 'ruimtes')}:</b> ${RUIMTES[e].map((r) => r.naam).join(', ')}</li><li><b>${meer(t.deuren, 'deur', 'deuren')} en ${meer(t.ramen, 'raam', 'ramen')}</b></li><li><b>het trapgat</b> in de overloop</li><li><b>${meer(t.plekken, 'plek', 'plekken')}</b> van apparaten</li></ul></div>
        <div><h3>Dit blijft</h3><ul class="ho-lijst"><li>De kamers <b>${kamers.join('</b> en <b>')}</b>, met hun klimaat en apparaten. Ze krijgen daarna geen vak.</li><li>De apparaten blijven bij hun kamer.</li></ul></div>
      </div>
      <p>Eerst bewaart SunArc een versie van je huis. Lukt dat niet, dan gaat er niets weg.</p>
      <div class="ho-knoppen"><button type="button" data-doe="sluit">Laten staan</button><button type="button" class="rood" data-doe="sluit">Weghalen</button></div>`;
  }

  const VERSIES = [
    ['vandaag 14:32', 'voor het wisselen naar het Standaardhuis', 11, 5],
    ['gisteren 21:10', 'voor Kijk wat de kaarten vinden', 11, 5],
    ['26 nov 19:44', 'voor een andere erfgrens', 11, 4],
    ['22 nov 16:20', 'voor een etage weghalen', 9, 4],
    ['18 nov 11:02', 'voor een uitbouw weghalen', 9, 0],
  ];
  function laagVersies() {
    const v = VERSIES[st.versie];
    const WIS = [['etage', 'Deze etage'], ['erf', 'Het erf'], ['vorm', 'Vorm en dak'], ['alles', 'De hele tekening']];
    const bg = telEtage('bg');
    const weg = {
      etage: [`${meer(bg.ruimtes, 'ruimte', 'ruimtes')} van de begane grond`, `${bg.deuren + bg.ramen} deuren en ramen`, `${meer(bg.plekken, 'plek', 'plekken')} van apparaten`],
      erf: [`${TEL_.buiten} delen buiten`, `${meer(APPARATEN.filter((a) => a.e === 'erf').length, 'plek', 'plekken')} van een apparaat`],
      vorm: ['de vorm en het dak van 3 gebouwen', 'wat dan niet meer past, blijft apart bewaard'],
      alles: [`${TEL_.ruimtes} ruimtes`, `${TEL_.buiten} delen buiten`, `${TEL_.openingen} deuren en ramen`, `${TEL_.plekken} plekken van apparaten`],
    }[st.wis];
    return `<h2>Versies van je huis</h2>
      <div class="ho-rijen">${rij({ ik: 'kaarten', b: 'Probeer de kaart opnieuw', s: 'een proef naast je huis van nu; er verandert niets tot jij kiest', em: '›', doe: 'proef' })}</div>
      <p>SunArc bewaart een versie voor elke grote wijziging. De laatste vijf blijven staan, ook na een herstart.</p>
      <div class="ho-versies">${VERSIES.map(([wanneer, wat, r, b], i) => `<button type="button" class="ho-versie${st.versie === i ? ' aan' : ''}" data-doe="versie:${i}"><span class="plaat">${mini(TEL ? 64 : 120, TEL ? 50 : 62, r < 11 ? 'vorm' : 'kamers')}</span><b>${wanneer}</b><span>${wat}</span><small>${r} ruimtes · ${b} buiten</small></button>`).join('')}</div>
      <div class="ho-knoppen" style="margin-top:0"><button type="button" class="hoofd" data-doe="zetterug">Zet terug: ${v[0]}</button></div>
      <h3>Opnieuw beginnen met je huis</h3>
      <div class="ho-wat">${WIS.map(([id, n]) => `<button type="button" class="${st.wis === id ? 'aan' : ''}" data-doe="wis:${id}">${n}</button>`).join('')}</div>
      <div class="ho-twee">
        <div><h3>Dit gaat weg</h3><ul class="ho-lijst weg">${weg.map((x) => `<li>${x}</li>`).join('')}</ul></div>
        <div><h3>Dit blijft</h3><ul class="ho-lijst"><li>Kamers en hun klimaat, comfort, panelen, metingen en dagbestanden</li><li>Welk apparaat bij welke kamer hoort</li></ul></div>
      </div>
      <p style="font-size:12.5px;color:var(--gedempt)">Eerst bewaart SunArc een versie. Opnieuw beginnen met de hele app staat apart bij Instellingen.</p>
      <div class="ho-knoppen" style="align-items:center"><button type="button" class="ho-klein-link" style="margin-right:auto;height:auto" data-doe="verwijder">Definitief verwijderen</button><button type="button" data-doe="sluit">Annuleer</button><button type="button" class="rood" data-doe="sluit">Opnieuw beginnen</button></div>`;
  }

  /*
   * Stap 3 (december): terugzetten, de kaart opnieuw proberen en definitief verwijderen.
   * Overal eerst zien wat er verandert; SunArc bewaart vooraf je huis van nu als versie.
   */
  function laagZetTerug() {
    const [wanneer, wat, r, b] = VERSIES[st.versie];
    return `<h2>Terug naar ${wanneer}?</h2>
      <div class="ho-voor-na"><div>${mini(w, h, 'kamers')}<b>Je huis nu</b><small>${TEL_.ruimtes} ruimtes · ${TEL_.buiten} buiten</small></div><i>›</i><div>${mini(w, h, r < 11 ? 'vorm' : 'kamers')}<b>${wanneer}</b><small>${wat}</small></div></div>
      <div class="ho-twee">
        <div><h3>Wat terugkomt</h3><ul class="ho-lijst anders"><li>De vorm, het erf en de tekening van toen: ${r} ruimtes en ${b} delen buiten, met hun deuren, ramen en plekken.</li><li>Thuis toont je huis zoals het toen was.</li></ul></div>
        <div><h3>Wat bewaard blijft</h3><ul class="ho-lijst"><li><b>Je huis van nu</b> wordt eerst een versie. Terug kan dus altijd.</li><li>Kamers, klimaat, panelen en metingen veranderen niet.</li></ul></div>
      </div>
      <div class="ho-knoppen"><button type="button" data-doe="versies">Terug naar de lijst</button><button type="button" class="hoofd" data-doe="sluit">Zet terug</button></div>`;
  }

  const VERSCHILLEN = [
    ['diep', 'Diepte van het huis', '9,9 m', '9,2 m'],
    ['dak', 'Helling van het dak', '45°', '42°'],
    ['tuinhuis', 'Tuinhuis', '3,0 × 3,7 m', '3,2 × 3,7 m'],
  ];
  function laagProef() {
    const over = VERSCHILLEN.filter(([id]) => st.over[id]).length;
    return `<h2>Probeer de kaart opnieuw</h2>
      <p>Een proef met de kaarten van vandaag, gemaakt zoals de eerste keer, met <b>Waar is de straat?</b> erbij. Je huis van nu verandert niet tot jij kiest.</p>
      <div class="ho-voor-na"><div>${mini(w, h, 'kamers')}<b>Je huis nu</b><small>3D-kaart van 29 november</small></div><i>›</i><div>${mini(w, h, 'vorm')}<b>De proef</b><small>3D-kaart van vandaag</small></div></div>
      <h3>Wat anders is</h3>
      <div class="ho-verschillen">${VERSCHILLEN.map(([id, n, nu, proef]) => `<div class="ho-verschil"><span><b>${n}</b><small>nu ${nu} · de proef ${proef}</small></span><span class="ht-twee twee"><button type="button" class="ht-klein${!st.over[id] ? ' aan' : ''}" data-doe="over:${id}:nee">Houden</button><button type="button" class="ht-klein${st.over[id] ? ' aan' : ''}" data-doe="over:${id}:ja">Overnemen</button></span></div>`).join('')}</div>
      <ul class="ho-lijst"><li>Hetzelfde gebleven: de straat, de muur met de buren, de garage en de uitbouw.</li><li>Kamers, deuren, ramen en apparaten blijven altijd van jou. Panelen houden hun richting, helling en vermogen.</li></ul>
      <p style="font-size:12.5px;color:var(--gedempt)">Kies je iets van de proef, dan bewaart SunArc eerst je huis van nu als versie.</p>
      <div class="ho-knoppen ho-drie"><button type="button" data-doe="sluit">Alles laten zoals het is</button><button type="button"${over ? '' : ' disabled'} data-doe="sluit">${over ? `${over} overnemen` : 'Kies wat je overneemt'}</button><button type="button" class="hoofd" data-doe="sluit">De proef gebruiken</button></div>`;
  }

  function laagVerwijder() {
    return `<h2>Je huis definitief verwijderen?</h2>
      <div class="ho-twee">
        <div><h3>Dit gaat weg, voorgoed</h3><ul class="ho-lijst weg"><li><b>De hele tekening:</b> ${TEL_.ruimtes} ruimtes, ${TEL_.buiten} delen buiten, ${TEL_.openingen} deuren en ramen, ${TEL_.plekken} plekken</li><li><b>Alle 5 bewaarde versies</b> en elke proef</li><li>De vorm van elke kaart die SunArc bewaarde</li></ul></div>
        <div><h3>Dit blijft</h3><ul class="ho-lijst"><li>Kamers en hun klimaat, comfort, panelen, laadpaal, energie, bewoners en dagbestanden</li><li>Thuis toont daarna het Standaardhuis</li></ul></div>
      </div>
      <p style="font-size:12.5px;color:var(--gedempt)">Oude back-ups van de hele app en van Home Assistant vallen hier niet onder. Wil je alleen opnieuw beginnen, dan kan dat met een bewaarde versie.</p>
      <div class="ho-knoppen"><button type="button" data-doe="versies">Annuleer</button><button type="button" class="rood" data-doe="${st.zeker ? 'sluit' : 'zeker'}">${st.zeker ? 'Tik nog een keer: verwijderen' : 'Definitief verwijderen'}</button></div>`;
  }

  /* ---------------------------------------------------------- alles */

  function wanneer() {
    const s = STANDEN.find((x) => x[0] === st.stand);
    const tag = $('wanneer');
    if (!tag) return;
    tag.className = `ho-wanneer ${s[1]}`;
    tag.textContent = s[1] === 'dec' ? 'December' : 'Na januari';
    tag.title = s[2];
  }

  function uitleg() {
    const u = $('uitleg');
    if (!u) return;
    const hand = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M12 10.5V9a1.5 1.5 0 0 1 3 0v2"/><path d="M15 11a1.5 1.5 0 0 1 3 0v3.5c0 3.6-2.2 6-5.6 6-2.4 0-3.7-.9-5-2.9L5 14.3c-.6-1 .6-2.2 1.6-1.4L9 15"/></svg>';
    let t = '';
    if (st.manier === 'standaard') t = 'Op Thuis staat nu het Standaardhuis. Wissel bovenaan om je getekende huis terug te zien.';
    else if (st.tab === 'vorm' && !st.straat) t = 'De vorm komt van de 3D-kaart, met het noorden boven. De straat kies je zelf.';
    else if (st.tab === 'vorm') t = 'Tik op een muur of een gebouw. Links en rechts zijn gezien vanaf de straat.';
    else if (st.tab === 'kamers' && st.stand === 'thuis') t = 'Sleep een kamer naar zijn ruimte. Thuis toont dan ook zijn temperatuur op die plek.';
    else if (st.tab === 'kamers') t = 'Tik op een etage om hem te kiezen. Naam, plek en weghalen staan in het blad.';
    else if (st.tab === 'erf') t = 'Sleep de groene rand om het erf groter of kleiner te maken.';
    else if (st.tab === 'dak') t = 'De stippellijn is de nok.';
    else t = 'Sleep een apparaat naar zijn plek.';
    u.innerHTML = `${hand}<span>${t}</span>`;
  }

  function strook() {
    const s = $('strook');
    if (!s) return;
    const zonder = KAMERS.filter((k) => !k.vak);
    if (st.stand !== 'thuis' || st.tab !== 'kamers') { s.hidden = true; return; }
    s.hidden = false;
    s.innerHTML = `<span class="ht-n"><b>${zonder.length}</b><span>kamers zonder vak</span></span>${zonder.map((k) => `<span class="ht-los"><span class="ik">${ik(k.naam === 'Washok' ? 'witgoed' : 'werkkamer')}</span><span class="t"><b>${k.naam}</b><small>${k.t}</small></span></span>`).join('')}`;
  }

  function alles() {
    kop();
    links();
    vraag();
    blad();
    strook();
    uitleg();
    laag();
    wanneer();
    requestAnimationFrame(tekening);
    const sel = $('schets-kies');
    if (sel) sel.value = st.stand;
    history.replaceState(null, '', `#${st.stand}`);
  }

  function doe(actie) {
    const [a, v, v2] = actie.split(':');
    if (a === 'tab') Object.assign(st, { tab: v, bekijk: false, muur: null, gebouw: null, opErf: false, etage: v === 'kamers' && st.stand !== 'thuis' ? st.etage : st.etage });
    else if (a === 'etage') { if (v === 'erf') st.opErf = true; else Object.assign(st, { etage: v, opErf: false }); }
    else if (a === 'kant') { Object.assign(st, { straat: v, soort: {}, bevestigd: false, fout: false, muur: null, gebouw: null }); if (st.stand === 'straat') st.stand = 'voorstel'; }
    else if (a === 'ja') { const s = {}; for (const id of ['laag1', 'laag2']) s[id] = voorstelSoort(id); Object.assign(st, { soort: s, bevestigd: true }); }
    else if (a === 'andere' || a === 'wijzig-straat') Object.assign(st, { straat: null, soort: {}, bevestigd: false, muur: null, gebouw: null });
    else if (a === 'aanpassen') { const s = {}; for (const id of ['laag1', 'laag2']) s[id] = voorstelSoort(id); Object.assign(st, { soort: s, bevestigd: true, gebouw: 'laag1' }); }
    else if (a === 'opnieuw') st.fout = true;
    else if (a === 'muur') Object.assign(st, { muur: v, gebouw: null });
    else if (a === 'gebouw') Object.assign(st, { gebouw: v, muur: null });
    else if (a === 'klaar') Object.assign(st, { gebouw: null, muur: null });
    else if (a === 'gedeeld') st.gedeeld = { ...st.gedeeld, [st.muur]: v === 'ja' };
    else if (a === 'deel') st.deel = v === 'ja';
    else if (a === 'soort') st.soort = { ...st.soort, [st.gebouw]: v };
    else if (a === 'erfzo') st.erfZo = true;
    else if (a === 'terras') st.terrasMee = true;
    else if (a === 'sluit') st.laag = null;
    else if (a === 'begin') st.laag = 'beginnen';
    else if (a === 'versies') st.laag = 'versies';
    else if (a === 'versie') st.versie = +v;
    else if (a === 'zetterug') st.laag = 'zetterug';
    else if (a === 'proef') st.laag = 'proef';
    else if (a === 'verwijder') Object.assign(st, { laag: 'verwijder', zeker: false });
    else if (a === 'zeker') st.zeker = true;
    else if (a === 'over') st.over = { ...st.over, [v]: v2 === 'ja' };
    else if (a === 'wis') st.wis = v;
    else if (a === 'kopie') st.kopie = v === 'ja';
    else if (a === 'etage-weg') st.laag = 'etage-weg';
    else if (a === 'bekijk') st.bekijk = !st.bekijk;
    else if (a === 'thuis') { location.href = TEL ? 'Tel-Thuis-Half.html' : 'Wand-Thuis-Half.html'; return; }
    else if (a === 'manier') {
      if (v === 'zelf') st.laag = 'wissel';
      else if (v === 'standaard') { zet('standaard'); }
      else { Object.assign(st, { manier: 'kaart', tab: 'vorm', laag: null }); }
    }
    alles();
  }

  function schets() {
    const box = document.createElement('div');
    box.className = 'ho-schets';
    box.innerHTML = `<select id="schets-kies" aria-label="Stand van de schets">${STANDEN.map(([id, , , naam], i) => `<option value="${id}">${i + 1}. ${naam}</option>`).join('')}</select><span class="ho-schets-r2"><span class="ho-wanneer" id="wanneer"></span><button type="button" data-stap="-1" aria-label="Vorige stand">‹</button><button type="button" data-stap="1" aria-label="Volgende stand">›</button></span>`;
    (TEL ? document.querySelector('.tel') : document.body).appendChild(box);
    box.querySelector('select').addEventListener('change', (e) => { zet(e.target.value); alles(); });
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-stap]');
      if (!b) return;
      const i = STANDEN.findIndex((x) => x[0] === st.stand);
      const n = (i + +b.dataset.stap + STANDEN.length) % STANDEN.length;
      zet(STANDEN[n][0]);
      alles();
    });
  }

  function start() {
    const h = location.hash.slice(1);
    zet(STANDEN.some((x) => x[0] === h) ? h : 'straat');
    document.addEventListener('click', (e) => {
      const t = e.target.closest('[data-doe]');
      if (!t || !t.dataset.doe) return;
      if (e.target.closest('.ho-schets')) return;
      doe(t.dataset.doe);
    });
    $('begin').addEventListener('click', () => doe('begin'));
    $('bekijk').addEventListener('click', () => doe('bekijk'));
    $('versies-knop')?.addEventListener('click', () => doe('versies'));
    $('laag').addEventListener('click', (e) => { if (e.target === $('laag')) doe('sluit'); });
    window.addEventListener('resize', () => requestAnimationFrame(tekening));
    window.addEventListener('hashchange', () => { const n = location.hash.slice(1); if (n !== st.stand && STANDEN.some((x) => x[0] === n)) { zet(n); alles(); } });
    schets();
    alles();
  }

  global.huisOpnieuw = { start };
})(window);
