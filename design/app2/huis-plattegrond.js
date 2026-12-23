/*
 * Een plattegrond onder je tekening (schets, 23 december 2026, gekozen door Ricardo: een foto of pdf, want dat
 * werkt voor iedereen). Je legt hem onder de tekentafel, zet vier punten op de hoeken van je huis, en trekt de
 * kamers over. Omdat SunArc de vorm van je huis al kent, kloppen maat, draaiing en een scheve foto dan meteen.
 *
 * Onder de schets draait de echte tekenaar (kit/huistekenen.js): overtrekken kan dus echt. Het huis en de
 * plattegrond zijn verzonnen.
 *
 * Standen in het adres: (zonder) de vraag, #kiezen, #bladzijde, #hoeken, #foto (een scheve foto), #trekken,
 * #half, #klaar, #boven (de eerste verdieping). Zonder stand loop je het van voor tot achter door.
 */
(function (global) {
  'use strict';
  const TEL = document.body.classList.contains('is-tel');
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const lijn = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IK = {
    plan: lijn('<path d="M4 4h16v16H4z"/><path d="M4 11h7V4M11 15v5M15 11h5"/>'),
    bestand: lijn('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'),
    foto: lijn('<path d="M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.6"/>'),
    telefoon: lijn('<rect x="7" y="3" width="10" height="18" rx="2.4"/><path d="M11 18h2"/>'),
    oog: lijn('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'),
    slot: lijn('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    wijs: lijn('<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M12 10.5V9a1.5 1.5 0 0 1 3 0v2"/><path d="M15 11a1.5 1.5 0 0 1 3 0v4a6 6 0 0 1-6 6h-.5a5 5 0 0 1-4-2l-3-4.2a1.5 1.5 0 0 1 2.4-1.8L9 15"/>'),
  };

  /* ---------- het verzonnen huis: 10 bij 7,6 meter met een uitbouw achter */
  const hoofd = { id: 'hoofd', soort: 'hoofdhuis', naam: 'Hoofdhuis', u: 0, v: 0, b: 10, d: 7.6, dak: 'zadeldak' };
  const uitbouw = { id: 'uitbouw', soort: 'uitbouw', naam: 'Uitbouw', u: 5.4, v: 7.6, b: 4.6, d: 2.6, dak: 'plat dak' };
  const HUIS = {
    maat: { breed: 10, diep: 10.2 },
    bron: '3d',
    bronnen: { '3d': { naam: '3D-kaart van Nederland', vond: 'Gevonden: huis en uitbouw', weet: 'Omtrek, hoogte en dak, gemeten', gemeten: true, hoogte: 'goot 5,8 m · nok 9,1 m', goot: 5.8, nok: 9.1, blokken: [hoofd, uitbouw] } },
    etages: [
      { id: 'zolder', naam: 'Zolder', kort: 'Zolder', hoogte: 3.3, blokken: [hoofd] },
      { id: 'eerste', naam: 'Eerste verdieping', kort: '1e', hoogte: 2.7, blokken: [hoofd] },
      { id: 'bg', naam: 'Begane grond', kort: 'Begane grond', hoogte: 2.7, blokken: [hoofd, uitbouw] },
    ],
    kamers: [
      { id: 'woonkamer', naam: 'Woonkamer', soort: 'woonkamer', etage: 'bg' },
      { id: 'eetkamer', naam: 'Eetkamer', soort: 'eetkamer', etage: 'bg' },
      { id: 'keuken', naam: 'Keuken', soort: 'keuken', etage: 'bg' },
      { id: 'hal', naam: 'Hal', soort: 'hal', etage: 'bg' },
      { id: 'slaapkamer', naam: 'Slaapkamer', soort: 'slaapkamer', etage: 'eerste' },
      { id: 'badkamer', naam: 'Badkamer', soort: 'badkamer', etage: 'eerste' },
      { id: 'werkkamer', naam: 'Werkkamer', soort: 'werkkamer', etage: 'eerste' },
      { id: 'zolderkamer', naam: 'Zolder', soort: 'zolder', etage: 'zolder' },
    ],
    begin: {}, verborgen: 0, apparaten: [],
  };
  /** De hoeken waar de punten op horen, met de klok mee vanaf links voor (in meters). */
  const HOEKEN = { bg: [[0, 0], [10, 0], [10, 10.2], [0, 7.6]], eerste: [[0, 0], [10, 0], [10, 7.6], [0, 7.6]], zolder: [[0, 0], [10, 0], [10, 7.6], [0, 7.6]] };
  const OMTREK = { bg: [[0, 0], [10, 0], [10, 10.2], [5.4, 10.2], [5.4, 7.6], [0, 7.6]], eerste: [[0, 0], [10, 0], [10, 7.6], [0, 7.6]], zolder: [[0, 0], [10, 0], [10, 7.6], [0, 7.6]] };
  /** Wat je overtrekt, in ruitjes van 10 cm: x0, y0, x1, y1 en wat het is. */
  const KAMERS_BG = [[0, 44, 42, 76, { kamer: 'keuken' }], [22, 0, 42, 44, { kamer: 'hal' }], [0, 20, 22, 44, { naam: 'Bijkeuken', soort: 'bijkeuken' }], [0, 0, 12, 20, { naam: 'Toilet', soort: 'toilet' }], [12, 0, 22, 20, { naam: 'Meterkast', soort: 'berging' }], [22, 19, 32, 44, { naam: 'Trap', soort: 'trap' }]];

  /* ---------- de plattegrond zelf: een vel van 1000 bij 1000, 70 punten per meter */
  const VEL = 1000;
  const S = 70;
  const px = (u) => 150 + u * S;
  const py = (v) => 900 - v * S;
  const muur = (d, w) => `<path d="${d}" fill="none" stroke="#1c1c1c" stroke-width="${w}" stroke-linejoin="miter" stroke-linecap="square"/>`;
  const pad = (punten, dicht) => punten.map(([u, v], i) => `${i ? 'L' : 'M'}${px(u)} ${py(v)}`).join('') + (dicht ? 'Z' : '');
  const naam = (u, v, t, maat) => `<text x="${px(u)}" y="${py(v)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="19" font-weight="700" fill="#222">${t}</text>${maat ? `<text x="${px(u)}" y="${py(v) + 20}" text-anchor="middle" font-family="Arial, sans-serif" font-size="15" fill="#444">${maat}</text>` : ''}`;
  /** Een gat in een muur: een raam (twee dunne lijnen) of een deur met zijn boog. */
  const raam = (as, op, van, tot) => as === 'v' ? `<path d="M${px(van)} ${py(op)}H${px(tot)}" stroke="#fff" stroke-width="16"/><path d="M${px(van)} ${py(op) - 5}H${px(tot)}M${px(van)} ${py(op) + 5}H${px(tot)}M${px(van)} ${py(op) - 7}v14M${px(tot)} ${py(op) - 7}v14" stroke="#1c1c1c" stroke-width="2"/>` : `<path d="M${px(op)} ${py(van)}V${py(tot)}" stroke="#fff" stroke-width="16"/><path d="M${px(op) - 5} ${py(van)}V${py(tot)}M${px(op) + 5} ${py(van)}V${py(tot)}M${px(op) - 7} ${py(van)}h14M${px(op) - 7} ${py(tot)}h14" stroke="#1c1c1c" stroke-width="2"/>`;
  const deur = (as, op, van, tot, kant) => {
    const w = Math.abs(tot - van) * S;
    if (as === 'v') return `<path d="M${px(van)} ${py(op)}H${px(tot)}" stroke="#fff" stroke-width="18"/><path d="M${px(van)} ${py(op)}v${kant * w}A${w} ${w} 0 0 ${kant * (tot - van) < 0 ? 1 : 0} ${px(tot)} ${py(op)}" fill="none" stroke="#666" stroke-width="2"/>`;
    return `<path d="M${px(op)} ${py(van)}V${py(tot)}" stroke="#fff" stroke-width="18"/><path d="M${px(op)} ${py(van)}h${kant * w}A${w} ${w} 0 0 ${kant * (tot - van) > 0 ? 0 : 1} ${px(op)} ${py(tot)}" fill="none" stroke="#666" stroke-width="2"/>`;
  };
  const meubel = (u, v, b, d, r = 6) => `<rect x="${px(u)}" y="${py(v + d)}" width="${b * S}" height="${d * S}" rx="${r}" fill="none" stroke="#999" stroke-width="2"/>`;
  const treden = (u, v, b, d, n) => Array.from({ length: n }, (_, i) => `M${px(u)} ${py(v + (d * (i + 1)) / n)}h${b * S}`).join('');
  const maatlijn = (x0, y0, x1, y1, t) => `<path d="M${x0} ${y0}L${x1} ${y1}" stroke="#777" stroke-width="1.5"/><text x="${(x0 + x1) / 2}" y="${(y0 + y1) / 2 - 7}" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" fill="#555"${x0 === x1 ? ` transform="rotate(-90 ${(x0 + x1) / 2} ${(y0 + y1) / 2})"` : ''}>${t}</text>`;
  const vel = (kop, in_) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VEL} ${VEL}" width="${VEL}" height="${VEL}"><rect width="${VEL}" height="${VEL}" fill="#fff"/><text x="150" y="92" font-family="Arial, sans-serif" font-size="34" font-weight="700" fill="#222">${kop}</text>${in_}</svg>`;
  const VELLEN = {
    bg: vel('Begane grond', `
      ${meubel(6.2, 0.9, 2.4, 0.95, 14)}${meubel(6.6, 2.3, 1.5, 0.8, 4)}${meubel(9.35, 2.6, 0.45, 2.2, 3)}${meubel(6.7, 8.2, 2.1, 1.1, 5)}${meubel(0.15, 5, 0.65, 2.4, 2)}${meubel(0.15, 6.8, 3, 0.65, 2)}${meubel(0.3, 1.2, 0.55, 0.65, 14)}
      <path d="${treden(2.2, 1.9, 1, 2.5, 11)}" stroke="#999" stroke-width="2"/>
      ${muur(pad([[4.2, 0], [4.2, 7.6]]), 8)}${muur(pad([[0, 4.4], [4.2, 4.4]]), 8)}${muur(pad([[2.2, 0], [2.2, 4.4]]), 8)}${muur(pad([[0, 2], [2.2, 2]]), 8)}${muur(pad([[1.2, 0], [1.2, 2]]), 8)}${muur(pad([[3.2, 1.9], [3.2, 4.4]]), 5)}${muur(pad([[5.4, 7.6], [6.3, 7.6]]), 8)}${muur(pad([[9.1, 7.6], [10, 7.6]]), 8)}
      ${muur(pad(OMTREK.bg, true), 14)}
      ${raam('v', 0, 5.4, 8.6)}${raam('u', 10, 1, 3.4)}${raam('v', 7.6, 0.8, 3)}${raam('v', 10.2, 6.2, 9.2)}${raam('u', 0, 0.8, 1.3)}
      ${deur('v', 0, 2.5, 3.5, -1)}${deur('u', 4.2, 1.7, 0.8, 1)}${deur('v', 4.4, 3.35, 4.1, -1)}${deur('v', 2, 0.3, 1, -1)}${deur('u', 4.2, 5.4, 6.3, 1)}${deur('u', 0, 3.7, 2.8, 1)}
      ${naam(7.1, 4.3, 'Woonkamer', '5,80 × 7,60')}${naam(7.75, 9.5, 'Eetkamer', '4,60 × 2,60')}${naam(2.35, 5.7, 'Keuken', '4,20 × 3,20')}${naam(3.2, 1.2, 'Hal')}${naam(1.1, 2.4, 'Bijkeuken')}${naam(0.62, 0.7, 'Toilet')}${naam(1.7, 0.95, 'MK')}
      ${maatlijn(150, 958, 850, 958, '10,00 m')}${maatlijn(905, 900, 905, 186, '10,20 m')}`),
    eerste: vel('Eerste verdieping', `
      ${meubel(1.1, 5, 1.8, 2.1, 6)}${meubel(6.9, 5.2, 1.6, 2.1, 6)}${meubel(7.6, 0.25, 2.1, 0.75, 4)}${meubel(0.3, 0.4, 0.8, 1.7, 16)}
      <path d="${treden(3.6, 0.9, 1, 2.5, 11)}" stroke="#999" stroke-width="2"/>
      ${muur(pad([[4.8, 4.4], [4.8, 7.6]]), 8)}${muur(pad([[0, 4.4], [10, 4.4]]), 8)}${muur(pad([[3.2, 0], [3.2, 4.4]]), 8)}${muur(pad([[5.9, 0], [5.9, 4.4]]), 8)}
      ${muur(pad(OMTREK.eerste, true), 14)}
      ${raam('v', 0, 6.8, 9)}${raam('v', 7.6, 1.2, 3.4)}${raam('v', 7.6, 6.4, 8.6)}${raam('v', 0, 1.2, 2)}
      ${deur('v', 4.4, 3.4, 4.3, -1)}${deur('v', 4.4, 5, 5.8, -1)}${deur('u', 3.2, 3.9, 3.1, -1)}${deur('u', 5.9, 3.9, 3.1, 1)}
      ${naam(2.4, 4.75, 'Slaapkamer 1', '')}${naam(7.7, 4.75, 'Slaapkamer 2', '')}${naam(1.9, 2.6, 'Badkamer')}${naam(5.1, 2, 'Overloop')}${naam(7.9, 2.3, 'Slaapkamer 3')}
      ${maatlijn(150, 958, 850, 958, '10,00 m')}${maatlijn(905, 900, 905, 368, '7,60 m')}`),
    zolder: vel('Zolder', `
      <path d="${pad([[0, 1.6], [10, 1.6]])}${pad([[0, 6], [10, 6]])}" stroke="#999" stroke-width="2" stroke-dasharray="12 9" fill="none"/>
      ${muur(pad([[4.6, 0], [4.6, 7.6]]), 8)}${muur(pad(OMTREK.eerste, true), 14)}${raam('u', 0, 2.8, 4.6)}${raam('u', 10, 2.8, 4.6)}
      ${naam(7.3, 3.7, 'Zolderkamer')}${naam(2.3, 3.7, 'Berging')}${maatlijn(150, 958, 850, 958, '10,00 m')}`),
    kaart: vel('Ligging', `
      <path d="M0 760C260 700 700 830 1000 740M300 1000C330 700 260 400 380 160M700 160L760 1000" stroke="#bbb" stroke-width="26" fill="none"/>
      <path d="M410 420h90v70h-90zM540 440h80v90h-80zM420 580h110v70h-110zM800 420h90v80h-90zM120 420h100v80h-100z" fill="#ddd" stroke="#999" stroke-width="3"/><path d="M540 580h90v80h-90z" fill="#e2735d" stroke="#8b3a2b" stroke-width="3"/>`),
  };
  const url = (e) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(VELLEN[e])}`;

  /* ---------- van vier punten naar vier hoeken */
  /** De 3 bij 3 die `van` (vier punten) op `naar` legt. */
  function homografie(van, naar) {
    const A = [];
    van.forEach(([x, y], i) => {
      const [X, Y] = naar[i];
      A.push([x, y, 1, 0, 0, 0, -X * x, -X * y, X], [0, 0, 0, x, y, 1, -Y * x, -Y * y, Y]);
    });
    for (let i = 0; i < 8; i++) {
      let p = i;
      for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
      [A[i], A[p]] = [A[p], A[i]];
      if (Math.abs(A[i][i]) < 1e-12) return null;
      for (let r = 0; r < 8; r++) {
        if (r === i) continue;
        const f = A[r][i] / A[i][i];
        for (let c = i; c < 9; c++) A[r][c] -= f * A[i][c];
      }
    }
    return [...A.map((r, i) => r[8] / r[i]), 1];
  }
  const pas = (h, [x, y]) => {
    const w = h[6] * x + h[7] * y + h[8];
    return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w];
  };
  const alsCss = (h) => `matrix3d(${[h[0], h[3], 0, h[6], h[1], h[4], 0, h[7], 0, 0, 1, 0, h[2], h[5], 0, h[8]].map((n) => n.toFixed(9)).join(',')})`;

  /* ---------- de twee beelden: een bladzijde van de pdf, en een scheve foto op tafel */
  const SCHEEF = homografie([[0, 0], [VEL, 0], [VEL, VEL], [0, VEL]], [[232, 96], [1010, 34], [1118, 918], [96, 846]]);
  const BEELD = {
    pdf: { b: VEL, h: VEL, html: (e) => `<img src="${url(e)}" width="${VEL}" height="${VEL}" alt="" draggable="false">`, punt: (p) => p },
    foto: { b: 1200, h: 960, html: (e) => `<div style="width:1200px;height:960px;background:linear-gradient(115deg,#8a6a4c,#6f5239 55%,#594029)"></div><img src="${url(e)}" width="${VEL}" height="${VEL}" alt="" draggable="false" style="transform:${alsCss(SCHEEF)};filter:sepia(0.18) brightness(0.9);box-shadow:0 12px 40px rgb(0 0 0 / 0.5)">`, punt: (p) => pas(SCHEEF, p) },
  };
  const goed = (bron, etage) => HOEKEN[etage].map(([u, v]) => BEELD[bron].punt([px(u), py(v)]));

  /* ---------- de stand van de schets */
  const adres = location.hash.slice(1);
  const st = { stap: 'vraag', bron: 'pdf', etage: 'bg', aan: true, zicht: 85, vraagWeg: false, punten: null };
  let t = null;
  const zijn = { bg: 'Begane grond', eerste: 'Eerste verdieping', zolder: 'Zolder', '': 'Niet gebruiken' };
  const bladen = [{ e: 'bg', voor: 'bg' }, { e: 'eerste', voor: 'eerste' }, { e: 'zolder', voor: 'zolder' }, { e: 'kaart', voor: '' }];
  /** De punten zoals SunArc ze neerzet: bij elke hoek in de buurt, jij zet ze goed. */
  const begin = () => goed(st.bron, 'bg').map(([x, y], i) => [x + [46, -52, -40, 55][i], y + [-48, -40, 58, 44][i]]);

  /* ---------- de plattegrond onder de tekening */
  function kijk() {
    const m = /translate\(([-\d.]+) ([-\d.]+)\) scale\(([-\d.]+)/.exec($('tekening').querySelector('[data-l="vlak"] > g')?.getAttribute('transform') ?? '');
    return m ? { ox: Number(m[1]), oy: Number(m[2]), k: Number(m[3]) * 10 } : null;
  }
  /** Van meters naar het scherm: een ruitje is 10 cm en de rand van de tekentafel is 30 ruitjes. */
  const opScherm = (q, [u, v]) => [q.ox + (u + 3) * q.k, q.oy - (v + 3) * q.k];
  /** Een beeld onder een tekening: `naar` zijn de vier hoeken van je huis op het scherm. */
  function legOnder(laag, etage, punten, scherm) {
    const h = homografie(punten, HOEKEN[etage].map(scherm));
    const sleutel = `${st.bron}|${etage}`;
    if (laag.dataset.wat !== sleutel) {
      laag.dataset.wat = sleutel;
      laag.innerHTML = `<div class="pg-beeld pg-licht" style="width:${BEELD[st.bron].b}px;height:${BEELD[st.bron].h}px">${BEELD[st.bron].html(etage)}</div>`;
    }
    if (h) laag.firstElementChild.style.transform = alsCss(h);
  }
  const heeft = (e) => !!st.punten && (st.bron === 'foto' ? e === 'bg' : bladen.some((b) => b.voor === e));
  function onder() {
    const laag = $('plattegrond');
    const e = t.st.etage;
    const aan = st.stap === 'trekken' && st.aan && t.st.stand === 'kamers' && heeft(e);
    laag.hidden = !aan;
    $('getekend').hidden = !aan;
    document.body.classList.toggle('pg-aan', aan);
    const q = kijk();
    if (!aan || !q) return;
    const punten = e === 'bg' ? st.punten : HOEKEN[e].map((p) => pas(homografie(HOEKEN.bg, st.punten), p));
    legOnder(laag, e, punten, (p) => opScherm(q, p));
    laag.style.opacity = st.zicht / 100;
    // De kamers die al een naam hebben, rij voor rij uit de ruitjes.
    const v = t.vloer();
    const af = new Set(Object.entries(v.ruimtes).filter(([, x]) => t.naamVan(x)).map(([id]) => Number(id)));
    let pd = '';
    for (let y = 0; y < v.H; y++) {
      for (let x = 0, van = -1; x <= v.W; x++) {
        const in_ = x < v.W && af.has(v.cel[y * v.W + x]);
        if (in_ && van < 0) van = x;
        if (!in_ && van >= 0) {
          const [x0, y0] = opScherm(q, [van / 10 - 3, (y + 1) / 10 - 3]);
          pd += `M${x0.toFixed(1)} ${(y0 - 0.3).toFixed(1)}h${(((x - van) * q.k) / 10).toFixed(1)}v${(q.k / 10 + 0.6).toFixed(1)}H${x0.toFixed(1)}Z`;
          van = -1;
        }
      }
    }
    $('getekend').style.clipPath = pd ? `path('${pd}')` : 'inset(100%)';
    // Alleen wat binnen je huis ligt, met een randje eromheen.
    const om = OMTREK[e].map((p) => opScherm(q, p));
    const r = 0.35 * q.k;
    const mx = om.reduce((s, p) => s + p[0], 0) / om.length;
    const my = om.reduce((s, p) => s + p[1], 0) / om.length;
    laag.style.clipPath = `polygon(${om.map(([x, y]) => `${(x + Math.sign(x - mx) * r).toFixed(1)}px ${(y + Math.sign(y - my) * r).toFixed(1)}px`).join(',')})`;
  }

  /* ---------- de vier hoeken */
  let maatFoto = { k: 1, x: 0, y: 0 };
  const cijfer = (x, y, i, r = 9) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#0b78b8" stroke="#fff" stroke-width="1.5"/><text x="${x}" y="${y + r * 0.42}" text-anchor="middle" font-family="Figtree, sans-serif" font-size="${r * 1.25}" font-weight="700" fill="#fff">${i + 1}</text>`;
  function tekenPassen(bezig = null) {
    const el = $('foto');
    const B = BEELD[st.bron];
    const r = el.getBoundingClientRect();
    const onderrand = TEL ? 22 : 0;
    const k = Math.min(r.width / B.b, (r.height - onderrand) / B.h);
    maatFoto = { k, x: (r.width - B.b * k) / 2, y: (r.height - onderrand - B.h * k) / 2 };
    const op = ([x, y]) => [maatFoto.x + x * k, maatFoto.y + y * k];
    const p = st.punten.map(op);
    const veld = el.querySelector('.pg-beeld');
    if (veld.dataset.wat !== st.bron) {
      veld.dataset.wat = st.bron;
      veld.innerHTML = B.html('bg');
      Object.assign(veld.style, { width: `${B.b}px`, height: `${B.h}px` });
    }
    veld.style.transform = `translate(${maatFoto.x}px, ${maatFoto.y}px) scale(${k})`;
    // Je huis zoals SunArc het kent, over de plattegrond: vallen de muren samen, dan klopt het.
    const h = homografie(HOEKEN.bg, st.punten);
    const om = h ? OMTREK.bg.map((q) => op(pas(h, q))) : p;
    el.querySelector('svg').innerHTML = `<path d="M${om.map((q) => q.map((n) => n.toFixed(1)).join(' ')).join('L')}Z" fill="rgb(11 120 184 / 0.1)" stroke="#fff" stroke-width="5"/><path d="M${om.map((q) => q.map((n) => n.toFixed(1)).join(' ')).join('L')}Z" fill="none" stroke="#0b78b8" stroke-width="2.5"/>`;
    el.querySelectorAll('.pg-punt').forEach((b, i) => {
      b.style.left = `${p[i][0]}px`;
      b.style.top = `${p[i][1]}px`;
      // Het cijfer staat aan de buitenkant van de hoek, zodat het de hoek vrij laat.
      const [links, boven] = [i === 0 || i === 3, i >= 2];
      Object.assign(b.firstElementChild.style, { left: links ? '-8px' : '42px', top: boven ? '-8px' : '42px' });
    });
    // De loep: wat onder je vinger ligt, groter en ernaast.
    const loep = $('loep');
    loep.hidden = bezig == null;
    if (bezig != null) {
      const Z = k * 2.4;
      const [x, y] = p[bezig];
      const L = 148;
      const links = x > r.width / 2 ? x - L - 46 : x + 46;
      Object.assign(loep.style, { left: `${Math.max(8, Math.min(r.width - L - 8, links))}px`, top: `${Math.max(8, Math.min(r.height - L - 30, y - L / 2 - 36))}px` });
      if (loep.dataset.wat !== st.bron) {
        loep.dataset.wat = st.bron;
        loep.innerHTML = `<div class="pg-beeld" style="width:${B.b}px;height:${B.h}px">${B.html('bg')}</div>`;
      }
      const [bx, by] = st.punten[bezig];
      loep.firstElementChild.style.transform = `translate(${70 - bx * Z}px, ${70 - by * Z}px) scale(${Z})`;
    }
    // Ernaast: je huis met de plattegrond eronder, zoals je straks overtrekt.
    const kl = $('klein');
    const kr = kl.getBoundingClientRect();
    const rand = TEL ? 18 : 34;
    const kk = Math.min((kr.width - 2 * rand) / 10, (kr.height - 2 * rand) / 10.2);
    const kx = (kr.width - 10 * kk) / 2;
    const kyy = (kr.height + 10.2 * kk) / 2;
    const naar = ([u, v]) => [kx + u * kk, kyy - v * kk];
    legOnder(kl.querySelector('.pg-laag'), 'bg', st.punten, naar);
    kl.querySelector('.pg-laag').style.clipPath = `inset(${kyy - 10.2 * kk - 14}px ${kx - 14}px ${kr.height - kyy - 14}px ${kx - 14}px)`;
    const buiten = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
    kl.querySelector('svg').innerHTML = `<path d="M${OMTREK.bg.map((q) => naar(q).map((n) => n.toFixed(1)).join(' ')).join('L')}Z" fill="none" stroke="#eef3f7" stroke-width="${TEL ? 2.5 : 4}"/>${HOEKEN.bg.map((q, i) => { const [x, y] = naar(q); const d = TEL ? 8 : 14; return cijfer(x + buiten[i][0] * d, y + buiten[i][1] * d, i, TEL ? 8 : 11); }).join('')}`;
  }
  function slepen() {
    const el = $('foto');
    let pakt = null;
    const waar = (e) => {
      const r = el.getBoundingClientRect();
      return [(e.clientX - r.left - maatFoto.x) / maatFoto.k, (e.clientY - r.top - maatFoto.y) / maatFoto.k];
    };
    el.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('.pg-punt');
      if (!b) return;
      const i = Number(b.dataset.i);
      const [x, y] = waar(e);
      // Waar je hem pakt maakt niet uit: hij springt niet naar je vinger.
      pakt = { i, dx: st.punten[i][0] - x, dy: st.punten[i][1] - y };
      el.setPointerCapture(e.pointerId);
      tekenPassen(i);
      e.preventDefault();
    });
    el.addEventListener('pointermove', (e) => {
      if (!pakt) return;
      const [x, y] = waar(e);
      const B = BEELD[st.bron];
      st.punten[pakt.i] = [Math.max(0, Math.min(B.b, x + pakt.dx)), Math.max(0, Math.min(B.h, y + pakt.dy))];
      tekenPassen(pakt.i);
    });
    const los = () => { if (pakt) { pakt = null; tekenPassen(); } };
    el.addEventListener('pointerup', los);
    el.addEventListener('pointercancel', los);
    // Met de pijltjes kan het ook, een stapje per keer.
    el.addEventListener('keydown', (e) => {
      const b = e.target.closest('.pg-punt');
      const d = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key];
      if (!b || !d) return;
      e.preventDefault();
      const i = Number(b.dataset.i);
      st.punten[i] = [st.punten[i][0] + d[0], st.punten[i][1] + d[1]];
      tekenPassen(i);
    });
  }

  /* ---------- de kaarten over de pagina */
  function kaart() {
    const laag = $('laag');
    laag.classList.toggle('tel-laag', TEL);
    laag.hidden = !['kiezen', 'bladzijde'].includes(st.stap);
    if (st.stap === 'kiezen') {
      const keus = (id, ik, kop, zin, aan) => `<button type="button" class="pg-bron${aan ? ' hoofd' : ''}" data-pg="bron" data-w="${id}"><span class="ik">${IK[ik]}</span><b>${kop}</b><span>${zin}</span></button>`;
      const bestand = keus('pdf', 'bestand', 'Foto of pdf kiezen', 'Bijvoorbeeld de pdf van de makelaar.', TEL);
      const foto = keus('foto', 'foto', 'Foto maken', 'Van een plattegrond op papier. Scheef mag, dat trek je zo recht.');
      const tel = keus('telefoon', 'telefoon', 'Vanaf je telefoon', 'Open daar Je huis en kies hem. Hij komt vanzelf ook hier te staan.', true);
      laag.innerHTML = `<div class="ho-kaart" role="dialog" aria-label="Plattegrond kiezen"><button type="button" class="sluit" data-pg="sluit" aria-label="Sluiten">×</button><h2>Waar is je plattegrond?</h2><p>Vaak zit hij bij de papieren van de makelaar of de bouwer.</p><div class="pg-bronnen">${TEL ? bestand + foto : tel + bestand + foto}</div><p class="pg-slot">${IK.slot}<span>Hij blijft op je eigen SunArc en gaat het huis niet uit.</span></p></div>`;
    } else if (st.stap === 'bladzijde') {
      const mee = bladen.filter((b) => b.voor).length;
      laag.innerHTML = `<div class="ho-kaart" role="dialog" aria-label="Bladzijden"><button type="button" class="sluit" data-pg="sluit" aria-label="Sluiten">×</button><h2>Welke bladzijde is welke etage?</h2><p>SunArc vulde in wat erop staat. Klopt het niet, kies dan een andere etage.</p><div class="pg-bladen">${bladen.map((b, i) => `<div class="pg-pagina${b.voor ? ' mee' : ''}"><div class="vel"><img src="${url(b.e)}" alt="Bladzijde ${i + 1}"></div><select data-pg-blad="${i}" aria-label="Bladzijde ${i + 1}">${Object.entries(zijn).map(([id, n]) => `<option value="${id}"${id === b.voor ? ' selected' : ''}>${n}</option>`).join('')}</select></div>`).join('')}</div><div class="ho-knoppen"><button type="button" data-pg="kiezen">Ander bestand</button><button type="button" class="hoofd" data-pg="verder"${mee ? '' : ' disabled'}>${mee === 1 ? '1 etage gebruiken' : `${mee} etages gebruiken`}</button></div></div>`;
    } else laag.innerHTML = '';
  }

  /* ---------- alles bij elkaar */
  function pagina() {
    const passen = st.stap === 'hoeken';
    $('veld').hidden = passen && !TEL;
    $('passen').hidden = !passen;
    kaart();
    if (passen) tekenPassen(adres === 'hoeken' && !st.geraakt ? 3 : null);
    const trek = st.stap === 'trekken' && t.st.stand === 'kamers';
    $('vraag').hidden = !(st.stap === 'vraag' && !st.vraagWeg && t.st.etage === 'bg');
    $('balkje').hidden = !trek || !heeft(t.st.etage);
    $('balkje').innerHTML = `<button type="button" class="pg-oog" data-pg="oog" aria-pressed="${st.aan}">${IK.oog}<span>Plattegrond</span></button><label class="pg-schuif"><span>licht</span><input type="range" min="15" max="100" value="${st.zicht}" aria-label="Hoe goed je de plattegrond ziet"${st.aan ? '' : ' disabled'}><span>helder</span></label><button type="button" class="pg-tekstknop" data-pg="passend">${TEL ? 'Verleg' : 'Beter passend leggen'}</button>`;
    // De regel in de lijst: beginnen, of wat er nu onder ligt.
    const heb = heeft(t.st.etage);
    $('pgrij').hidden = t.st.stand !== 'kamers' || !!t.st.kies;
    $('pgrij').innerHTML = heb
      ? `<button type="button" class="ht-rij" data-pg="kiezen"><span class="ik">${IK.plan}</span><span class="t"><b>Plattegrond eronder</b><small>${st.bron === 'pdf' ? 'Uit je pdf' : 'Van je foto'}</small></span><em>Wijzig ›</em></button>`
      : `<button type="button" class="ht-rij pg-in" data-pg="kiezen"><span class="ik">${IK.plan}</span><span class="t"><b>Plattegrond eronder leggen</b><small>Een foto of pdf om over te trekken</small></span><em>+</em></button>`;
    document.querySelectorAll('[data-stand]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.stand === t.st.stand)));
    $('uitleg').innerHTML = `${IK.wijs}<span>${trek && heb && !t.st.kies ? 'Trek een vak over een kamer van de plattegrond en zeg wat het is.' : huistekenen.uitleg(t)}</span>`;
    $('terug').disabled = !t.st.terug.length;
    if (TEL) $('links').innerHTML = t.huis.etages.map((e) => `<button type="button" data-etage="${e.id}" class="${e.id === t.st.etage ? 'aan' : ''}" aria-pressed="${e.id === t.st.etage}">${esc(e.kort)}</button>`).join('');
    onder();
  }
  const naar = (stap) => { st.stap = stap; pagina(); };

  document.addEventListener('click', (e) => {
    const s = e.target.closest('[data-stand]');
    if (s && !s.disabled) return void t.zetStand(s.dataset.stand);
    const et = e.target.closest('[data-etage]');
    if (et) return void t.zetEtage(et.dataset.etage);
    const b = e.target.closest('[data-pg]');
    if (!b) return;
    const w = b.dataset.pg;
    if (w === 'vraag-weg') { st.vraagWeg = true; pagina(); }
    if (w === 'kiezen') { st.was = st.punten ? 'trekken' : 'vraag'; naar('kiezen'); }
    if (w === 'sluit') naar(st.punten && st.was === 'trekken' ? 'trekken' : 'vraag');
    if (w === 'bron') {
      st.bron = b.dataset.w === 'foto' ? 'foto' : 'pdf';
      st.punten = null;
      if (st.bron === 'pdf') naar('bladzijde');
      else { st.punten = begin(); st.geraakt = true; naar('hoeken'); }
    }
    if (w === 'verder') { st.punten = begin(); st.geraakt = true; naar('hoeken'); }
    if (w === 'past') { st.aan = true; t.zetEtage('bg'); naar('trekken'); }
    if (w === 'passend') { st.geraakt = true; naar('hoeken'); }
    if (w === 'oog') { st.aan = !st.aan; pagina(); }
  });
  document.addEventListener('change', (e) => {
    const i = e.target.dataset?.pgBlad;
    if (i == null) return;
    // Elke etage hoort bij één bladzijde: de vorige laat hem los.
    if (e.target.value) bladen.forEach((b) => { if (b.voor === e.target.value) b.voor = ''; });
    bladen[i].voor = e.target.value;
    kaart();
  });
  document.addEventListener('input', (e) => {
    if (!e.target.closest('.pg-schuif')) return;
    st.zicht = Number(e.target.value);
    onder();
  });

  function start() {
    t = huistekenen.maak($('tekening'), HUIS, { stand: 'kamers', etage: 'bg', openingen: true });
    huistekenen.paneel($('blad'), t);
    if (!TEL) huistekenen.stapel($('links'), t);
    // Papier wordt doorzichtig en inkt wordt licht: zo zie je op de donkere tafel alleen de lijnen.
    document.body.insertAdjacentHTML('beforeend', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="pg-licht" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 0.6  0 0 0 0 0.86  0 0 0 0 1  -0.5 -0.9 -0.2 1.32 0"/></filter></svg>');
    $('vraag').innerHTML = `<span class="hb-ik">${IK.plan}</span><div class="hb-tekst"><b>Heb je een plattegrond van je huis?</b><span>Leg een foto of pdf onder de tekening en trek je kamers over.</span></div><div class="hb-knoppen"><button type="button" data-pg="vraag-weg">Nee, ik teken zelf</button><button type="button" class="hb-hoofd" data-pg="kiezen">Kies plattegrond</button></div>`;
    $('foto').innerHTML = `<div class="pg-beeld"></div><svg></svg>${[0, 1, 2, 3].map((i) => `<button type="button" class="pg-punt" data-i="${i}" aria-label="Punt ${i + 1}, ${['links voor', 'rechts voor', 'rechts achter', 'links achter'][i]}"><b>${i + 1}</b></button>`).join('')}<div class="pg-loep" id="loep" hidden></div>`;
    $('zij').innerHTML = `<h2>Zet de punten op de hoeken van je huis</h2><p>${TEL ? 'Sleep ze naar de buitenmuren. Liggen de lijnen gelijk, dan past het.' : 'Sleep elk punt naar dezelfde hoek als in het huisje hieronder. Liggen de lijnen gelijk, dan past het.'}</p><div class="pg-klein" id="klein"><div class="pg-laag"></div><svg></svg></div><div class="pg-knoppen"><button type="button" class="hoofd" data-pg="past">Past, verder</button><button type="button" data-pg="kiezen">${TEL ? 'Andere' : 'Andere plattegrond'}</button></div>`;
    slepen();
    $('terug').addEventListener('click', () => t.terug());
    t.op(pagina);
    // De tekening schuift en zoomt: de plattegrond gaat mee.
    new MutationObserver(onder).observe($('tekening').querySelector('[data-l="vlak"]'), { childList: true });
    addEventListener('resize', () => requestAnimationFrame(pagina));

    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (adres === 'foto') st.bron = 'foto';
      if (['trekken', 'half', 'klaar', 'boven', 'hoeken', 'foto'].includes(adres)) {
        st.punten = goed(st.bron, 'bg');
        st.stap = adres === 'hoeken' || adres === 'foto' ? 'hoeken' : 'trekken';
        if (adres === 'hoeken') st.punten[3] = [st.punten[3][0] + 34, st.punten[3][1] + 26];
      }
      if (adres === 'kiezen' || adres === 'bladzijde') st.stap = adres;
      if (adres === 'half' || adres === 'klaar') {
        const M = t.MARGE;
        const blok = (b) => Number(Object.entries(t.vloer().ruimtes).find(([, r]) => r.blok === b)?.[0]);
        t.noem(blok('uitbouw'), { kamer: 'eetkamer' });
        t.noem(blok('hoofd'), { kamer: 'woonkamer' });
        for (const [x0, y0, x1, y1, wat] of adres === 'half' ? KAMERS_BG.slice(0, 2) : KAMERS_BG) {
          t.vak({ x0: M + x0, y0: M + y0, x1: M + x1, y1: M + y1 });
          t.noem(t.st.kies.id, wat);
        }
        t.st.terug = [];
        t.kies(null);
        if (adres === 'klaar') st.zicht = 35;
      }
      if (adres === 'boven') t.zetEtage('eerste');
      pagina();
    }));
    pagina();
    global.tekenaar = t;
  }
  global.huisPlattegrond = { start };
})(window);
