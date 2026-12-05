/*
 * Je huis na de tekentafel (schets, 4 december 2026). Wat er na Ricardo's
 * lijst van 4 december overblijft: overal hetzelfde gebaar. Je tekent een
 * vak, tikt het aan en zegt bij Wat is dit? welke ruimte het is (uit Home
 * Assistant of een eigen naam). Bij Vorm hoort het bij het huis, bij Erf bij
 * buiten. Bij Etages en kamers kies je ook Kamer of Zone; bij een zone tik je
 * de muren waar een stippellijn komt.
 *
 * Weg uit Je huis: Een gebouw erbij, de soort-knoppen, Bestaat niet meer, de
 * lijst Weggehaald, Versies, de proef, Opnieuw beginnen met vier keuzes, de
 * plus- en minknoppen bij de maat, Zones tekenen, Muur | Open en een gebied
 * als zone, en de kaartkeuze in het blad. De kaart opnieuw zit op één plek:
 * het menu onder Van de kaart.
 *
 * Erbij op 6 december (de standen "Nieuw: ..."): de kaart geeft één omtrek,
 * met een stippellijn alleen waar het dak lager wordt. In het lage deel teken
 * je zelf een vak (een garage); dat neemt zijn stuk eruit. Een maat die je
 * zelf verandert, krijgt "aangepast", met Terug naar de kaart (of het
 * kadaster bij het erf). Bij Vorm geen kolom met etages.
 *
 * Gescheiden (6 december, de standen "Gescheiden: ..."): Vorm gaat alleen
 * over de buitenkant, met lijnen waar het dak of de hoogte anders is; zonder
 * kaart trek je die lijn zelf. Bij Dak kies je per deel het dak en de hoogte,
 * ook glas (serre) of open zonder muren (carport). Wat erin zit, noem je bij
 * Etages en kamers: een garage is een garage omdat de ruimte zo heet. Wat los
 * staat (schuur, carport) noem je bij Erf. Wat eerder bij Vorm genoemd was,
 * noem je na de update opnieuw.
 *
 * Het huis is verzonnen: een hoekhuis van 6,0 × 6,8 m met de buren links,
 * een garage van 3,1 m rechts, een uitbouw met plat dak achter en een schuur
 * achterin het erf. Alle getallen worden uit deze gegevens geteld.
 *
 * Gedeeld door Wand-Huis-Tekentafel.html en Tel-Huis-Tekentafel.html. De
 * standen staan in STANDEN hieronder (#leeg, #zoekt, ...).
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
  const el = (tag, attrs, inner) => `<${tag} ${Object.entries(attrs).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `${k}="${v}"`).join(' ')}>${inner || ''}</${tag}>`;
  const opp = (v) => v.w * v.d;
  const maat = (v) => `${nl(v.w)} × ${nl(v.d)} m`;

  /* ------------------------------------------------------------ het huis */

  const B = 6.0; // breedte van het huis
  const D = 6.8; // diepte van het huis
  const G = 3.1; // breedte van de garage
  const U = 2.9; // diepte van de uitbouw
  const W = B + G;
  const T = D + U;

  // Vorm: de delen van het gebouw, elk een eigen vak.
  const DELEN = {
    huis: { id: 'huis', naam: 'Huis', x: 0, y: 0, w: B, d: D, ik: 'huis', bron: '3D-kaart, 2 etages' },
    uitbouw: { id: 'uitbouw', naam: 'Uitbouw', x: 0, y: D, w: B, d: U, ik: 'huis', bron: '3D-kaart, plat dak', panelen: 3 },
    garage: { id: 'garage', naam: 'Garage', x: B, y: 0, w: G, d: D, ik: 'garage', bron: '3D-kaart', ha: 3 },
    bijkeuken: { id: 'bijkeuken', naam: 'Bijkeuken', x: B, y: D, w: G, d: U, ik: 'bijkeuken', bron: 'zelf getekend', ha: 2 },
  };

  // Erf: de grens van het kadaster, met de oprit en de schuur.
  const ERF = { x: 0, y: -4.6, w: 10.8, d: 29.4 };
  const OPRIT = { id: 'oprit', naam: 'Oprit', x: B, y: -4.6, w: G, d: 4.6 };
  const SCHUUR_OUD = { x: 0.6, y: T + 1.2, w: 3.0, d: 2.6 };
  const SCHUUR = { id: 'schuur', naam: 'Schuur', x: 0.6, y: 21.4, w: 3.0, d: 2.6 };
  const TERRAS = { id: 'terras', naam: 'Overkapping', x: 0, y: T, w: B, d: 3.2 };

  // De kaart als één omtrek (6 december): de 3D-kaart ziet van boven één
  // gebouw met twee dakhoogtes. Het hoge deel is het huis; de rest, een L om
  // het huis heen, is één laag deel met een plat dak. De stippellijn staat
  // alleen waar het dak lager wordt. In het lage deel teken je zelf.
  const DAK_HOOG = 'dak 5,8 tot 9,1 m';
  const DAK_LAAG = 'plat, 2,8 m';
  const LAAG = [[B, 0], [W, 0], [W, T], [0, T], [0, D], [B, D]];
  const LAAG_OPP = W * T - B * D;
  const GARAGE_NIEUW = { id: 'garage', naam: 'Garage', x: B, y: 0, w: G, d: D };
  const REST = { id: 'uitbouw', naam: 'Uitbouw', x: 0, y: D, w: W, d: U };
  // Aangepast: de uitbouw is na de kaart dieper geworden, en een strook rechts
  // van het erf hoort bij de buren.
  const U_NU = 3.5;
  const ERF_NU = { ...ERF, w: 9.8 };
  // Gescheiden: een losse carport op het erf, en wat Home Assistant heeft voor het lage deel.
  const CARPORT = { id: 'carport', naam: 'Carport', x: 1.0, y: 12.2, w: 3.4, d: 5.2 };
  const HA_LAAG = [['bijkeuken', 'Bijkeuken', 2], ['berging', 'Berging', 0], ['keuken', 'Keuken', 4]];
  const ANDERS_LAAG = ['Garage', 'Aanbouw', 'Washok'];

  // Etages en kamers: de begane grond.
  const KAMERS = [
    { id: 'hal', naam: 'Hal', x: 0, y: 0, w: 1.8, d: 2.8, ik: 'hal' },
    { id: 'toilet', naam: 'Toilet', x: 0, y: 2.8, w: 1.8, d: 1.1, ik: 'toilet' },
    { id: 'trap', naam: 'Trap', x: 0, y: 3.9, w: 1.8, d: D - 3.9, ik: 'trap', trap: true },
    { id: 'woon', naam: 'Woonkamer', x: 1.8, y: 0, w: B - 1.8, d: D, ik: 'woonkamer' },
    { id: 'garage', naam: 'Garage', x: B, y: 0, w: G, d: D, ik: 'garage' },
    { id: 'keuken', naam: 'Keuken', x: 0, y: D, w: B, d: U, ik: 'keuken', nieuw: true },
    { id: 'bijkeuken', naam: 'Bijkeuken', x: B, y: D, w: G, d: U, ik: 'bijkeuken' },
  ];
  const kamer = (id) => KAMERS.find((k) => k.id === id);
  // De binnenmuren. De drie muren van de keuken kun je aantikken.
  const MUREN = [
    { a: [1.8, 0], b: [1.8, D] },
    { a: [0, 2.8], b: [1.8, 2.8] },
    { a: [0, 3.9], b: [1.8, 3.9] },
    { a: [B, 0], b: [B, D], gevel: true },
    { a: [B, D], b: [W, D], gevel: true },
    { id: 'kt', a: [0, D], b: [1.8, D], naar: 'Trap' },
    { id: 'kw', a: [1.8, D], b: [B, D], naar: 'Woonkamer' },
    { id: 'kb', a: [B, D], b: [B, T], naar: 'Bijkeuken' },
  ];
  const OPENINGEN = [
    { s: 'voordeur', a: [0.45, 0], b: [1.35, 0] },
    { s: 'raam', a: [2.5, 0], b: [5.3, 0] },
    { s: 'garagedeur', a: [B + 0.35, 0], b: [W - 0.35, 0] },
    { s: 'pui', a: [0.8, T], b: [4.6, T] },
  ];

  // Apparaten: een lampgroep uit Home Assistant met drie lampen, in twee zones.
  const LAMPEN = [
    { id: 'staand', naam: 'Sfeer staand', soort: 'staand', x: 5.3, y: 0.8, plek: 'Woonkamer' },
    { id: 'wand', naam: 'Sfeer wand', soort: 'wand', x: 5.72, y: 4.4, plek: 'Woonkamer' },
    { id: 'tafel', naam: 'Sfeer tafel', soort: 'plafonniere', x: 4.5, y: 8.3, plek: 'Keuken' },
  ];
  const lamp = (id) => LAMPEN.find((l) => l.id === id);
  const LAMPSOORTEN = [['plafonniere', 'Plafonnière'], ['spot', 'Plafondspot'], ['staand', 'Staande lamp'], ['wand', 'Wandlamp']];
  // Andere apparaten op de begane grond, klein, om de lampen heen.
  const ANDERE = [[2.6, 5.2, 'Nest'], [7.55, 1.3, 'Laadpaal'], [8.5, 7.3, 'Wasmachine']];

  // Ruimtes in Home Assistant die nog geen vak hebben, met hun apparaten.
  const HA_BINNEN = [['keuken', 'Keuken', 4], ['meterkast', 'Meterkast', 2], ['badkamer', 'Badkamer', 3], ['slaapkamer', 'Slaapkamer', 2]];
  const HA_VORM = [['bijkeuken', 'Bijkeuken', 2], ['berging', 'Berging', 0]];
  const HA_BUITEN = [['overkapping', 'Overkapping', 2], ['tuin', 'Tuin', 1]];
  // Andere namen: nooit een naam die al in Home Assistant staat.
  const ANDERS_BINNEN = ['Washok', 'Trapkast', 'Werkkamer', 'Kast'];
  const ANDERS_VORM = ['Serre', 'Carport', 'Aanbouw'];
  const ANDERS_BUITEN = ['Terras', 'Tuinhuis', 'Kas', 'Border'];

  /* ------------------------------------------------------------ de standen */

  const STANDEN = [
    ['leeg', 'Leeg: hoe wil je beginnen', 'vorm'],
    ['zoekt', 'Van de kaart zoekt meteen', 'vorm'],
    ['straat', 'Geen straat: waar is hij?', 'vorm'],
    ['kaart', 'Van de kaart: klaar', 'vorm'],
    ['omtrek', 'Nieuw: de kaart als één omtrek', 'vorm'],
    ['omtrek-garage', 'Nieuw: garage in het lage deel', 'vorm'],
    ['omtrek-klaar', 'Nieuw: het lage deel genoemd', 'vorm'],
    ['aangepast', 'Nieuw: maat aangepast, terug', 'vorm'],
    ['erf-aangepast', 'Nieuw: erf aangepast, terug', 'erf'],
    ['g-vorm', 'Gescheiden: Vorm is alleen de buitenkant', 'vorm'],
    ['g-deel', 'Gescheiden: een deel aangetikt', 'vorm'],
    ['g-knip', 'Gescheiden: zelf tekenen, een lijn trekken', 'vorm'],
    ['g-dak', 'Gescheiden: Dak en hoogte per deel', 'dak'],
    ['g-kamers', 'Gescheiden: het lage deel noemen', 'kamers'],
    ['g-kamers-klaar', 'Gescheiden: garage en bijkeuken erin', 'kamers'],
    ['g-erf', 'Gescheiden: schuur en carport bij Erf', 'erf'],
    ['g-opnieuw', 'Gescheiden: na de update opnieuw noemen', 'kamers'],
    ['vorm-teken', 'Vorm: vak tekenen, Wat is dit?', 'vorm'],
    ['vorm-vak', 'Vorm: verslepen en maat', 'vorm'],
    ['panelen', 'Weghalen met panelen erop', 'vorm'],
    ['erf', 'Erf: de schuur achterin', 'erf'],
    ['erf-teken', 'Erf: Wat is dit? (buiten)', 'erf'],
    ['kamer', 'Kamers: Wat is dit?', 'kamers'],
    ['zone', 'Zone: muren aantikken', 'kamers'],
    ['lampgroep', 'Apparaten: lampgroep in twee zones', 'apparaten'],
    ['lamp', 'Apparaten: soort lamp', 'apparaten'],
    ['menu', 'Menu Van de kaart', 'vorm'],
    ['verwijder', 'Definitief verwijderen', 'vorm'],
    ['omgezet', 'Bestaande tekening omgezet', 'kamers'],
  ];
  let st = {};
  function zet(stand) {
    const tab = STANDEN.find((s) => s[0] === stand)[2];
    st = { stand, tab, kies: null, open: {} };
    if (stand === 'vorm-teken') st.kies = 'nieuw';
    if (stand === 'vorm-vak') st.kies = 'garage';
    if (stand === 'panelen') st.kies = 'uitbouw';
    if (stand === 'erf') st.kies = 'schuur';
    if (stand === 'erf-teken') st.kies = 'nieuw';
    if (stand === 'kamer') st.kies = 'keuken';
    if (stand === 'zone') Object.assign(st, { kies: 'keuken', zone: true, open: { kw: true } });
    if (stand === 'omgezet') Object.assign(st, { zone: true, open: { kw: true } });
    if (stand === 'lampgroep') Object.assign(st, { zone: true, open: { kw: true }, kies: 'groep' });
    if (stand === 'lamp') Object.assign(st, { zone: true, open: { kw: true }, kies: 'tafel', soort: 'plafonniere' });
    if (['g-deel', 'g-dak', 'g-kamers', 'g-opnieuw'].includes(stand)) st.kies = 'laag';
    if (stand === 'g-kamers-klaar') st.kies = 'garage';
    if (stand === 'g-erf') st.kies = 'carport';
  }
  const leeg = () => st.stand === 'leeg' || st.stand === 'zoekt';
  const metBijkeuken = () => !['leeg', 'zoekt', 'straat', 'kaart', 'vorm-teken', 'menu', 'verwijder'].includes(st.stand);

  /* ------------------------------------------------------- de tekening */

  const hoeken = (r) => [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.d], [r.x, r.y + r.d]];
  /** Van meters naar beeldpunten, de straat onderaan. */
  function raam(Wb, Hb, kader, pad) {
    const [x0, y0, x1, y1] = kader;
    const s = Math.min((Wb - pad.l - pad.r) / (x1 - x0), (Hb - pad.t - pad.b) / (y1 - y0));
    const ox = pad.l + (Wb - pad.l - pad.r - (x1 - x0) * s) / 2;
    const oy = pad.t + (Hb - pad.t - pad.b - (y1 - y0) * s) / 2;
    const P = ([x, y]) => [ox + (x - x0) * s, oy + (y1 - y) * s];
    const pts = (l) => l.map(P).map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
    return { P, s, pts, poly: (r) => pts(hoeken(r)), mid: (r) => P([r.x + r.w / 2, r.y + r.d / 2]) };
  }
  const tekst = (x, y, t, o = {}) => el('text', { x: x.toFixed(1), y: y.toFixed(1), 'text-anchor': o.anker || 'middle', 'font-family': 'Figtree', 'font-size': o.size || 13, 'font-weight': o.w || 700, fill: o.fill || '#eef3f7', 'pointer-events': 'none', 'letter-spacing': o.ls || '', 'paint-order': 'stroke', stroke: o.rand || 'none', 'stroke-width': o.rand ? 3 : 0, transform: o.draai || '' }, esc(t));
  const lijn = (a, b, o) => el('line', { x1: a[0].toFixed(1), y1: a[1].toFixed(1), x2: b[0].toFixed(1), y2: b[1].toFixed(1), ...o });
  const DEFS = '<defs><pattern id="tt-trap" width="7" height="7" patternUnits="userSpaceOnUse"><line x1="0" y1="0" x2="7" y2="0" stroke="rgb(255 255 255 / 0.22)" stroke-width="1.4"/></pattern><pattern id="tt-buur" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="rgb(255 176 122 / 0.45)" stroke-width="2"/></pattern><pattern id="tt-ruit" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="rgb(255 255 255 / 0.12)"/></pattern><pattern id="tt-leeg" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="9" stroke="rgb(247 181 72 / 0.28)" stroke-width="1.6"/></pattern><marker id="tt-pijl" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="#6fd3ff"/></marker></defs>';

  function tekening() {
    const svg = $('tekening');
    const box = svg.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const f = leeg() ? tekeningLeeg : st.stand.startsWith('g-') && st.stand !== 'g-erf' ? tekeningGescheiden : st.stand.startsWith('omtrek') || st.stand === 'aangepast' ? tekeningOmtrek : st.stand === 'straat' ? tekeningStraat : st.tab === 'erf' ? tekeningErf : st.tab === 'kamers' || st.tab === 'apparaten' ? tekeningKamers : tekeningVorm;
    svg.innerHTML = DEFS + f(box.width, box.height);
  }

  /** Het geselecteerde vak: hoeken om te slepen, de maat op twee kanten. */
  function grepen(R, r, kleur = '#6fd3ff') {
    const d = [];
    for (const p of hoeken(r).map(R.P)) d.push(`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${TEL ? 6 : 7.5}" fill="#0b1424" stroke="${kleur}" stroke-width="3"/>`);
    const pil = (x, y, t) => {
      const b = t.length * 7.4 + 16;
      return `<g data-doe="maat" style="cursor:pointer"><rect x="${(x - b / 2).toFixed(1)}" y="${(y - 12).toFixed(1)}" width="${b.toFixed(1)}" height="24" rx="12" fill="#0b1424" stroke="${kleur}" stroke-width="1.6"/>${tekst(x, y + 4.5, t, { size: 12.5, fill: kleur })}</g>`;
    };
    const voor = R.P([r.x + r.w / 2, r.y]);
    const rechts = R.P([r.x + r.w, r.y + r.d / 2]);
    d.push(pil(voor[0], voor[1] + 22, `${nl(r.w)} m`));
    d.push(pil(rechts[0] - (TEL ? 24 : 30), rechts[1], `${nl(r.d)} m`));
    return d.join('');
  }
  function straatTekst(R, x, y, onder) {
    const p = R.P([x, y]);
    return tekst(p[0], p[1] + onder, 'STRAAT', { size: 10.5, fill: 'rgb(255 255 255 / 0.35)', ls: 3 });
  }
  function buren(R, y0, y1) {
    const a = R.P([-0.7, y1]);
    const b = R.P([0, y0]);
    const m = R.P([-0.35, (y0 + y1) / 2]);
    return el('rect', { x: a[0].toFixed(1), y: a[1].toFixed(1), width: (b[0] - a[0]).toFixed(1), height: (b[1] - a[1]).toFixed(1), fill: 'url(#tt-buur)' }) +
      tekst(m[0] - 10, m[1], 'BUREN', { size: 9.5, fill: '#ffb07a', ls: 2, draai: `rotate(-90 ${(m[0] - 10).toFixed(1)} ${m[1].toFixed(1)})` });
  }

  /* --- Leeg: nog niets, of de kaart zoekt */
  function tekeningLeeg(Wb, Hb) {
    const d = [`<rect x="0" y="0" width="${Wb}" height="${Hb}" fill="url(#tt-ruit)"/>`];
    const cx = Wb / 2;
    const cy = Hb / 2 - 10;
    if (st.stand === 'zoekt') {
      for (const v of [0, 0.7, 1.4]) d.push(`<circle class="tt-puls" style="animation-delay:${v}s" cx="${cx}" cy="${cy}" r="${TEL ? 120 : 190}" fill="none" stroke="#6fd3ff" stroke-width="2"/>`);
      d.push(`<circle cx="${cx}" cy="${cy}" r="9" fill="#6fd3ff"/>`);
      d.push(tekst(cx, cy + 40, 'Je huis zoeken op de kaart', { size: 15, fill: '#b8c4cf' }));
    } else {
      d.push(tekst(cx, cy, 'Nog niets getekend', { size: 16, fill: 'rgb(238 243 247 / 0.5)' }));
    }
    return d.join('');
  }

  /* --- Geen straat gevonden: het huis met het noorden boven, vier kanten */
  function tekeningStraat(Wb, Hb) {
    // De kaart legt het huis met het noorden boven. De voorkant (met de garage
    // rechts) kijkt hier naar het oosten; de bewoner tikt die kant aan.
    const naar = ([x, y]) => [-y, x];
    const delen = [DELEN.huis, DELEN.uitbouw, DELEN.garage];
    const kader = [-T - 4.5, -4.2, 4.5, W + 4.2];
    const R = raam(Wb, Hb, kader, TEL ? { l: 10, r: 10, t: 10, b: 10 } : { l: 30, r: 30, t: 86, b: 30 });
    const d = [];
    for (const v of delen) d.push(el('polygon', { points: R.pts(hoeken(v).map(naar)), fill: 'rgb(111 211 255 / 0.12)', stroke: '#eef3f7', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
    for (const v of delen) { const m = R.P(naar([v.x + v.w / 2, v.y + v.d / 2])); d.push(tekst(m[0], m[1] + 4, v.naam, { size: TEL ? 11.5 : 13.5 })); }
    // Vier kanten om het huis: tik waar de straat is.
    const [x0, y0, x1, y1] = [-T, 0, 0, W];
    const m = 1.6;
    const kanten = [
      ['noord', [x0, y1 + m], [x1, y1 + m]],
      ['oost', [x1 + m, y0], [x1 + m, y1]],
      ['zuid', [x0, y0 - m], [x1, y0 - m]],
      ['west', [x0 - m, y0], [x0 - m, y1]],
    ];
    for (const [k, a, b] of kanten) {
      const pa = R.P(a);
      const pb = R.P(b);
      const mid = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2];
      d.push(lijn(pa, pb, { stroke: 'rgb(111 211 255 / 0.55)', 'stroke-width': 10, 'stroke-linecap': 'round', 'stroke-dasharray': '2 14' }));
      d.push(lijn(pa, pb, { stroke: 'transparent', 'stroke-width': 40, 'data-doe': `straat:${k}`, style: 'cursor:pointer' }));
      const staand = k === 'oost' || k === 'west';
      const b2 = 74;
      d.push(`<g data-doe="straat:${k}" style="cursor:pointer"><rect x="${(mid[0] - b2 / 2).toFixed(1)}" y="${(mid[1] - 14).toFixed(1)}" width="${b2}" height="28" rx="14" fill="#0b1424" stroke="#6fd3ff" stroke-width="1.6"/>${tekst(mid[0], mid[1] + 4.5, 'Straat?', { size: 12.5, fill: '#6fd3ff' })}</g>`);
      if (staand) continue;
    }
    // Het noorden.
    const n = R.P([kader[0] + 1.2, kader[3] - 0.6]);
    d.push(tekst(n[0], n[1] + 4, 'N ↑', { size: 13, fill: '#b8c4cf' }));
    return d.join('');
  }

  /* --- Vorm: de delen van het gebouw */
  function tekeningVorm(Wb, Hb) {
    const kader = [-1.2, -2.2, W + 1.6, T + 0.8];
    const R = raam(Wb, Hb, kader, TEL ? { l: 12, r: 30, t: 14, b: 30 } : { l: 50, r: 70, t: st.stand === 'panelen' ? 96 : 30, b: 50 });
    const d = [];
    d.push(buren(R, 0, D));
    const delen = [DELEN.huis, DELEN.uitbouw, DELEN.garage];
    if (metBijkeuken()) delen.push(DELEN.bijkeuken);
    for (const v of delen) {
      const aan = st.kies === v.id;
      d.push(el('polygon', { points: R.poly(v), fill: aan ? 'rgb(111 211 255 / 0.24)' : v.id === 'huis' ? 'rgb(111 211 255 / 0.12)' : 'rgb(111 211 255 / 0.07)', stroke: '#eef3f7', 'stroke-width': v.id === 'huis' ? 3 : 2.2, 'stroke-linejoin': 'round', 'data-doe': `kies:${v.id}`, style: 'cursor:pointer' }));
    }
    // De panelen op de uitbouw.
    const u = DELEN.uitbouw;
    for (let i = 0; i < u.panelen; i++) {
      const p = { x: 2.9 + i * 1.0, y: D + 0.7, w: 0.8, d: 1.5 };
      d.push(el('polygon', { points: R.poly(p), fill: 'rgb(247 181 72 / 0.28)', stroke: '#f7b548', 'stroke-width': 1.2, 'pointer-events': 'none' }));
    }
    if (st.kies === 'nieuw') {
      const n = { x: B, y: D, w: G, d: U };
      d.push(el('polygon', { points: R.poly(n), fill: 'rgb(247 181 72 / 0.12)', stroke: '#f7b548', 'stroke-width': 2.5, 'stroke-dasharray': '8 6' }));
      const m = R.mid(n);
      d.push(tekst(m[0], m[1] + 8, '?', { size: 26, fill: '#f7b548' }));
      d.push(grepen(R, n, '#f7b548'));
    }
    for (const v of delen) {
      // De uitbouw: de naam links, de panelen rechts.
      const m = v.id === 'uitbouw' ? R.P([1.45, v.y + v.d / 2]) : R.mid(v);
      d.push(tekst(m[0], m[1], v.naam, { size: TEL ? 12 : 14.5, rand: '#0d1a30' }));
      d.push(tekst(m[0], m[1] + 16, maat(v), { size: TEL ? 10.5 : 11.5, w: 600, fill: '#b8c4cf', rand: '#0d1a30' }));
    }
    const gekozen = delen.find((v) => v.id === st.kies);
    if (gekozen) d.push(el('polygon', { points: R.poly(gekozen), fill: 'none', stroke: '#6fd3ff', 'stroke-width': 3, 'pointer-events': 'none' }) + grepen(R, gekozen));
    d.push(straatTekst(R, W / 2, 0, TEL ? 30 : 46));
    return d.join('');
  }

  /** Een klein label bij een maat die afwijkt van de kaart. */
  function aangepastTag(x, y, t) {
    const b = t.length * 6.1 + 16;
    return `<g pointer-events="none"><rect x="${(x - b / 2).toFixed(1)}" y="${(y - 10).toFixed(1)}" width="${b.toFixed(1)}" height="20" rx="10" fill="#0b1424" stroke="#9fdcff" stroke-width="1.2" stroke-dasharray="3 3"/>${tekst(x, y + 4, t, { size: 10.5, w: 600, fill: '#9fdcff' })}</g>`;
  }

  /* --- Van de kaart als één omtrek: de stippellijn waar het dak lager wordt */
  function tekeningOmtrek(Wb, Hb) {
    const nu = st.stand === 'aangepast';
    const Tn = nu ? D + U_NU : T;
    const kader = [-1.2, -2.2, W + 1.6, D + U_NU + 0.8];
    const R = raam(Wb, Hb, kader, TEL ? { l: 12, r: 30, t: 14, b: 30 } : { l: 50, r: 70, t: 30, b: 50 });
    const d = [];
    const naam = (m, t, onder) => {
      d.push(tekst(m[0], m[1], t, { size: TEL ? 12 : 14.5, rand: '#0d1a30' }));
      if (onder) d.push(tekst(m[0], m[1] + 16, onder, { size: TEL ? 10.5 : 11.5, w: 600, fill: '#b8c4cf', rand: '#0d1a30' }));
    };
    const vul = (aan, hoog) => (aan ? 'rgb(111 211 255 / 0.24)' : hoog ? 'rgb(111 211 255 / 0.13)' : 'rgb(111 211 255 / 0.05)');
    const tik = (id) => ({ stroke: 'none', 'data-doe': `kies:${id}`, style: 'cursor:pointer' });
    const huis = DELEN.huis;
    const rest = nu ? { ...REST, d: U_NU } : REST;
    d.push(buren(R, 0, D));
    // Het hoge deel: het huis.
    d.push(el('polygon', { points: R.poly(huis), fill: vul(st.kies === 'huis', true), ...tik('huis') }));
    if (st.stand === 'omtrek') {
      // Het lage deel: één vlak, een L om het huis.
      d.push(el('polygon', { points: R.pts(LAAG), fill: vul(false), ...tik('laag') }));
    } else {
      d.push(el('polygon', { points: R.poly(rest), fill: vul(st.kies === 'uitbouw'), ...tik('uitbouw') }));
      d.push(el('polygon', { points: R.poly(GARAGE_NIEUW), fill: st.stand === 'omtrek-garage' ? 'rgb(247 181 72 / 0.12)' : vul(false), ...tik('garage') }));
      // Tussen garage en de rest: de lijn die je zelf tekende, een gewone lijn.
      d.push(lijn(R.P([B, D]), R.P([W, D]), { stroke: 'rgb(255 255 255 / 0.55)', 'stroke-width': 1.6, 'pointer-events': 'none' }));
    }
    // De panelen op het lage deel.
    for (let i = 0; i < 3; i++) d.push(el('polygon', { points: R.poly({ x: 2.9 + i, y: D + 0.7, w: 0.8, d: 1.5 }), fill: 'rgb(247 181 72 / 0.28)', stroke: '#f7b548', 'stroke-width': 1.2, 'pointer-events': 'none' }));
    // De stippellijn van de kaart: alleen waar het dak lager wordt.
    d.push(el('polyline', { points: R.pts([[B, 0], [B, D], [0, D]]), fill: 'none', stroke: '#eef3f7', 'stroke-opacity': 0.75, 'stroke-width': 2, 'stroke-dasharray': '8 6', 'pointer-events': 'none' }));
    // De omtrek van de kaart.
    d.push(el('polygon', { points: R.pts([[0, 0], [W, 0], [W, Tn], [0, Tn]]), fill: 'none', stroke: '#eef3f7', 'stroke-width': 3, 'stroke-linejoin': 'round', 'pointer-events': 'none' }));
    // Aangepast: waar de kaart de achterkant had.
    if (nu) {
      const a = R.P([0, T]);
      const b = R.P([W, T]);
      d.push(lijn(a, b, { stroke: 'rgb(238 243 247 / 0.5)', 'stroke-width': 1.5, 'stroke-dasharray': '3 4', 'pointer-events': 'none' }));
      d.push(tekst(b[0] + 6, b[1] + 4, 'kaart', { size: 10.5, w: 600, fill: 'rgb(238 243 247 / 0.55)', anker: 'start' }));
    }
    // De namen.
    const yRest = D + rest.d / 2;
    if (st.stand === 'omtrek' || st.stand === 'omtrek-garage') naam(R.mid(huis), 'Huis', DAK_HOOG);
    else naam(R.mid(huis), 'Huis', maat(huis));
    if (st.stand === 'omtrek') naam(R.P([B + G / 2, T / 2]), 'Laag deel', DAK_LAAG);
    else if (st.stand === 'omtrek-garage') naam(R.P([7.45, yRest]), 'Laag deel', DAK_LAAG);
    else {
      naam(R.mid(GARAGE_NIEUW), 'Garage', maat(GARAGE_NIEUW));
      naam(R.P([1.45, yRest]), 'Uitbouw', `${nl(W)} × ${nl(rest.d)} m`);
    }
    // Een vak in het lage deel: wat is dit?
    if (st.stand === 'omtrek-garage') {
      d.push(el('polygon', { points: R.poly(GARAGE_NIEUW), fill: 'none', stroke: '#f7b548', 'stroke-width': 2.5, 'stroke-dasharray': '8 6', 'pointer-events': 'none' }));
      const m = R.mid(GARAGE_NIEUW);
      d.push(tekst(m[0] - (TEL ? 0 : 14), m[1] - 30, '?', { size: 26, fill: '#f7b548' }));
      d.push(grepen(R, GARAGE_NIEUW, '#f7b548'));
    }
    // De gekozen uitbouw, dieper dan de kaart.
    if (nu) {
      d.push(el('polygon', { points: R.poly(rest), fill: 'none', stroke: '#6fd3ff', 'stroke-width': 3, 'pointer-events': 'none' }) + grepen(R, rest));
      const p = R.P([W, yRest]);
      d.push(aangepastTag(p[0] - (TEL ? 70 : 30), p[1] + 25, `aangepast, kaart ${nl(U)} m`));
    }
    d.push(straatTekst(R, W / 2, 0, TEL ? 30 : 46));
    return d.join('');
  }

  /* --- Gescheiden: Vorm, Dak en Etages en kamers op hetzelfde gebouw */
  function tekeningGescheiden(Wb, Hb) {
    const s = st.stand;
    const kamers = st.tab === 'kamers';
    const kader = [-1.2, -2.2, W + 1.6, T + 0.8];
    const R = raam(Wb, Hb, kader, TEL ? { l: 12, r: 30, t: 14, b: 30 } : { l: 50, r: 70, t: 30, b: 50 });
    const d = [];
    const naam = (m, t, onder, kleur) => {
      d.push(tekst(m[0], m[1], t, { size: TEL ? 12 : 14.5, rand: '#0d1a30', fill: kleur || '#eef3f7' }));
      if (onder) d.push(tekst(m[0], m[1] + 16, onder, { size: TEL ? 10.5 : 11.5, w: 600, fill: kleur ? '#ffd38a' : '#b8c4cf', rand: '#0d1a30' }));
    };
    const huis = DELEN.huis;
    const laagAan = st.kies === 'laag';
    const mLaag = R.P([B + G / 2, D * 0.55]);
    if (s === 'g-knip') d.push(`<rect x="0" y="0" width="${Wb}" height="${Hb}" fill="url(#tt-ruit)"/>`);
    d.push(buren(R, 0, D));
    if (!kamers) {
      // Vorm en Dak: twee delen, het lage deel als één vlak.
      d.push(el('polygon', { points: R.poly(huis), fill: st.kies === 'huis' ? 'rgb(111 211 255 / 0.24)' : 'rgb(111 211 255 / 0.13)', 'data-doe': 'kies:huis', style: 'cursor:pointer' }));
      d.push(el('polygon', { points: R.pts(LAAG), fill: laagAan ? 'rgb(111 211 255 / 0.22)' : s === 'g-knip' ? 'rgb(255 255 255 / 0.03)' : 'rgb(111 211 255 / 0.05)', 'data-doe': 'kies:laag', style: 'cursor:pointer' }));
      if (s === 'g-dak') {
        // Het zadeldak van het huis: de nok in het midden; op het lage deel de panelen.
        d.push(lijn(R.P([0, D / 2]), R.P([B, D / 2]), { stroke: 'rgb(238 243 247 / 0.55)', 'stroke-width': 2, 'pointer-events': 'none' }));
        for (let i = 0; i < 3; i++) d.push(el('polygon', { points: R.poly({ x: 2.9 + i, y: D + 0.7, w: 0.8, d: 1.5 }), fill: 'rgb(247 181 72 / 0.28)', stroke: '#f7b548', 'stroke-width': 1.2, 'pointer-events': 'none' }));
      }
      if (s === 'g-knip') {
        // Zelf getekend, zonder kaart: de lijn die je trekt, van muur tot muur.
        const pts = [[B, 0], [B, D], [0, D]];
        d.push(el('polyline', { points: R.pts(pts), fill: 'none', stroke: '#f7b548', 'stroke-width': 3, 'stroke-dasharray': '9 6', 'stroke-linecap': 'round', 'pointer-events': 'none' }));
        for (const p of pts.map(R.P)) d.push(`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${TEL ? 6 : 7.5}" fill="#0b1424" stroke="#f7b548" stroke-width="3"/>`);
      } else {
        // De stippellijn: waar het dak of de hoogte anders is.
        d.push(el('polyline', { points: R.pts([[B, 0], [B, D], [0, D]]), fill: 'none', stroke: '#eef3f7', 'stroke-opacity': 0.75, 'stroke-width': 2, 'stroke-dasharray': '8 6', 'pointer-events': 'none' }));
      }
      d.push(el('polygon', { points: R.pts([[0, 0], [W, 0], [W, T], [0, T]]), fill: 'none', stroke: '#eef3f7', 'stroke-width': 3, 'stroke-linejoin': 'round', 'pointer-events': 'none' }));
      if (laagAan) d.push(el('polygon', { points: R.pts(LAAG), fill: 'none', stroke: '#6fd3ff', 'stroke-width': 3, 'stroke-linejoin': 'round', 'pointer-events': 'none' }));
      if (s === 'g-dak') {
        naam(R.mid(huis), 'Zadeldak', 'nok 9,1 m · 2 lagen');
        naam(mLaag, 'Plat dak', '2,8 m · 1 laag');
      } else if (s === 'g-knip') {
        naam(R.mid(huis), 'Deel 1', `${maat(huis)} · zadeldak`);
        naam(mLaag, 'Deel 2', 'nog geen dak', '#f7b548');
      } else {
        naam(R.mid(huis), 'Huis', `${maat(huis)} · 2 lagen`);
        naam(mLaag, 'Laag deel', `${nl(LAAG_OPP)} m² · 1 laag`);
      }
    } else {
      // Etages en kamers: de kamers van het huis, en het lage deel leeg of ingedeeld.
      const klaar = s === 'g-kamers-klaar';
      const lijst = KAMERS.filter((k) => klaar || ['hal', 'toilet', 'trap', 'woon'].includes(k.id));
      for (const k of lijst) d.push(el('polygon', { points: R.poly(k), fill: k.trap ? 'url(#tt-trap)' : st.kies === k.id ? 'rgb(111 211 255 / 0.26)' : 'rgb(255 255 255 / 0.04)', 'data-doe': `kies:${k.id}`, style: 'cursor:pointer' }));
      if (!klaar) d.push(el('polygon', { points: R.pts(LAAG), fill: 'url(#tt-leeg)', 'data-doe': 'kies:laag', style: 'cursor:pointer' }));
      const muren = [...MUREN.slice(0, 4), { a: [0, D], b: [B, D], gevel: true }, ...(klaar ? [{ a: [B, D], b: [W, D] }, { a: [B, D], b: [B, T] }] : [])];
      for (const m of muren) d.push(lijn(R.P(m.a), R.P(m.b), { stroke: m.gevel ? 'rgb(238 243 247 / 0.85)' : 'rgb(255 255 255 / 0.5)', 'stroke-width': m.gevel ? 2.5 : 1.6 }));
      d.push(el('polygon', { points: R.pts([[0, 0], [W, 0], [W, T], [0, T]]), fill: 'none', stroke: '#eef3f7', 'stroke-width': 3, 'stroke-linejoin': 'round', 'pointer-events': 'none' }));
      for (const o of OPENINGEN) d.push(lijn(R.P(o.a), R.P(o.b), { stroke: { voordeur: '#6ee7b7', raam: '#6fd3ff', pui: '#6fd3ff', garagedeur: '#9aaabb' }[o.s], 'stroke-width': 4.5 }));
      for (const k of lijst) {
        if (k.trap) continue;
        const m = R.mid(k);
        const klein = k.w * R.s < 70 || k.d * R.s < 40;
        d.push(tekst(m[0], m[1] + 4, k.naam, { size: klein ? 11 : 13.5, w: klein ? 600 : 700 }));
      }
      if (!klaar) {
        if (laagAan) d.push(el('polygon', { points: R.pts(LAAG), fill: 'none', stroke: '#f7b548', 'stroke-width': 2.5, 'stroke-dasharray': '8 6', 'stroke-linejoin': 'round', 'pointer-events': 'none' }));
        naam(mLaag, 'Wat is dit?', `${nl(LAAG_OPP)} m²`, '#f7b548');
      } else {
        d.push(el('polygon', { points: R.poly(kamer('garage')), fill: 'none', stroke: '#6fd3ff', 'stroke-width': 3, 'pointer-events': 'none' }));
        const p = R.P([7.55, 1.3]);
        d.push(`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="6" fill="#6ee7b7"/>`);
        d.push(tekst(p[0], p[1] + 20, 'Laadpaal', { size: 10.5, w: 600, fill: '#6ee7b7', rand: '#0d1a30' }));
      }
    }
    d.push(straatTekst(R, W / 2, 0, TEL ? 30 : 46));
    return d.join('');
  }

  /* --- Erf: de grens van het kadaster, oprit en schuur */
  function tekeningErf(Wb, Hb) {
    const kader = [-1.4, ERF.y - 1.6, ERF.w + 1.0, ERF.y + ERF.d + 0.6];
    const R = raam(Wb, Hb, kader, TEL ? { l: 10, r: 34, t: 10, b: 26 } : { l: 40, r: 70, t: 20, b: 44 });
    const d = [];
    const nu = st.stand === 'erf-aangepast';
    const E = nu ? ERF_NU : ERF;
    // Aangepast: de grens van het kadaster blijft er dun bij staan.
    if (nu) d.push(el('polygon', { points: R.poly(ERF), fill: 'none', stroke: 'rgb(238 243 247 / 0.45)', 'stroke-width': 1.4, 'stroke-dasharray': '3 4' }));
    d.push(el('polygon', { points: R.poly(E), fill: 'rgb(110 231 183 / 0.07)', stroke: '#6ee7b7', 'stroke-width': 2, 'stroke-dasharray': '9 6' }));
    d.push(buren(R, 0, T));
    // Het gebouw, zoals bij Vorm: hier één blok.
    const gebouw = [DELEN.huis, DELEN.uitbouw, DELEN.garage, DELEN.bijkeuken];
    for (const v of gebouw) d.push(el('polygon', { points: R.poly(v), fill: 'rgb(214 226 238 / 0.16)', stroke: 'rgb(238 243 247 / 0.6)', 'stroke-width': 1.2 }));
    const mh = R.mid({ x: 0, y: 0, w: W, d: T });
    d.push(tekst(mh[0], mh[1] + 4, 'Huis', { size: TEL ? 11.5 : 13, fill: 'rgb(238 243 247 / 0.7)' }));
    d.push(el('polygon', { points: R.poly(OPRIT), fill: 'rgb(255 255 255 / 0.08)', stroke: 'rgb(238 243 247 / 0.5)', 'stroke-width': 1.4, 'data-doe': 'kies:oprit', style: 'cursor:pointer' }));
    const mo = R.mid(OPRIT);
    d.push(tekst(mo[0], mo[1] + 4, 'Oprit', { size: TEL ? 10.5 : 12, w: 600 }));
    // De schuur: van te dicht bij het huis naar achterin.
    if (st.stand === 'erf') {
      d.push(el('polygon', { points: R.poly(SCHUUR_OUD), fill: 'none', stroke: 'rgb(238 243 247 / 0.35)', 'stroke-width': 1.5, 'stroke-dasharray': '5 5' }));
      const a = R.mid(SCHUUR_OUD);
      const b = R.mid(SCHUUR);
      d.push(lijn([a[0], a[1] - 14], [b[0], b[1] + 26], { stroke: '#6fd3ff', 'stroke-width': 2, 'stroke-dasharray': '4 5', 'marker-end': 'url(#tt-pijl)' }));
      d.push(tekst(a[0], a[1] + 4, 'was hier', { size: 10.5, w: 600, fill: 'rgb(238 243 247 / 0.45)' }));
    }
    const sk = st.kies === 'schuur';
    d.push(el('polygon', { points: R.poly(SCHUUR), fill: sk ? 'rgb(111 211 255 / 0.24)' : 'rgb(214 226 238 / 0.16)', stroke: sk ? '#6fd3ff' : 'rgb(238 243 247 / 0.7)', 'stroke-width': sk ? 3 : 1.6, 'data-doe': 'kies:schuur', style: 'cursor:pointer' }));
    const ms = R.mid(SCHUUR);
    d.push(tekst(ms[0], ms[1] + 4, 'Schuur', { size: TEL ? 10.5 : 12.5 }));
    if (sk) d.push(grepen(R, SCHUUR));
    if (st.stand === 'g-erf') {
      // Een losse carport: open, zonder muren. Het dak met streepjes, de palen op de hoeken.
      const ck = st.kies === 'carport';
      d.push(el('polygon', { points: R.poly(CARPORT), fill: ck ? 'rgb(111 211 255 / 0.18)' : 'rgb(214 226 238 / 0.1)', stroke: ck ? '#6fd3ff' : 'rgb(238 243 247 / 0.7)', 'stroke-width': ck ? 3 : 1.6, 'stroke-dasharray': '10 7', 'data-doe': 'kies:carport', style: 'cursor:pointer' }));
      for (const p of hoeken({ x: CARPORT.x + 0.3, y: CARPORT.y + 0.3, w: CARPORT.w - 0.6, d: CARPORT.d - 0.6 }).map(R.P)) d.push(`<rect x="${(p[0] - 3).toFixed(1)}" y="${(p[1] - 3).toFixed(1)}" width="6" height="6" fill="#eef3f7" pointer-events="none"/>`);
      const mc = R.mid(CARPORT);
      d.push(tekst(mc[0], mc[1] + 4, 'Carport', { size: TEL ? 10.5 : 12.5 }));
      if (ck && !TEL) d.push(grepen(R, CARPORT));
    }
    if (st.stand === 'erf-teken') {
      d.push(el('polygon', { points: R.poly(TERRAS), fill: 'rgb(247 181 72 / 0.12)', stroke: '#f7b548', 'stroke-width': 2.5, 'stroke-dasharray': '8 6' }));
      const m = R.mid(TERRAS);
      d.push(tekst(m[0], m[1] + 8, '?', { size: 22, fill: '#f7b548' }));
      d.push(grepen(R, TERRAS, '#f7b548'));
    }
    // De maat van het erf, langs de grens.
    const g = R.P([E.w - 0.3, E.y + E.d * 0.62]);
    if (!nu && st.stand !== 'g-erf') d.push(tekst(g[0] - 4, g[1], `kadaster ${nl(E.w)} × ${nl(E.d)} m`, { size: 10.5, w: 600, fill: '#6ee7b7', anker: 'end' }));
    if (nu) {
      // De rechtergrens is versleept: die kant is gekozen, met zijn maat.
      const a = R.P([E.w, E.y]);
      const b = R.P([E.w, E.y + E.d]);
      d.push(lijn(a, b, { stroke: '#6fd3ff', 'stroke-width': 3 }));
      for (const p of [a, b]) d.push(`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${TEL ? 6 : 7.5}" fill="#0b1424" stroke="#6fd3ff" stroke-width="3"/>`);
      const m = R.P([E.w, E.y + E.d * 0.62]);
      const t = `${nl(E.w)} m breed`;
      const bp = t.length * 7.4 + 16;
      const x = m[0] - bp / 2 - 8;
      d.push(`<g data-doe="maat" style="cursor:pointer"><rect x="${(x - bp / 2).toFixed(1)}" y="${(m[1] - 12).toFixed(1)}" width="${bp.toFixed(1)}" height="24" rx="12" fill="#0b1424" stroke="#6fd3ff" stroke-width="1.6"/>${tekst(x, m[1] + 4.5, t, { size: 12.5, fill: '#6fd3ff' })}</g>`);
      d.push(aangepastTag(x, m[1] + 26, `aangepast, kadaster ${nl(ERF.w)} m`));
    }
    d.push(straatTekst(R, ERF.w / 2, ERF.y, TEL ? 20 : 30));
    return d.join('');
  }

  /* --- Etages en kamers: de begane grond, de keuken als kamer of zone */
  function tekeningKamers(Wb, Hb) {
    const kader = [-1.2, -1.6, W + 1.6, T + 0.8];
    const R = raam(Wb, Hb, kader, TEL ? { l: 12, r: 30, t: 14, b: 30 } : { l: 50, r: 70, t: 30, b: 50 });
    const d = [];
    d.push(buren(R, 0, D));
    const zone = st.zone;
    for (const k of KAMERS) {
      const nieuw = k.nieuw && st.stand === 'kamer';
      const deZone = zone && (k.id === 'keuken' || k.id === 'woon');
      const aan = st.kies === k.id;
      d.push(el('polygon', {
        points: R.poly(k),
        fill: k.trap ? 'url(#tt-trap)' : nieuw ? 'rgb(247 181 72 / 0.12)' : aan ? 'rgb(111 211 255 / 0.26)' : deZone ? 'rgb(110 231 183 / 0.12)' : 'rgb(255 255 255 / 0.04)',
        stroke: 'none', 'data-doe': `kies:${k.id}`, style: 'cursor:pointer',
      }));
    }
    for (const m of MUREN) {
      const a = R.P(m.a);
      const b = R.P(m.b);
      const open = m.id && st.open[m.id];
      if (open) d.push(lijn(a, b, { stroke: '#6ee7b7', 'stroke-width': 2.5, 'stroke-dasharray': '7 6', 'stroke-linecap': 'round' }));
      else d.push(lijn(a, b, { stroke: m.gevel ? 'rgb(238 243 247 / 0.85)' : 'rgb(255 255 255 / 0.5)', 'stroke-width': m.gevel ? 2.5 : 1.6 }));
      // Bij een zone: de muren van de keuken lichten op, aan te tikken.
      if (m.id && st.stand === 'zone') {
        d.push(lijn(a, b, { stroke: '#6fd3ff', 'stroke-opacity': open ? 0.9 : 0.55, 'stroke-width': open ? 3 : 7, 'stroke-linecap': 'round', 'stroke-dasharray': open ? '7 6' : 'none' }));
        const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        d.push(`<g data-doe="muur:${m.id}" style="cursor:pointer"><circle cx="${mid[0].toFixed(1)}" cy="${mid[1].toFixed(1)}" r="13" fill="${open ? '#6ee7b7' : '#0b1424'}" stroke="${open ? '#6ee7b7' : '#6fd3ff'}" stroke-width="2"/>${tekst(mid[0], mid[1] + 4.5, open ? '✓' : '+', { size: 13, fill: open ? '#0b1424' : '#6fd3ff' })}</g>`);
      }
      if (m.id) d.push(lijn(a, b, { stroke: 'transparent', 'stroke-width': 26, 'data-doe': `muur:${m.id}`, style: 'cursor:pointer' }));
    }
    d.push(el('polygon', { points: R.pts([[0, 0], [W, 0], [W, T], [0, T]]), fill: 'none', stroke: '#eef3f7', 'stroke-width': 3, 'stroke-linejoin': 'round', 'pointer-events': 'none' }));
    for (const o of OPENINGEN) {
      const kleur = { voordeur: '#6ee7b7', raam: '#6fd3ff', pui: '#6fd3ff', garagedeur: '#9aaabb' }[o.s];
      d.push(lijn(R.P(o.a), R.P(o.b), { stroke: kleur, 'stroke-width': 4.5 }));
    }
    for (const k of KAMERS) {
      if (k.trap) continue;
      const m = R.mid(k);
      const klein = k.w * R.s < 70 || k.d * R.s < 40;
      if (k.nieuw && st.stand === 'kamer') { d.push(tekst(m[0], m[1] + 9, '?', { size: 26, fill: '#f7b548' })); continue; }
      const deZone = zone && (k.id === 'keuken' || k.id === 'woon');
      if (deZone) d.push(tekst(m[0], m[1] - 11, 'ZONE', { size: 9.5, fill: '#6ee7b7', ls: 1.5 }));
      d.push(tekst(m[0], m[1] + (deZone ? 5 : 4), k.naam, { size: klein ? 11 : 13.5, w: klein ? 600 : 700 }));
    }
    if (st.stand === 'kamer') {
      const k = kamer('keuken');
      d.push(el('polygon', { points: R.poly(k), fill: 'none', stroke: '#f7b548', 'stroke-width': 2.5, 'stroke-dasharray': '8 6', 'pointer-events': 'none' }));
    } else if (st.kies && st.stand !== 'zone' && kamer(st.kies)) {
      d.push(el('polygon', { points: R.poly(kamer(st.kies)), fill: 'none', stroke: '#6fd3ff', 'stroke-width': 3, 'pointer-events': 'none' }));
    }
    if (st.tab === 'apparaten') d.push(lampen(R));
    d.push(straatTekst(R, W / 2, 0, TEL ? 26 : 34));
    return d.join('');
  }

  /** Een lamp als rondje met zijn soort erin: van boven gezien. */
  function lampTeken(soort, x, y, kleur, groot, klein) {
    const g = {
      plafonniere: `<circle r="7.5" fill="none" stroke="${kleur}" stroke-width="1.8"/><circle r="3.6" fill="${kleur}"/>`,
      spot: `<circle r="3" fill="${kleur}"/><path d="M0-8v2.5M0 8V5.5M-8 0h2.5M8 0H5.5" stroke="${kleur}" stroke-width="1.8" stroke-linecap="round"/>`,
      staand: `<path d="M-6 1.5h12l-3-7h-6z" fill="${kleur}"/><path d="M0 1.5v5.5M-3.5 7h7" stroke="${kleur}" stroke-width="1.8" stroke-linecap="round"/>`,
      wand: `<path d="M-7 3a7 7 0 0 1 14 0z" fill="${kleur}"/><path d="M-9 4.5h18" stroke="${kleur}" stroke-width="2" stroke-linecap="round"/>`,
    }[soort];
    const r = groot ? 17 : 15;
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})${TEL && !klein ? ' scale(0.72)' : ''}"><circle r="${r}" fill="#0b1424" stroke="${kleur}" stroke-width="${groot ? 3 : 2}"/>${g}</g>`;
  }
  function lampen(R) {
    const d = [];
    for (const [x, y, n] of ANDERE) {
      const p = R.P([x, y]);
      d.push(`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="6" fill="rgb(238 243 247 / 0.35)"/>`);
      d.push(tekst(p[0], p[1] + 20, n, { size: 10.5, w: 600, fill: 'rgb(238 243 247 / 0.5)', rand: '#0d1a30' }));
    }
    // De groep: een stippellijn tussen de lampen.
    const pt = LAMPEN.map((l) => R.P([l.x, l.y]));
    d.push(el('polyline', { points: pt.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' '), fill: 'none', stroke: '#f7b548', 'stroke-opacity': 0.7, 'stroke-width': 2, 'stroke-dasharray': '3 6', 'stroke-linecap': 'round' }));
    LAMPEN.forEach((l, i) => {
      const aan = st.kies === l.id;
      const soort = aan && st.soort ? st.soort : l.soort;
      if (aan) d.push(`<circle cx="${pt[i][0].toFixed(1)}" cy="${pt[i][1].toFixed(1)}" r="26" fill="rgb(111 211 255 / 0.18)"/>`);
      d.push(`<g data-doe="lamp:${l.id}" style="cursor:pointer">${lampTeken(soort, pt[i][0], pt[i][1], aan ? '#6fd3ff' : '#f7b548', aan)}</g>`);
      d.push(tekst(pt[i][0], pt[i][1] + (TEL ? 22 : aan ? 33 : 30), l.naam, { size: TEL ? 10 : 11.5, w: 700, fill: aan ? '#6fd3ff' : '#ffd38a', rand: '#0d1a30' }));
    });
    return d.join('');
  }

  /* ------------------------------------------------------------ de kop */

  const TABS = [['vorm', 'Vorm'], ['dak', 'Dak'], ['kamers', 'Etages en kamers'], ['erf', 'Erf'], ['apparaten', 'Apparaten']];
  function kop() {
    $('tabs').innerHTML = TABS.map(([id, t]) => `<button type="button" aria-pressed="${id === st.tab}"${leeg() && id !== 'vorm' ? ' disabled style="opacity:.4"' : ''} data-doe="tab:${id}">${TEL ? t.replace('Etages en kamers', 'Etages en<br>kamers') : t}</button>`).join('');
    $('begin').innerHTML = st.stand === 'leeg' ? `${ik('nieuw')}Begin<i>▾</i>` : `${ik('kaarten')}Van de kaart<i>▾</i>`;
    const oud = document.querySelector('.tt-menu');
    if (oud) oud.remove();
    if (st.stand === 'menu') $('begin').insertAdjacentHTML('afterend', menu());
  }
  function menu() {
    return `<div class="tt-menu" role="menu">${rij({ ik: 'kaarten', b: 'Zoek opnieuw op de kaart', s: 'vorm en erf opnieuw; kamers en apparaten blijven. Stap terug kan daarna.', doe: 'stand:zoekt' })}${rij({ ik: 'weg', b: 'Definitief verwijderen', s: 'alles weg, daarna kies je opnieuw hoe je begint', doe: 'stand:verwijder', kl: 'rood' })}</div>`;
  }
  function links() {
    const veld = document.querySelector('.ho-veld');
    if (st.tab !== 'kamers' && st.tab !== 'apparaten') {
      $('links').innerHTML = '';
      if (veld) veld.classList.add('zonder-links');
      return;
    }
    if (veld) veld.classList.remove('zonder-links');
    const E = [['e1', '1e verdieping', '1e', 4], ['bg', 'Begane grond', 'Begane grond', KAMERS.length]];
    $('links').innerHTML = TEL
      ? E.map(([id, , kort]) => `<button type="button" class="${id === 'bg' ? 'aan' : ''}">${kort}</button>`).join('') + '<button type="button" class="erbij" aria-label="Etage erbij">+</button>'
      : `<div class="ht-stapel"><div class="ht-dak" aria-hidden="true"></div>${E.map(([id, naam, , n]) => `<button type="button" class="ht-laag${id === 'bg' ? ' aan' : ''}"><b>${naam}</b><small>${n} ruimtes</small></button>`).join('')}<div class="ht-grond" aria-hidden="true"></div></div><button type="button" class="ho-erbij">+ Etage erbij</button>`;
  }

  /* ------------------------------------------------------------ het blad */

  const rij = (o) => `<button type="button" class="ht-rij${o.kl ? ` ${o.kl}` : ''}"${o.doe ? ` data-doe="${o.doe}"` : ''}><span class="ik">${ik(o.ik)}</span><span class="t"><b>${esc(o.b)}</b>${o.s ? `<small>${esc(o.s)}</small>` : ''}</span>${o.em != null ? `<em${o.emk ? ` class="${o.emk}"` : ''}>${o.em}</em>` : ''}</button>`;
  const apparaten = (n) => (n === 0 ? 'nog geen apparaten' : n === 1 ? '1 apparaat' : `${n} apparaten`);
  const hoort = (wat) => `<div class="tt-hoort">${ik(wat === 'buiten' ? 'tuin' : 'etages')}<span>Hoort bij <b>${wat === 'buiten' ? 'Buiten' : 'de begane grond'}</b>${wat === 'buiten' ? ', want je tekent bij Erf.' : ', want je tekent bij Vorm.'}</span></div>`;
  /** Wat is dit? Eerst de ruimtes uit Home Assistant, dan andere namen. */
  function watIsDit(ha, anders, bijHa) {
    let s = '<h4>Uit Home Assistant</h4>';
    for (const [i, n, a] of ha) s += rij({ ik: i, b: n, s: apparaten(a), em: '›' });
    s += '<h4>Of een andere naam</h4>';
    s += `<div class="tt-namen">${anders.map((n) => `<button type="button">${n}</button>`).join('')}</div>`;
    s += '<div class="tt-naam"><input type="text" placeholder="Eigen naam" aria-label="Eigen naam"><button type="button">Klaar</button></div>';
    s += `<p class="ht-voet">${bijHa}</p>`;
    return s;
  }

  const MINI = {
    kamer: '<svg viewBox="0 0 64 34" width="56" height="30" aria-hidden="true"><rect x="5" y="5" width="25" height="24" rx="2" fill="rgb(111 211 255 / 0.14)"/><rect x="34" y="5" width="25" height="24" rx="2" fill="rgb(111 211 255 / 0.14)"/><line x1="32" y1="3" x2="32" y2="31" stroke="#eef3f7" stroke-width="3"/></svg>',
    zone: '<svg viewBox="0 0 64 34" width="56" height="30" aria-hidden="true"><rect x="5" y="5" width="54" height="24" rx="2" fill="rgb(110 231 183 / 0.16)"/><line x1="32" y1="5" x2="32" y2="29" stroke="#6ee7b7" stroke-width="2.2" stroke-dasharray="4 3.5"/></svg>',
  };
  const kamerOfZone = (zone) => `<div class="ho-kanten"><button type="button" class="ho-kant${zone ? '' : ' aan'}" data-doe="stand:kamer">${MINI.kamer}<b>Kamer</b><small>met muren</small></button><button type="button" class="ho-kant${zone ? ' aan' : ''}" data-doe="stand:zone">${MINI.zone}<b>Zone</b><small>deel van een kamer</small></button></div>`;

  const BLAD = {
    leeg: () => '<header><h3>Je huis</h3></header><p class="ht-zin">Nog niets getekend. Kies hoe je begint.</p>' + rij({ ik: 'nieuw', b: 'Hoe wil je beginnen?', em: '›', doe: 'stand:leeg' }),
    zoekt: () => `<header><h3>Van de kaart</h3><span>zoekt</span></header><p class="ht-zin">De kaarten zoeken je huis op de plek uit Home Assistant.</p>
      ${rij({ ik: 'huis', b: '3D-kaart', s: 'vorm en daken', em: 'gevonden', emk: 'goed' })}
      ${rij({ ik: 'tuin', b: 'Kadaster', s: 'de grens van je erf', em: 'gevonden', emk: 'goed' })}
      ${rij({ ik: 'oprit', b: 'OpenStreetMap', s: 'de straat', em: '<span class="tt-draai"></span>', emk: 'zoekt' })}
      <p class="ht-voet">Je hoeft niets te kiezen. Wat de kaart niet weet, vraagt SunArc daarna.</p>`,
    straat: () => `<header><h3>Van de kaart</h3><span>bijna klaar</span></header>
      ${rij({ ik: 'huis', b: 'Huis, uitbouw en garage', s: '3D-kaart', em: 'gevonden', emk: 'goed' })}
      ${rij({ ik: 'tuin', b: 'Erf en schuur', s: 'kadaster', em: 'gevonden', emk: 'goed' })}
      ${rij({ ik: 'oprit', b: 'Straat', s: 'OpenStreetMap gaf geen antwoord', em: 'tik aan', emk: 'geen' })}
      <p class="ht-voet">De straat bepaalt wat voor, links en rechts is. Kies je hem, dan draait het huis meteen goed: voorkant onder, de buren op de juiste plek.</p>`,
    kaart: () => `<header><h3>Van de kaart</h3><span>klaar</span></header><p class="ht-zin">Drie vakken bij Vorm, en het erf met de schuur bij Erf.</p>
      ${rij({ ik: 'huis', b: 'Huis', s: `${maat(DELEN.huis)} · 2 etages`, em: '✓', emk: 'goed', doe: 'stand:vorm-vak' })}
      ${rij({ ik: 'huis', b: 'Uitbouw', s: `${maat(DELEN.uitbouw)} · plat dak, 3 panelen`, em: '✓', emk: 'goed', doe: 'stand:panelen' })}
      ${rij({ ik: 'garage', b: 'Garage', s: maat(DELEN.garage), em: '✓', emk: 'goed', doe: 'stand:vorm-vak' })}
      ${rij({ ik: 'schuur', b: 'Erf en schuur', s: `kadaster ${nl(ERF.w)} × ${nl(ERF.d)} m`, em: 'bij Erf', doe: 'stand:erf' })}
      ${rij({ ik: 'oprit', b: 'Straat', s: 'voor, door jou gekozen', em: '✓', emk: 'goed' })}
      <p class="ht-voet">Klopt iets niet? Tik een vak om het te verslepen, de maat te veranderen of weg te halen. Mist er iets, teken dan een vak.</p>`,
    omtrek: () => `<header><h3>Van de kaart</h3><span>klaar</span></header><p class="ht-zin">Eén omtrek van boven. De stippellijn staat waar het dak lager wordt.</p>
      ${rij({ ik: 'huis', b: 'Huis', s: `${maat(DELEN.huis)} · ${DAK_HOOG}`, em: '✓', emk: 'goed', doe: 'kies:huis' })}
      ${rij({ ik: 'huis', b: 'Laag deel', s: `${nl(LAAG_OPP)} m² · ${DAK_LAAG}`, em: 'Wat is dit?', emk: 'geen', doe: 'kies:laag' })}
      ${rij({ ik: 'schuur', b: 'Erf en schuur', s: `kadaster ${nl(ERF.w)} × ${nl(ERF.d)} m`, em: 'bij Erf', doe: 'stand:erf' })}
      ${rij({ ik: 'oprit', b: 'Straat', s: 'voor, door jou gekozen', em: '✓', emk: 'goed' })}
      <p class="ht-voet">Wat er in het lage deel is, ziet de kaart niet. Tik het aan en zeg wat het is, of teken er een vak in: een garage, een uitbouw. Elk vak neemt zijn stuk uit het lage deel.</p>`,
    'omtrek-garage': () => `<header><h3>Wat is dit?</h3><span>${maat(GARAGE_NIEUW)}</span></header>${hoort('huis')}<p class="ht-zin">Getekend in het lage deel. Het neemt zijn stuk eruit: daar blijft ${nl(opp(REST))} m² over.</p>${watIsDit([['garage', 'Garage', 3], ...HA_VORM], ANDERS_VORM, 'De hoogte neemt het vak mee van de kaart: plat, 2,8 m.')}`,
    'omtrek-klaar': () => `<header><h3>Van de kaart</h3><span>klaar</span></header><p class="ht-zin">Het lage deel is nu een garage en een uitbouw.</p>
      ${rij({ ik: 'huis', b: 'Huis', s: `${maat(DELEN.huis)} · ${DAK_HOOG}`, em: '✓', emk: 'goed', doe: 'kies:huis' })}
      ${rij({ ik: 'garage', b: 'Garage', s: `${maat(GARAGE_NIEUW)} · door jou getekend`, em: '✓', emk: 'goed', doe: 'kies:garage' })}
      ${rij({ ik: 'huis', b: 'Uitbouw', s: `${maat(REST)} · rest van het lage deel, 3 panelen`, em: '✓', emk: 'goed', doe: 'kies:uitbouw' })}
      ${rij({ ik: 'schuur', b: 'Erf en schuur', s: `kadaster ${nl(ERF.w)} × ${nl(ERF.d)} m`, em: 'bij Erf', doe: 'stand:erf' })}
      <p class="ht-voet">De stippellijnen komen van de kaart. De lijn tussen garage en uitbouw tekende je zelf.</p>`,
    aangepast: () => `<header><h3>Uitbouw</h3><span>${nl(W * U_NU)} m²</span></header><p class="ht-zin">Dieper dan op de kaart: je sleepte de achterkant ${nl(U_NU - U)} m naar achter.</p>
      ${rij({ ik: 'naam', b: 'Wat is dit?', s: 'Uitbouw, eigen naam', em: '›' })}
      ${rij({ ik: 'huis', b: 'Maat', s: `de kaart: ${nl(W)} × ${nl(U)} m`, em: `${nl(W)} × ${nl(U_NU)} m`, emk: 'aangepast' })}
      ${rij({ ik: 'panelen', b: 'Panelen', s: 'veld C · 3 panelen op een rek', em: '3' })}
      ${hoort('huis')}
      <button type="button" class="tt-knop" data-doe="stand:omtrek-klaar">Terug naar de kaart</button>
      <p class="ht-voet">De kaart kan achterlopen, bijvoorbeeld na een verbouwing. Zoek je opnieuw op de kaart, dan blijft wat je zelf aanpaste staan.</p>`,
    'erf-aangepast': () => `<header><h3>Erf</h3><span>${nl(ERF_NU.w * ERF_NU.d)} m²</span></header><p class="ht-zin">Smaller dan het kadaster: je sleepte de rechtergrens ${nl(ERF.w - ERF_NU.w)} m naar binnen.</p>
      ${rij({ ik: 'tuin', b: 'Grens', s: `het kadaster: ${nl(ERF.w)} × ${nl(ERF.d)} m`, em: `${nl(ERF_NU.w)} × ${nl(ERF_NU.d)} m`, emk: 'aangepast' })}
      ${rij({ ik: 'schuur', b: 'Schuur', s: maat(SCHUUR), em: '›', doe: 'stand:erf' })}
      ${rij({ ik: 'oprit', b: 'Oprit', s: maat(OPRIT), em: '›' })}
      <button type="button" class="tt-knop" data-doe="stand:erf">Terug naar het kadaster</button>
      <p class="ht-voet">Sleep een kant van de grens om hem te verplaatsen. Wat afwijkt van het kadaster, staat erbij.</p>`,
    'vorm-teken': () => `<header><h3>Wat is dit?</h3><span>${nl(G)} × ${nl(U)} m</span></header>${hoort('huis')}${watIsDit(HA_VORM, ANDERS_VORM, 'Kies je een ruimte uit Home Assistant, dan komt hij ook bij Etages en kamers, met zijn apparaten erin.')}`,
    'vorm-vak': () => `<header><h3>Garage</h3><span>${nl(opp(DELEN.garage))} m²</span></header><p class="ht-zin">Uit Home Assistant, met ${apparaten(DELEN.garage.ha)}. Een eigen vak naast het huis.</p>
      ${rij({ ik: 'naam', b: 'Wat is dit?', s: 'Garage, uit Home Assistant', em: '›' })}
      ${rij({ ik: 'dak', b: 'Dak', s: 'plat, 2,8 m hoog', em: '›', doe: 'tab:dak' })}
      ${hoort('huis')}
      <p class="ht-voet">Slepen in het vak verplaatst het. Sleep een hoek, of tik een maat in de tekening om hem te typen.</p>
      <button type="button" class="tt-knop rood" data-doe="stand:panelen">Weghalen</button>`,
    panelen: () => `<header><h3>Uitbouw</h3><span>${nl(opp(DELEN.uitbouw))} m²</span></header><p class="ht-zin">Plat dak, met 3 panelen van veld C.</p>
      ${rij({ ik: 'naam', b: 'Wat is dit?', s: 'Uitbouw, eigen naam', em: '›' })}
      ${rij({ ik: 'panelen', b: 'Panelen', s: 'veld C · 3 panelen op een rek', em: '3' })}
      ${hoort('huis')}
      <p class="ht-voet">Haal je een gebouw met panelen weg, dan vraagt SunArc waar ze liggen. Er komt geen geschat gebouw meer voor in de plaats.</p>
      <button type="button" class="tt-knop rood">Weghalen</button>`,
    erf: () => `<header><h3>Schuur</h3><span>${nl(opp(SCHUUR))} m²</span></header><p class="ht-zin">${maat(SCHUUR)}, achterin het erf. Van de kaart, en net verplaatst.</p>
      ${rij({ ik: 'naam', b: 'Wat is dit?', s: 'Schuur, eigen naam', em: '›' })}
      ${hoort('buiten')}
      <p class="ht-voet">Slepen in het vak verplaatst het, ook naar buiten de grens. Sleep een hoek, of tik een maat om hem te typen.</p>
      <button type="button" class="tt-knop rood">Weghalen</button>`,
    'erf-teken': () => `<header><h3>Wat is dit?</h3><span>${maat(TERRAS)}</span></header>${hoort('buiten')}${watIsDit(HA_BUITEN, ANDERS_BUITEN, 'Kies je Overkapping uit Home Assistant, dan staan zijn lampen en de terrasheater er meteen in.')}`,
    kamer: () => `<header><h3>Wat is dit?</h3><span>${maat(kamer('keuken'))}</span></header>${kamerOfZone(false)}${watIsDit(HA_BINNEN, ANDERS_BINNEN, 'Hal, Woonkamer, Garage en Bijkeuken hebben al een vak; die staan hier niet meer. Kies je een ruimte uit Home Assistant, dan staan zijn apparaten er meteen in.')}`,
    zone: () => {
      const open = MUREN.filter((m) => m.id && st.open[m.id]);
      let s = `<header><h3>Keuken</h3><span>zone van Woonkamer</span></header>${kamerOfZone(true)}`;
      s += '<p class="ht-zin">Tik in de tekening de muren waar een stippellijn komt.</p>';
      s += '<h4>Muren</h4>';
      for (const m of MUREN.filter((x) => x.id)) s += rij({ ik: st.open[m.id] ? 'los' : 'kamer', b: `Naar ${m.naar}`, s: st.open[m.id] ? 'stippellijn: geen muur' : 'muur', em: st.open[m.id] ? 'open' : '', emk: 'goed', doe: `muur:${m.id}` });
      s += '<h4>Regelen</h4>';
      s += rij({ ik: 'klimaat', b: 'Regeling', s: 'kies je bij Meten en regeling', em: 'nog niet', emk: 'mist' });
      s += `<p class="ht-voet">${open.length ? `Met ${open.length === 1 ? 'één open muur' : `${open.length} open muren`} is de keuken een zone van de woonkamer, met ${apparaten(4)}. ` : ''}Zolang een kamer of zone geen regeling heeft, meldt de bel het.</p>`;
      return s;
    },
    lampgroep: () => {
      let s = `<header><h3>Sfeerverlichting</h3><span>lampgroep · 3 lampen</span></header><p class="ht-zin">Eén groep uit Home Assistant, met lampen in twee zones.</p>`;
      s += '<h4>Lampen</h4>';
      for (const l of LAMPEN) s += rij({ ik: 'licht', b: l.naam, s: `${LAMPSOORTEN.find((x) => x[0] === l.soort)[1]} · ${l.plek}${l.plek === 'Keuken' ? ' (zone)' : ''}`, em: '›', doe: `lamp:${l.id}` });
      s += '<h4>Per plek</h4>';
      s += rij({ ik: 'woonkamer', b: 'Woonkamer', s: 'Sfeer staand, Sfeer wand', em: '2' });
      s += rij({ ik: 'keuken', b: 'Keuken', s: 'Sfeer tafel', em: '1' });
      s += '<p class="ht-voet">Elke lamp van de groep heeft zijn eigen plek. Sleep een lamp naar de kamer of zone waar hij hangt. Aan en uit gaat altijd de hele groep, zoals in Home Assistant.</p>';
      return s;
    },
    lamp: () => {
      const l = lamp(st.kies);
      let s = `<header><h3>${esc(l.naam)}</h3><span>van Sfeerverlichting</span></header>`;
      s += '<h4>Soort</h4>';
      s += `<div class="tt-soorten">${LAMPSOORTEN.map(([id, n]) => `<button type="button" class="ho-soort${st.soort === id ? ' aan' : ''}" data-doe="soort:${id}"><svg viewBox="-20 -20 40 40" width="34" height="34" aria-hidden="true">${lampTeken(id, 0, 0, st.soort === id ? '#6fd3ff' : '#c9d3dc', false, true)}</svg><b>${n}</b></button>`).join('')}</div>`;
      s += '<h4>Plek</h4>';
      s += rij({ ik: 'keuken', b: 'Keuken', s: 'zone van Woonkamer · sleep de lamp om hem te verplaatsen' });
      s += rij({ ik: 'licht', b: 'Groep', s: 'Sfeerverlichting, 3 lampen', em: '›', doe: 'stand:lampgroep' });
      s += '<p class="ht-voet">De soort bepaalt hoe de lamp op Thuis staat: een staande lamp op de vloer, een wandlamp tegen de muur, een plafonnière of spot aan het plafond. Aan en uit gaat met de hele groep.</p>';
      return s;
    },
    'g-vorm': () => `<header><h3>Buitenkant</h3><span>van de kaart</span></header><p class="ht-zin">Vorm gaat alleen over de buitenkant: de muren, en een stippellijn waar het dak of de hoogte anders is.</p>
      <h4>Delen</h4>
      ${rij({ ik: 'huis', b: 'Huis', s: `${maat(DELEN.huis)} · 2 lagen · zadeldak`, em: '›', doe: 'kies:huis' })}
      ${rij({ ik: 'huis', b: 'Laag deel', s: `${nl(LAAG_OPP)} m² · 1 laag · plat dak`, em: '›', doe: 'stand:g-deel' })}
      <h4>Wat erin zit</h4>
      ${rij({ ik: 'kamer', b: 'Ruimtes, ook de garage', s: 'noem je bij Etages en kamers', em: '›', doe: 'stand:g-kamers' })}
      ${rij({ ik: 'schuur', b: 'Schuur en carport', s: 'los op het erf: noem je bij Erf', em: '›', doe: 'stand:g-erf' })}
      <p class="ht-voet">De stippellijn komt van de kaart: daar is het dak lager. Teken je zelf, dan trek je die lijn zelf.</p>`,
    'g-deel': () => `<header><h3>Laag deel</h3><span>${nl(LAAG_OPP)} m²</span></header><p class="ht-zin">Lager dan het huis, volgens de kaart. Wat erin zit, zeg je bij Etages en kamers.</p>
      ${rij({ ik: 'huis', b: 'Maat', s: 'de kaart: 9,1 × 9,7 m', em: 'zoals de kaart', emk: 'goed' })}
      ${rij({ ik: 'dak', b: 'Dak en hoogte', s: 'plat dak, 2,8 m · 1 laag', em: '›', doe: 'stand:g-dak' })}
      ${rij({ ik: 'kamer', b: 'Wat zit erin?', s: 'nog niets genoemd', em: 'Etages en kamers ›', emk: 'geen', doe: 'stand:g-kamers' })}
      <p class="ht-voet">Sleep een hoek of kant om de maat te veranderen; dan staat er aangepast bij, met Terug naar de kaart.</p>
      <button type="button" class="tt-knop rood">Weghalen</button>`,
    'g-knip': () => `<header><h3>Zelf getekend</h3><span>2 delen</span></header><p class="ht-zin">Je trok een lijn door het gebouw, van muur tot muur. Daar is het dak of de hoogte anders.</p>
      ${rij({ ik: 'huis', b: 'Deel 1', s: `${maat(DELEN.huis)} · zadeldak · 2 lagen`, em: '✓', emk: 'goed' })}
      ${rij({ ik: 'huis', b: 'Deel 2', s: `${nl(LAAG_OPP)} m²`, em: 'kies bij Dak', emk: 'geen', doe: 'stand:g-dak' })}
      <p class="ht-voet">Van de kaart trekt SunArc deze lijnen zelf. Zonder kaart doe jij het hier; daarna kies je bij Dak per deel het dak en de hoogte.</p>
      <button type="button" class="tt-knop rood">Lijn weghalen</button>`,
    'g-dak': () => {
      const knop = (t, aan, sub = '') => `<button type="button" class="ho-kant${aan ? ' aan' : ''}"><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</button>`;
      return `<header><h3>Laag deel</h3><span>dak en hoogte</span></header>
      <h4>Hoogte</h4><div class="ho-kanten">${knop('Eén laag', true, '2,8 m')}${knop('Zo hoog als het huis', false, 'met een 1e verdieping')}</div>
      <h4>Dak</h4><div class="tt-namen tt-keus">${['Zadeldak', 'Schilddak', 'Lessenaar', 'Plat dak'].map((n) => `<button type="button"${n === 'Plat dak' ? ' class="aan"' : ''}>${n}</button>`).join('')}</div>
      <h4>Wat voor deel</h4><div class="ho-kanten tt-drie">${knop('Gewoon', true, 'muren en dak')}${knop('Glas', false, 'een serre')}${knop('Open', false, 'zonder muren: carport')}</div>
      ${rij({ ik: 'panelen', b: 'Panelen', s: 'veld C · 3 panelen op een rek', em: '3' })}
      <p class="ht-voet">Heeft een deel een ander dak of een andere hoogte dan zijn buur, dan staat er bij Vorm een stippellijn tussen.</p>`;
    },
    'g-kamers': () => `<header><h3>Wat is dit?</h3><span>${nl(LAAG_OPP)} m² · laag deel</span></header><p class="ht-zin">Zitten er meer ruimtes in, zoals een garage en een bijkeuken? Teken dan eerst een vak voor één ervan.</p>${watIsDit(HA_LAAG, ANDERS_LAAG, 'Noem je het Garage, dan is het een garage: de laadpaal kan erin, en Thuis tekent een garagedeur.')}`,
    'g-kamers-klaar': () => `<header><h3>Garage</h3><span>${nl(opp(kamer('garage')))} m²</span></header><p class="ht-zin">Getekend in het lage deel. Omdat het Garage heet, is het een garage. De rest heet Keuken en Bijkeuken.</p>
      ${kamerOfZone(false)}
      ${rij({ ik: 'naam', b: 'Wat is dit?', s: 'Garage, eigen naam', em: '›' })}
      ${rij({ ik: 'laadpaal', b: 'Laadpaal', s: 'staat erin, van Apparaten', em: '1' })}
      ${rij({ ik: 'dak', b: 'Dak en hoogte', s: 'van het lage deel: plat, 1 laag', em: '›', doe: 'stand:g-dak' })}
      <p class="ht-voet">De lijnen tussen garage, keuken en bijkeuken tekende je hier: gewone muren. De stippellijn van het dak staat bij Vorm.</p>`,
    'g-erf': () => `<header><h3>Wat is dit?</h3><span>${maat(CARPORT)}</span></header>${hoort('buiten')}<p class="ht-zin">Los op het erf. Een carport is open, zonder muren; Thuis tekent alleen het dak en de palen.</p>${watIsDit(HA_BUITEN, ['Carport', 'Schuur', 'Tuinhuis', 'Kas'], 'Staat een carport vast aan het huis, dan is het een deel van het huis: kies dan bij Dak Open, zonder muren.')}`,
    'g-opnieuw': () => BLAD['g-kamers'](),
    menu: () => BLAD.kaart(),
    verwijder: () => BLAD.kaart(),
    omgezet: () => `<header><h3>Woonkamer</h3><span>2 zones</span></header><p class="ht-zin">Woonkamer en Keuken, met een stippellijn ertussen.</p>
      ${rij({ ik: 'woonkamer', b: 'Woonkamer', s: 'zone · Nest', em: '20,5°' })}
      ${rij({ ik: 'keuken', b: 'Keuken', s: `zone · ${apparaten(4)}`, em: '19,5°' })}
      <p class="ht-voet">Was een lijn in de woonkamer. Nu twee vakken: dezelfde zones, alleen anders getekend.</p>`,
  };

  function vraag() {
    const v = $('vraag');
    let s = '';
    if (st.stand === 'straat') s = `<span class="hb-ik">${ik('oprit')}</span><span class="hb-tekst"><b>Waar is de straat?</b><span>De kaarten vonden je huis, maar niet de straat. Tik de kant waar de straat is.</span></span>`;
    if (st.stand === 'panelen') s = `<span class="hb-ik">${ik('panelen')}</span><span class="hb-tekst"><b>Waar liggen de panelen dan?</b><span>Op de uitbouw liggen 3 panelen van veld C.</span></span><span class="hb-knoppen"><button type="button" data-doe="stand:vorm-vak">Laat staan</button><button type="button">Op het huis</button><button type="button" class="hb-hoofd">Op de garage</button></span>`;
    v.className = `ho-vraag${st.stand === 'panelen' ? ' fout' : ''}`;
    v.innerHTML = s;
    v.hidden = !s;
  }

  function uitleg() {
    const hand = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M12 10.5V9a1.5 1.5 0 0 1 3 0v2"/><path d="M15 11a1.5 1.5 0 0 1 3 0v3.5c0 3.6-2.2 6-5.6 6-2.4 0-3.7-.9-5-2.9L5 14.3c-.6-1 .6-2.2 1.6-1.4L9 15"/></svg>';
    const T_ = {
      leeg: 'Kies hoe je begint.',
      zoekt: 'Even geduld: de kaarten zoeken.',
      straat: 'Tik de kant van de straat.',
      erf: 'Sleep op een lege plek om een vak te tekenen. Het hoort bij Buiten.',
      'erf-teken': 'Sleep op een lege plek om een vak te tekenen. Het hoort bij Buiten.',
      kamer: 'Sleep op een lege plek om een kamer of zone te tekenen.',
      zone: 'Tik een muur: muur of stippellijn.',
      omgezet: 'Tik een vak om het te veranderen.',
      lampgroep: 'Tik een lamp. Sleep hem naar de plek waar hij hangt.',
      lamp: 'Sleep de lamp naar de plek waar hij hangt.',
      omtrek: 'Tik een deel en zeg wat het is, of sleep in het lage deel een vak.',
      'omtrek-klaar': 'Tik een vak om het te veranderen.',
      aangepast: 'Sleep een hoek of kant. Wat afwijkt van de kaart, staat erbij.',
      'erf-aangepast': 'Sleep een kant van de grens. Wat afwijkt van het kadaster, staat erbij.',
      'g-vorm': 'Tik een deel. Sleep een hoek of kant om de maat te veranderen.',
      'g-deel': 'Sleep een hoek of kant om de maat te veranderen.',
      'g-knip': 'Sleep van muur tot muur om het gebouw in delen te knippen.',
      'g-dak': 'Tik een deel en kies zijn dak en hoogte.',
      'g-kamers': 'Tik het lege deel en zeg wat het is, of sleep er eerst een vak in.',
      'g-kamers-klaar': 'Tik een ruimte om hem te veranderen.',
      'g-opnieuw': 'Tik het lege deel en zeg wat het is, of sleep er eerst een vak in.',
      'g-erf': 'Sleep op een lege plek om een vak te tekenen. Het hoort bij Buiten.',
    };
    $('uitleg').innerHTML = `${hand}<span>${T_[st.stand] || 'Sleep op een lege plek om een vak te tekenen. Het hoort bij het huis.'}</span>`;
  }

  /* ------------------------------------------------- de laag over de pagina */

  const MINI_HUIS = {
    kaart: '<svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true"><rect x="2" y="2" width="116" height="76" rx="6" fill="rgb(110 231 183 / 0.06)" stroke="#6ee7b7" stroke-dasharray="4 3"/><rect x="34" y="32" width="30" height="30" fill="rgb(111 211 255 / 0.18)" stroke="#eef3f7" stroke-width="1.6"/><rect x="64" y="32" width="16" height="30" fill="rgb(111 211 255 / 0.1)" stroke="#eef3f7" stroke-width="1.4"/><rect x="34" y="18" width="30" height="14" fill="rgb(111 211 255 / 0.1)" stroke="#eef3f7" stroke-width="1.4"/><rect x="40" y="6" width="14" height="8" fill="rgb(214 226 238 / 0.2)" stroke="#eef3f7" stroke-width="1"/></svg>',
    standaard: '<svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true"><path d="M30 38 60 14l30 24" fill="none" stroke="#eef3f7" stroke-width="2" stroke-linejoin="round"/><rect x="36" y="38" width="48" height="36" fill="rgb(111 211 255 / 0.14)" stroke="#eef3f7" stroke-width="1.6"/><line x1="36" y1="56" x2="84" y2="56" stroke="rgb(255 255 255 / 0.5)"/><line x1="60" y1="38" x2="60" y2="74" stroke="rgb(255 255 255 / 0.5)"/></svg>',
    zelf: '<svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true"><defs><pattern id="tt-mr" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="rgb(255 255 255 / 0.25)"/></pattern></defs><rect x="2" y="2" width="116" height="76" rx="6" fill="url(#tt-mr)"/><rect x="30" y="22" width="44" height="38" fill="rgb(247 181 72 / 0.12)" stroke="#f7b548" stroke-width="1.8" stroke-dasharray="5 4"/><circle cx="74" cy="60" r="4" fill="#0b1424" stroke="#f7b548" stroke-width="2"/></svg>',
  };
  function laag() {
    const box = $('laag');
    let o = '';
    let smal = false;
    if (st.stand === 'leeg') {
      const m = [
        ['zoekt', 'Van de kaart', 'Zoekt je huis, het erf en de straat op. Wat de kaart niet weet, vraagt SunArc.', MINI_HUIS.kaart, true],
        ['standaard', 'Standaardhuis', 'Een huis van 6 × 8 m met twee etages. Daarna pas je het aan.', MINI_HUIS.standaard],
        ['zelf', 'Zelf tekenen', 'Een leeg vel op ruitjes. Je tekent vak voor vak.', MINI_HUIS.zelf],
      ];
      o = `<h2>Hoe wil je beginnen?</h2><p>Je kunt daarna alles aanpassen.</p>
        <div class="ho-manieren">${m.map(([id, n, z, plaat, best]) => `<button type="button" class="ho-manier${best ? ' aan' : ''}" data-doe="stand:${id === 'zoekt' ? 'zoekt' : 'leeg'}"><span class="plaat">${plaat}</span>${best ? '<span class="aanbevolen">Het snelst</span>' : ''}<b>${n}</b><span>${z}</span></button>`).join('')}</div>`;
    } else if (st.stand === 'verwijder') {
      smal = true;
      o = `<h2>Je huis definitief verwijderen?</h2><p>De hele tekening gaat weg. Daarna kies je opnieuw: Van de kaart, Standaardhuis of Zelf tekenen.</p>
        <div class="ho-twee">
          <div><h3>Dit gaat weg</h3><ul class="ho-lijst weg"><li><b>Vorm en dak:</b> huis, uitbouw, garage, bijkeuken</li><li><b>Etages, kamers en zones</b> in de tekening</li><li><b>Erf:</b> grens, oprit, schuur</li><li>Deuren, ramen en plekken van apparaten</li></ul></div>
          <div><h3>Dit blijft</h3><ul class="ho-lijst"><li>Je ruimtes in Home Assistant, met hun apparaten</li><li>Klimaat, comfort en regeling</li><li>Panelen en metingen. Waar de panelen liggen, vraagt SunArc opnieuw.</li></ul></div>
        </div>
        <div class="ho-knoppen"><button type="button" data-doe="stand:kaart">Annuleer</button><button type="button" class="rood" data-doe="stand:leeg">Definitief verwijderen</button></div>`;
    } else if (st.stand === 'g-opnieuw') {
      smal = true;
      o = `<h2>Je huis is opgeruimd</h2><p>Vorm gaat nu alleen over de buitenkant. Wat erin zit, zeg je bij Etages en kamers.</p>
        <ul class="ho-lijst anders">
          <li><b>De garage en de uitbouw</b> noemde je bij Vorm. Ze staan nu als leeg deel bij Etages en kamers: noem ze daar opnieuw. Hun apparaten blijven in Home Assistant.</li>
          <li><b>De schuur</b> noem je voortaan bij Erf.</li>
          <li><b>Maten en daken</b> blijven zoals ze waren.</li>
        </ul>
        <div class="ho-knoppen"><button type="button" class="hoofd" data-doe="sluit">Noem ze nu</button></div>`;
    } else if (st.stand === 'omgezet') {
      smal = true;
      o = `<h2>Je huis is eenvoudiger geworden</h2><p>Na de update tekent Je huis alles op één manier. Je tekening is omgezet; er is niets weg.</p>
        <ul class="ho-lijst anders">
          <li><b>Keuken en Meterkast</b> waren eigen namen. Nu zijn het de ruimtes uit Home Assistant: hun ${apparaten(6)} staan erin.</li>
          <li><b>De lijn in de woonkamer</b> is nu een vak Keuken: een zone van de woonkamer, met een stippellijn.</li>
          <li><b>De uitbouw</b> was door SunArc geschat voor de panelen van veld C. Nu is het een gewoon vak: weghalen kan.</li>
        </ul>
        <div class="ho-knoppen"><button type="button" class="hoofd" data-doe="sluit">Bekijk</button></div>`;
    }
    if (!o || st.gesloten) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.classList.toggle('tel-laag', TEL);
    const sluit = st.stand === 'leeg' ? '' : '<button type="button" class="sluit" aria-label="Sluiten" data-doe="sluit">×</button>';
    box.innerHTML = `<div class="ho-kaart${smal ? ' smal' : ''}" role="dialog">${sluit}${o}</div>`;
  }

  function alles() {
    kop();
    links();
    vraag();
    $('blad').innerHTML = BLAD[st.stand]();
    uitleg();
    laag();
    requestAnimationFrame(tekening);
    const sel = $('schets-kies');
    if (sel) sel.value = st.stand;
    history.replaceState(null, '', `#${st.stand}`);
  }

  function doe(actie) {
    const [a, v] = actie.split(':');
    if (a === 'stand') zet(v);
    else if (a === 'straat') zet('kaart');
    else if (a === 'sluit') st.gesloten = true;
    else if (a === 'kies') {
      if (st.stand.startsWith('g-')) {
        if (st.tab === 'vorm' && v === 'laag') zet('g-deel');
        else if (st.tab === 'vorm' && v === 'huis') zet('g-vorm'), (st.kies = 'huis');
        else if (st.tab === 'kamers' && v === 'laag') zet('g-kamers');
        else if (st.tab === 'kamers' && v === 'garage') zet('g-kamers-klaar');
        else st.kies = v;
      } else if (st.stand === 'omtrek' && v === 'laag') zet('omtrek-garage');
      else if (st.stand.startsWith('omtrek') || st.stand === 'aangepast') {
        if (v === 'uitbouw' && st.stand === 'omtrek-klaar') zet('aangepast');
        else st.kies = v;
      } else if (st.tab === 'vorm' && ['garage', 'huis', 'bijkeuken'].includes(v)) zet('vorm-vak');
      else if (st.tab === 'vorm' && v === 'uitbouw') zet('panelen');
      else if (st.tab === 'erf' && v === 'schuur') zet('erf');
      else if (st.tab === 'kamers' && v === 'keuken') zet(st.zone ? 'zone' : 'kamer');
      else st.kies = v;
    } else if (a === 'lamp') {
      zet('lamp');
      st.kies = v;
      st.soort = lamp(v).soort;
    } else if (a === 'soort') {
      st.soort = v;
    } else if (a === 'muur') {
      if (st.stand !== 'zone') zet('zone');
      st.open = { ...st.open, [v]: !st.open[v] };
    } else if (a === 'tab') {
      if (st.stand.startsWith('g-')) zet({ vorm: 'g-vorm', dak: 'g-dak', kamers: 'g-kamers', erf: 'g-erf', apparaten: 'lampgroep' }[v]);
      else if (v === 'vorm') zet('kaart');
      else if (v === 'erf') zet('erf');
      else if (v === 'kamers') zet('omgezet'), (st.gesloten = true);
      else if (v === 'apparaten') zet('lampgroep');
      else return;
    } else return;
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
    zet(STANDEN.some((x) => x[0] === h) ? h : 'leeg');
    document.addEventListener('click', (e) => {
      if (e.target.closest('#begin')) { zet(st.stand === 'menu' ? 'kaart' : st.stand === 'leeg' ? 'leeg' : 'menu'); alles(); return; }
      const t = e.target.closest('[data-doe]');
      if (!t || !t.dataset.doe || e.target.closest('.ho-schets')) return;
      doe(t.dataset.doe);
    });
    window.addEventListener('resize', () => requestAnimationFrame(tekening));
    window.addEventListener('hashchange', () => { const n = location.hash.slice(1); if (n !== st.stand && STANDEN.some((x) => x[0] === n)) { zet(n); alles(); } });
    schets();
    alles();
  }

  global.huisTekentafel = { start };
})(window);
