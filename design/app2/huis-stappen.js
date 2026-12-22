/*
 * Je huis stap voor stap (schets, 22 december 2026, gekozen door Ricardo): na
 * Van de kaart één keer vier vragen: de straat, de buitenkant, de kamers en het
 * erf. Daarna Je huis zoals het is. De schets werkt echt: kies de straat, teken
 * een stuk bij, kies een kamer en trek een vak, sleep de erfgrens.
 * Verzonnen huis.
 *
 * Alles staat in meters vanaf het midden van het huis (u naar rechts, v van de
 * straat af). De kamers staan in ruitjes van 10 cm, per etage.
 */
(function (global) {
  'use strict';
  const N = 160; // ruitjes per kant: 16 meter
  const CEL = 0.1;
  const MIDDEN = [1, 5];
  const r1 = (n) => Math.round(n * 10) / 10 + 0;
  const nl = (n) => r1(n).toLocaleString('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const vak = (u, v, b, d, x = {}) => ({ u: r1(u - MIDDEN[0]), v: r1(v - MIDDEN[1]), b, d, ...x });

  /* ---- het verzonnen huis, met de straat al onderaan ---- */
  const HUIS = () => ({
    delen: [vak(0, 0, 6.5, 8, { id: 'huis', naam: 'Huis', hoog: true }), vak(-4.6, 3.8, 4.6, 6.2, { id: 'laag', naam: 'Laag deel' })],
    buren: [vak(-15.4, 1.2, 7.6, 9), vak(12.6, 0.4, 7.4, 9.6)],
    erf: vak(-4.6, -5.2, 14, 26),
    los: [vak(-4.4, 16.8, 4, 3.6, { id: 'g1' }), vak(6, 17.4, 3, 3, { id: 'g2' })],
  });
  const KAMERS = [
    { naam: 'Woonkamer', etage: 'bg', kleur: '#2f7d72' },
    { naam: 'Keuken', etage: 'bg', kleur: '#8a6a2f' },
    { naam: 'Hal', etage: 'bg', kleur: '#54657a' },
    { naam: 'Toilet', etage: 'bg', kleur: '#2f6f8a' },
    { naam: 'Atelier', etage: 'bg', kleur: '#6a5a9a', buiten: true },
    { naam: 'Slaapkamer', etage: 'e1', kleur: '#46509a' },
    { naam: 'Kinderkamer', etage: 'e1', kleur: '#5a4a92' },
    { naam: 'Badkamer', etage: 'e1', kleur: '#2f6f8a' },
  ];
  const ANDERE = ['Trap', 'Meterkast', 'Overloop', 'Berging', 'Garage'];
  const LOS = ['Schuur', 'Tuinhuis', 'Garage', 'Carport'];
  const ETAGE = { bg: 'Begane grond', e1: '1e verdieping' };
  const STAPPEN = [['straat', 'Straat'], ['buiten', 'Buitenkant'], ['kamers', 'Kamers'], ['erf', 'Erf']];

  const s = {
    stap: 'straat', bekend: false, straat: false, huis: HUIS(), etage: 'bg', cel: { bg: new Uint8Array(N * N), e1: new Uint8Array(N * N) },
    namen: [''], kies: null, open: null, tekenen: false, maat: null, losKies: null, gekozen: null, hoek: 0, eigen: false, verste: 0, terug: [],
  };
  let el = {};
  let sleep = null;

  /* ---- draaien ---- */
  const draaiVak = (r) => ({ ...r, u: r1(r.v), v: r1(-(r.u + r.b)), b: r.d, d: r.b }); // een kwartslag met de klok mee
  function draaiCel(c) {
    const uit = new Uint8Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) uit[(N - 1 - x) * N + y] = c[y * N + x];
    return uit;
  }
  function kwart(n) {
    for (let i = 0; i < n; i++) {
      const h = s.huis;
      s.huis = { delen: h.delen.map(draaiVak), buren: h.buren.map(draaiVak), erf: draaiVak(h.erf), los: h.los.map(draaiVak) };
      for (const e of ['bg', 'e1']) s.cel[e] = draaiCel(s.cel[e]);
    }
  }

  /* ---- ruitjes ---- */
  const naarCel = (m) => Math.round(m / CEL) + N / 2;
  const binnenDeel = (u, v, etage) => s.huis.delen.some((d) => (etage === 'bg' || d.hoog) && u > d.u && u < d.u + d.b && v > d.v && v < d.v + d.d);
  function masker(etage) {
    const m = new Uint8Array(N * N);
    for (const d of s.huis.delen) if (etage === 'bg' || d.hoog) for (let y = naarCel(d.v); y < naarCel(d.v + d.d); y++) for (let x = naarCel(d.u); x < naarCel(d.u + d.b); x++) if (x >= 0 && y >= 0 && x < N && y < N) m[y * N + x] = 1;
    return m;
  }
  /** Per ruitje: -1 buiten, 0 leeg, anders het nummer van de kamer. */
  function vloer(etage) {
    const m = masker(etage);
    const uit = new Int16Array(N * N);
    for (let i = 0; i < uit.length; i++) uit[i] = m[i] ? s.cel[etage][i] : -1;
    return uit;
  }
  const nummer = (naam) => {
    let i = s.namen.indexOf(naam);
    if (i < 0) i = s.namen.push(naam) - 1;
    return i;
  };
  function vul(etage, r, naam) {
    const n = nummer(naam);
    const m = masker(etage);
    let op = 0;
    for (let y = naarCel(r.v); y < naarCel(r.v + r.d); y++) for (let x = naarCel(r.u); x < naarCel(r.u + r.b); x++) if (x >= 0 && y >= 0 && x < N && y < N && m[y * N + x]) { s.cel[etage][y * N + x] = n; op++; }
    return op;
  }
  /** Het hele lege stuk (of de hele kamer) rond een plek. */
  function stuk(etage, u, v) {
    const f = vloer(etage);
    const i0 = Math.floor(u / CEL + N / 2) + Math.floor(v / CEL + N / 2) * N;
    const w = f[i0];
    if (w == null || w < 0) return null;
    const gezien = new Uint8Array(N * N);
    const rij = [i0];
    gezien[i0] = 1;
    for (let k = 0; k < rij.length; k++) for (const j of [rij[k] - 1, rij[k] + 1, rij[k] - N, rij[k] + N]) if (j >= 0 && j < f.length && !gezien[j] && f[j] === w) { gezien[j] = 1; rij.push(j); }
    return { w, rij };
  }
  const m2 = (etage) => {
    const uit = {};
    for (const n of vloer(etage)) if (n >= 0) uit[n] = (uit[n] ?? 0) + 0.01;
    return uit;
  };
  const getekend = (naam) => ['bg', 'e1'].some((e) => (m2(e)[s.namen.indexOf(naam)] ?? 0) > 0.05);

  /* ---- stap terug ---- */
  const foto = () => ({ huis: JSON.parse(JSON.stringify(s.huis)), bg: s.cel.bg.slice(), e1: s.cel.e1.slice(), namen: [...s.namen], straat: s.straat });
  const onthoud = () => { s.terug.push(foto()); if (s.terug.length > 40) s.terug.shift(); };
  function stapTerug() {
    const f = s.terug.pop();
    if (!f) return;
    s.huis = f.huis; s.cel = { bg: f.bg, e1: f.e1 }; s.namen = f.namen; s.straat = f.straat; s.open = null; s.gekozen = null; s.maat = null; s.losKies = null;
    teken();
  }

  /* ---- beeld: waar kijk je naar ---- */
  function kader() {
    const om = (l) => { const u0 = Math.min(...l.map((r) => r.u)); const v0 = Math.min(...l.map((r) => r.v)); return { u: u0, v: v0, b: Math.max(...l.map((r) => r.u + r.b)) - u0, d: Math.max(...l.map((r) => r.v + r.d)) - v0 }; };
    const ruim = (r, m) => ({ u: r.u - m, v: r.v - m, b: r.b + 2 * m, d: r.d + 2 * m });
    if (s.stap === 'straat') return ruim(om([...s.huis.delen, ...s.huis.buren]), 4);
    if (s.stap === 'erf') return ruim(s.huis.erf, 1.3);
    if (s.stap === 'buiten') { const o = om(s.huis.delen); return { u: o.u, v: o.v - 1.9, b: o.b, d: o.d + 3.8 }; }
    return ruim(om(s.huis.delen.filter((d) => s.etage === 'bg' || d.hoog)), 0.6);
  }
  let blik = null;
  function zetBlik() {
    const r = el.svg.getBoundingClientRect();
    const k0 = sleep?.soort === 'grens' ? blik.kader : kader();
    const onder = 30;
    const zij = s.stap === 'buiten' ? 136 : 0; // ruimte voor de maten links en rechts
    const k = Math.min((r.width - zij) / k0.b, (r.height - onder) / k0.d);
    blik = { kader: k0, k, w: r.width, h: r.height, ox: r.width / 2 - (k0.u + k0.b / 2) * k, oy: (r.height - onder) / 2 + (k0.v + k0.d / 2) * k };
  }
  const P = (u, v) => {
    const a = s.hoek;
    const [x, y] = a ? [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)] : [u, v];
    return [blik.ox + x * blik.k, blik.oy - y * blik.k];
  };
  const terugM = (x, y) => [(x - blik.ox) / blik.k, (blik.oy - y) / blik.k];
  const hoeken = (r) => [[r.u, r.v], [r.u + r.b, r.v], [r.u + r.b, r.v + r.d], [r.u, r.v + r.d]];
  const veel = (r, kl, extra = '') => `<polygon class="${kl}" points="${hoeken(r).map((p) => P(...p).map((n) => n.toFixed(1)).join()).join(' ')}" ${extra}/>`;
  const tekst = (u, v, t, kl = '', dy = 0) => { const [x, y] = P(u, v); return `<text class="${kl}" x="${x.toFixed(1)}" y="${(y + dy).toFixed(1)}" text-anchor="middle">${esc(t)}</text>`; };

  /** De lijnen tussen twee soorten ruitjes, aan elkaar gezet: [as, plek, van, tot, buitenmuur]. */
  function muren(f) {
    const uit = [];
    for (const as of [0, 1]) for (let p = 1; p < N; p++) {
      let van = -1; let soort = 0;
      for (let q = 0; q <= N; q++) {
        const a = q < N ? (as ? f[(p - 1) * N + q] : f[q * N + p - 1]) : -1;
        const b = q < N ? (as ? f[p * N + q] : f[q * N + p]) : -1;
        const nu = q < N && a !== b ? (a < 0 || b < 0 ? 2 : 1) : 0;
        if (nu !== soort) { if (soort) uit.push([as, p, van, q, soort === 2]); van = q; soort = nu; }
      }
    }
    return uit;
  }
  const muurLijn = ([as, p, a, b, buiten]) => {
    const m = (c) => (c - N / 2) * CEL;
    const [x1, y1] = as ? P(m(a), m(p)) : P(m(p), m(a));
    const [x2, y2] = as ? P(m(b), m(p)) : P(m(p), m(b));
    return `<line class="${buiten ? 'sv-buitenmuur' : 'sv-muur'}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
  };
  const omtrek = () => { const m = masker('bg'); const f = new Int16Array(N * N); for (let i = 0; i < f.length; i++) f[i] = m[i] ? 0 : -1; return muren(f).map(muurLijn).join(''); };
  const kleurVan = (naam) => KAMERS.find((k) => k.naam === naam)?.kleur ?? '#4b5a6e';

  function vloerBeeld(etage) {
    const f = vloer(etage);
    let g = '';
    const mid = {};
    for (let y = 0; y < N; y++) for (let x = 0; x < N;) {
      const w = f[y * N + x];
      let q = x + 1;
      while (q < N && f[y * N + q] === w) q++;
      if (w >= 0) {
        const [px, py] = P((x - N / 2) * CEL, (y + 1 - N / 2) * CEL);
        g += `<rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${((q - x) * CEL * blik.k + 0.4).toFixed(1)}" height="${(CEL * blik.k + 0.6).toFixed(1)}" fill="${w ? kleurVan(s.namen[w]) : 'url(#sv-leeg)'}"/>`;
        // De naam op de breedste plek.
        const b = q - x;
        const z = (mid[w] ??= { b: 0, y0: y, y1: y, x: 0 });
        if (b > z.b + 1) Object.assign(z, { b, y0: y, y1: y, x: x + b / 2 });
        else if (Math.abs(b - z.b) <= 1 && Math.abs(x + b / 2 - z.x) < 2) z.y1 = y;
      }
      x = q;
    }
    g += muren(f).map(muurLijn).join('');
    const opp = m2(etage);
    for (const [w, z] of Object.entries(mid)) {
      const naam = Number(w) ? s.namen[w] : 'Nog leeg';
      const u = (z.x - N / 2) * CEL;
      const v = ((z.y0 + z.y1 + 1) / 2 - N / 2) * CEL;
      const breed = z.b * CEL * blik.k;
      if (breed < naam.length * 7.4 + 6) {
        const [x, y] = P(u, v);
        if ((z.y1 - z.y0) * CEL * blik.k > naam.length * 7) g += `<text class="sv-naam klein" transform="translate(${x + 4} ${y}) rotate(-90)" text-anchor="middle">${esc(naam)}</text>`;
        continue;
      }
      g += tekst(u, v, naam, `sv-naam${Number(w) ? '' : ' leeg'}`, 0) + ((z.y1 - z.y0) * CEL * blik.k > 44 ? tekst(u, v, `${Math.round(opp[w])} m²`, 'sv-m2', 17) : '');
    }
    return g;
  }

  /* ---- de tekening ---- */
  function beeld() {
    zetBlik();
    const h = s.huis;
    let g = `<defs><pattern id="sv-leeg" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="11" height="11" fill="rgb(120 145 170 / 0.13)"/><line x1="0" y1="0" x2="0" y2="11" stroke="rgb(210 225 240 / 0.1)" stroke-width="3"/></pattern></defs>`;
    const k0 = blik.kader;
    if (s.straat && s.stap !== 'kamers' && !s.hoek) {
      const [, y] = P(0, s.huis.erf.v - 0.25);
      const y0 = s.stap === 'buiten' ? blik.h - 26 : Math.min(y, blik.h - 26);
      g += `<rect class="sv-straat" x="0" y="${y0}" width="${blik.w}" height="${blik.h - y0 + 2}"/>${blik.h - y0 > 40 ? `<line class="sv-streep" x1="0" y1="${y0 + 16}" x2="${blik.w}" y2="${y0 + 16}"/>` : ''}<text class="sv-klein" x="${blik.w / 2}" y="${blik.h - 7}" text-anchor="middle">STRAAT</text>`;
    }
    if (s.stap === 'straat' || s.stap === 'erf') g += veel(h.erf, `sv-erf${s.stap === 'erf' ? ' aan' : ''}`);
    if (s.stap === 'straat') {
      g += h.buren.map((b) => veel(b, 'sv-buur') + tekst(b.u + b.b / 2, b.v + (b.v > 6 ? 0 : b.d), 'Buren', 'sv-klein', b.v > 6 ? -8 : 16)).join('');
    }
    if (s.stap === 'straat') {
      g += h.delen.map((d) => veel(d, 'sv-deel')).join('') + h.los.map((d) => veel(d, 'sv-losgebouw')).join('');
      const d = h.delen[0];
      g += tekst(d.u + d.b / 2, d.v + d.d / 2, d.b * blik.k > 84 ? 'Jouw huis' : 'Huis', 'sv-naam', 5);
    }
    if (s.stap === 'buiten') {
      g += h.delen.map((d) => veel(d, 'sv-deel')).join('') + omtrek();
      for (const d of h.delen) {
        if (d.id === 'nieuw') continue;
        g += tekst(d.u + d.b / 2, d.v + d.d / 2, d.naam, 'sv-naam', 5);
        const onder = d.id === 'huis';
        g += maatje(d, 'b', d.u + d.b / 2, onder ? d.v : d.v + d.d, 0, onder ? 20 : -20) + maatje(d, 'd', onder ? d.u + d.b : d.u, d.v + d.d / 2, onder ? 34 : -34, 0);
      }
      if (s.tekenen && !sleep) g += tekst(k0.u + k0.b / 2, k0.v + k0.d, 'Trek een vak waar het stuk mist', 'sv-tip', 16);
    }
    if (s.stap === 'kamers') g += vloerBeeld(s.etage);
    if (s.stap === 'erf') {
      g += h.delen.map((d) => veel(d, 'sv-deel')).join('') + omtrek();
      const d = h.delen[0];
      g += tekst(d.u + d.b / 2, d.v + d.d / 2, 'Huis', 'sv-naam', 5) + tekst(h.erf.u + h.erf.b / 2, (d.v + d.d + h.los[0].v) / 2 + 1, 'Tuin', 'sv-naam', 5);
      for (const x of h.los) if (!x.weg) {
        g += `<g data-los="${x.id}" class="sv-tik">${veel(x, `sv-losgebouw${x.naam ? '' : ' vraag'}${s.losKies === x.id ? ' gekozen' : ''}`)}${tekst(x.u + x.b / 2, x.v + x.d / 2, x.naam ?? (x.b * blik.k < 76 ? '?' : 'Wat is dit?'), `sv-naam klein${x.naam ? '' : ' mist'}`, 4)}</g>`;
      }
      g += grepen().map((q) => { const [x, y] = P(q.u, q.v); return `<circle class="sv-greep" cx="${x}" cy="${y}" r="8"/>`; }).join('');
    }
    if (sleep?.r) {
      const r = sleep.r;
      g += veel(r, 'sv-nieuw') + tekst(r.u + r.b / 2, r.v + r.d / 2, `${nl(r.b)} × ${nl(r.d)} m`, 'sv-naam', 5);
    } else if (s.open) g += veel(s.open, 'sv-nieuw') + tekst(s.open.u + s.open.b / 2, s.open.v + s.open.d / 2, 'Wat is dit?', 'sv-naam', 5);
    el.svg.setAttribute('viewBox', `0 0 ${blik.w} ${blik.h}`);
    el.svg.innerHTML = g;
    kanten();
  }
  function maatje(d, welk, u, v, dx, dy) {
    const [x, y] = P(u, v);
    const aan = s.maat?.id === d.id && s.maat.welk === welk;
    return `<g class="sv-maat sv-tik${aan ? ' aan' : ''}" data-maat="${d.id}:${welk}"><rect x="${x + dx - 29}" y="${y + dy - 14}" width="58" height="28" rx="9"/><text x="${x + dx}" y="${y + dy + 5}" text-anchor="middle">${nl(d[welk])} m</text></g>`;
  }
  const grepen = () => { const e = s.huis.erf; return [{ w: 'l', u: e.u, v: e.v + e.d / 2 }, { w: 'r', u: e.u + e.b, v: e.v + e.d / 2 }, { w: 'o', u: e.u + e.b / 2, v: e.v }, { w: 'b', u: e.u + e.b / 2, v: e.v + e.d }]; };

  /** De knoppen om de straat aan te wijzen, op de vier kanten van de tekening. */
  const KANT = { onder: [0, -1], links: [-1, 0], rechts: [1, 0], boven: [0, 1] };
  const buurAan = (k) => s.huis.buren.some((b) => { const [x, y] = [b.u + b.b / 2, b.v + b.d / 2]; return KANT[k][0] * x + KANT[k][1] * y > 7; });
  function kanten() {
    if (s.stap !== 'straat' || s.hoek) { el.kanten.innerHTML = ''; return; }
    el.kanten.innerHTML = Object.keys(KANT).map((k) => {
      const nu = s.straat && k === 'onder';
      if (nu) return '';
      return `<button type="button" class="sv-kant ${k}${buurAan(k) ? ' buur' : ''}" data-kant="${k}">Straat hier</button>`;
    }).join('');
  }
  function kiesKant(k) {
    const n = { onder: 0, rechts: 1, boven: 2, links: 3 }[k];
    onthoud();
    kwart(n);
    s.straat = true; s.gok = false;
    if (n && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const van = (n === 3 ? -1 : n) * (Math.PI / 2);
      const t0 = performance.now();
      const loop = (t) => {
        const q = Math.min(1, (t - t0) / 650);
        s.hoek = van * (1 - (1 - (1 - q) ** 3));
        if (q >= 1) s.hoek = 0;
        teken();
        if (q < 1) requestAnimationFrame(loop);
      };
      s.hoek = van;
      requestAnimationFrame(loop);
    } else teken();
  }

  /* ---- het blad: één vraag ---- */
  const knop = (t, attr, kl = '') => `<button type="button" class="sv-knop ${kl}" ${attr}>${t}</button>`;
  const kop = (h, z) => `<h2>${h}</h2><p>${z}</p>`;
  function blad() {
    if (s.stap === 'straat') {
      if (!s.straat) return kop('Aan welke kant ligt de straat?', 'Tik in de tekening op de kant van je voordeur. De kaart kon hem niet vinden.');
      if (s.bekend) return `${kop('Ligt je voordeur aan deze straat?', 'De kaart vond de straat aan deze kant. Klopt het niet, tik dan een andere kant aan.')}<div class="sv-ok">✓ Straat gevonden</div>`;
      return `${kop('De straat ligt nu onderaan', 'Zo kijk je naar je huis vanaf de stoep. Toch een andere kant? Tik die aan.')}<div class="sv-ok">✓ Straat gekozen</div>`;
    }
    if (s.stap === 'buiten') {
      if (s.maat) {
        const d = s.huis.delen.find((x) => x.id === s.maat.id);
        return `${kop(`${d.naam}: ${s.maat.welk === 'b' ? 'breedte' : 'diepte'}`, 'Meet van buitenmuur tot buitenmuur.')}<div class="sv-stapper"><button type="button" data-plus="-0.1" aria-label="Kleiner">−</button><b>${nl(d[s.maat.welk])} m</b><button type="button" data-plus="0.1" aria-label="Groter">+</button></div>${knop('Klaar', 'data-doe="maat-klaar"', 'licht')}`;
      }
      if (s.tekenen) return `${kop('Teken wat er mist', 'Trek met je vinger een vak tegen het huis aan. Het plakt vanzelf aan de muur.')}${knop('Toch niet', 'data-doe="niet-tekenen"')}`;
      const er = s.huis.delen.filter((d) => d.id === 'nieuw').length;
      return `${kop('Klopt de buitenkant?', 'De kaart ziet je huis van bovenaf. Een hoekje of een lage uitbouw mist hij soms.')}
        ${er ? '<div class="sv-ok">✓ Stuk erbij getekend</div>' : ''}
        <div class="sv-rij">${knop(er ? 'Nog een stuk erbij' : 'Er mist een stuk', 'data-doe="teken"')}</div><p class="sv-voet">Klopt een maat niet? Tik hem aan in de tekening.</p>`;
    }
    if (s.stap === 'kamers') return kamersBlad();
    if (s.stap === 'erf') {
      const x = s.huis.los.find((q) => q.id === s.losKies);
      if (x) return `${kop('Wat is dit?', `${nl(x.b)} × ${nl(x.d)} meter`)}<div class="sv-namen">${LOS.map((n) => knop(n, `data-losnaam="${n}"`, x.naam === n ? 'aan' : '')).join('')}</div>${knop('Hoort niet bij ons', 'data-losnaam=""')}`;
      const open = s.huis.los.filter((q) => !q.naam && !q.weg).length;
      return `${kop('Klopt je erf?', 'De grens komt uit het kadaster. Sleep een groene punt als hij ergens anders loopt.')}
        ${open ? `<div class="sv-mist">${open === 1 ? 'Nog één gebouw' : `${open} gebouwen`} zonder naam. Tik ${open === 1 ? 'het' : 'er een'} aan.</div>` : '<div class="sv-ok">✓ Alles heeft een naam</div>'}
        <p class="sv-voet">${Math.round(s.huis.erf.b * s.huis.erf.d)} m² · Kadaster, CC BY 4.0</p>`;
    }
    return '';
  }
  const waarIs = (n) => (KAMERS.some((k) => k.naam === n) || ANDERE.includes(n) ? `${/^(Toilet|Atelier)$/.test(n) ? 'het' : 'de'} ${n.toLowerCase()}` : esc(n));
  function kamersBlad() {
    const lijst = KAMERS.filter((k) => k.etage === s.etage);
    const chip = (k) => {
      const er = getekend(k.naam);
      return `<button type="button" class="sv-kamer${s.kies === k.naam ? ' aan' : ''}${er ? ' er' : ''}" data-kamer="${esc(k.naam)}" aria-pressed="${s.kies === k.naam}"><i style="background: ${k.kleur}"></i><span><b>${esc(k.naam)}</b>${k.buiten ? '<small>in Home Assistant bij Buiten</small>' : ''}</span>${er ? '<em>✓</em>' : ''}</button>`;
    };
    const meer = `<h3>Niet in Home Assistant</h3><div class="sv-namen">${ANDERE.filter((n) => s.etage === 'bg' || n !== 'Garage').map((n) => knop(n, `data-kamer="${n}"`, s.kies === n ? 'aan' : (m2(s.etage)[s.namen.indexOf(n)] ?? 0) > 0.05 ? 'er' : '')).join('')}${s.eigen ? '' : knop('Eigen naam', 'data-doe="eigen"')}</div>${s.eigen ? '<input class="sv-eigen" placeholder="Naam van de kamer" aria-label="Naam van de kamer" maxlength="24">' : ''}`;
    if (s.gekozen) return `${kop(esc(s.gekozen), 'Verkeerd getekend? Haal hem weg en trek hem opnieuw.')}<div class="sv-rij">${knop('Weghalen', 'data-doe="kamer-weg"')}${knop('Laat staan', 'data-doe="los"', 'licht')}</div>`;
    const n = lijst.filter((k) => getekend(k.naam)).length;
    const [k1, z1] = s.open ? ['Wat is dit?', 'Kies de kamer voor dit vak.'] : s.kies ? [`Waar is ${waarIs(s.kies)}?`, 'Trek een vak. Of tik een leeg stuk aan om het helemaal te vullen.'] : [`Welke kamers zijn hier?`, n === lijst.length ? 'Alle kamers staan erin. Wat leeg blijft, kun je later nog vullen.' : 'Kies een kamer en trek een vak op de plek.'];
    return `${kop(k1, z1)}<h3>Uit Home Assistant · ${n} van ${lijst.length}</h3><div class="sv-kamers">${lijst.map(chip).join('')}</div>${meer}${s.open ? knop('Toch niet', 'data-doe="los"') : ''}`;
  }

  /* ---- klaar, en later verder ---- */
  const klaarBlad = () => {
    const k = KAMERS.filter((x) => getekend(x.naam)).length;
    return `${kop('Je huis staat', 'Zo zie je het straks op Thuis. Alles is later nog aan te passen.')}
      <ul class="sv-lijst"><li class="${s.gok ? 'nog' : ''}">${s.gok ? 'De straat weet je nog niet' : 'De straat ligt goed'}</li><li class="${k < KAMERS.length ? 'nog' : ''}">${k} van ${KAMERS.length} kamers uit Home Assistant staan erin</li><li>${s.huis.los.filter((x) => x.naam).map((x) => x.naam).join(' en ') || 'Geen gebouwen'} op het erf</li></ul>
      ${knop('Naar Thuis', 'data-doe="niets"', 'licht')}${knop('Deuren, ramen en apparaten', 'data-doe="niets"')}`;
  };
  const laterBlad = () => `${kop('Verder met je huis', `Je bent bij stap ${s.verste + 1} van 4. Wat je tekende is bewaard.`)}
      <ul class="sv-lijst">${STAPPEN.map(([, n], i) => `<li class="${i < s.verste ? '' : 'nog'}">${n}</li>`).join('')}</ul>
      ${knop(`Ga verder met ${STAPPEN[s.verste][1].toLowerCase()}`, 'data-doe="verder"', 'licht')}`;

  /** Het huis van schuin voren: het erf, de gebouwen en twee daken. */
  function schuin() {
    const r = el.svg.getBoundingClientRect();
    const e = s.huis.erf;
    const [cu, cv] = [e.u + e.b / 2, e.v + e.d / 2];
    const ruw = (u, v, z) => { const [a, b] = [u - cu, v - cv]; return [a * 0.82 - b * 0.62, -(a * 0.3 + b * 0.4) - z * 0.95]; };
    const k = Math.min(r.width / (e.b * 0.82 + e.d * 0.62 + 1.5), r.height / (e.b * 0.3 + e.d * 0.4 + 6));
    const Q = (u, v, z) => { const [x, y] = ruw(u, v, z); return `${(r.width / 2 + x * k).toFixed(1)},${(r.height / 2 + 30 + y * k).toFixed(1)}`; };
    const poly = (pp, f) => `<polygon points="${pp.map((p) => Q(...p)).join(' ')}" fill="${f}" stroke="rgb(10 18 32 / 0.35)" stroke-width="1" stroke-linejoin="round"/>`;
    const doos = (d, z, kl, dak) => {
      const [u0, u1, v0, v1] = [d.u, d.u + d.b, d.v, d.v + d.d];
      const m = (u0 + u1) / 2;
      let g = poly([[u0, v0, 0], [u1, v0, 0], [u1, v0, z], [u0, v0, z]], kl[0]) + poly([[u0, v0, 0], [u0, v1, 0], [u0, v1, z], [u0, v0, z]], kl[1]);
      if (!dak) return g + poly([[u0, v0, z], [u1, v0, z], [u1, v1, z], [u0, v1, z]], kl[2]);
      g += poly([[u1, v0, z], [u1, v1, z], [m, v1, z + dak], [m, v0, z + dak]], '#24344f') + poly([[u0, v0, z], [u0, v1, z], [m, v1, z + dak], [m, v0, z + dak]], '#33486b') + poly([[u0, v0, z], [u1, v0, z], [m, v0, z + dak]], kl[0]);
      return g;
    };
    const raam = (d, a, b, z0, z1, f = '#ffd894') => poly([[d.u + a, d.v, z0], [d.u + b, d.v, z0], [d.u + b, d.v, z1], [d.u + a, d.v, z1]], f);
    const h = s.huis.delen[0];
    let g = poly([[e.u - 1, e.v - 3, 0], [e.u + e.b + 1, e.v - 3, 0], [e.u + e.b + 1, e.v - 0.6, 0], [e.u - 1, e.v - 0.6, 0]], '#46505f') + poly(hoeken(e).map(([u, v]) => [u, v, 0]), '#2f6b4a');
    // Van achter naar voren.
    const dozen = [...s.huis.los.filter((x) => !x.weg).map((d) => [d, 2.2, ['#a5714a', '#8a5c3c', '#3d4a5e'], 1.1]), ...s.huis.delen.map((d) => (d.hoog ? [d, 5.3, ['#c8d3df', '#9fb0c2', '#33486b'], 2.4] : [d, 2.7, ['#b4c1cf', '#8c9db0', '#4a5d78'], 0]))].sort((a, b) => b[0].v + b[0].d / 4 - (a[0].v + a[0].d / 4) || a[0].u - b[0].u);
    for (const x of dozen) g += doos(...x);
    g += raam(h, 0.7, 2.9, 0.7, 2.2) + raam(h, 0.7, 2.4, 3.4, 4.6) + raam(h, 3.9, 5.6, 3.4, 4.6) + raam(h, 4.3, 5.3, 0, 2.2, '#5a3f2e');
    el.svg.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`);
    el.svg.innerHTML = g;
    el.kanten.innerHTML = '';
  }

  /* ---- alles tekenen ---- */
  function teken() {
    const i = STAPPEN.findIndex(([id]) => id === s.stap);
    s.verste = Math.max(s.verste, i);
    const buitenOm = s.stap === 'klaar' || s.stap === 'later';
    document.body.dataset.stap = s.stap;
    el.stappen.innerHTML = STAPPEN.map(([id, naam], n) => {
      const er = s.stap === 'klaar' || (s.stap === 'later' ? n < s.verste : n < s.verste && n !== i);
      return `<li><button type="button" data-stap="${id}" class="${n === i ? 'nu' : er ? 'er' : ''}" ${n <= s.verste || s.stap === 'klaar' ? '' : 'disabled'} ${n === i ? 'aria-current="step"' : ''}><i>${er ? '✓' : n + 1}</i><span>${naam}</span></button></li>`;
    }).join('');
    el.waar.textContent = buitenOm ? (s.stap === 'klaar' ? 'Klaar' : `Bewaard bij stap ${s.verste + 1}`) : `Stap ${i + 1} van 4`;
    el.blad.innerHTML = s.stap === 'klaar' ? klaarBlad() : s.stap === 'later' ? laterBlad() : blad();
    el.voet.hidden = buitenOm;
    el.etages.hidden = s.stap !== 'kamers';
    el.etages.innerHTML = Object.entries(ETAGE).reverse().map(([id, naam]) => {
      const l = KAMERS.filter((k) => k.etage === id);
      return `<button type="button" data-etage="${id}" aria-pressed="${s.etage === id}"><b>${naam}</b><small>${l.filter((k) => getekend(k.naam)).length} van ${l.length} kamers</small></button>`;
    }).join('');
    const mag = s.stap !== 'straat' || s.straat;
    el.voet.innerHTML = `${i > 0 || s.etage !== 'bg' ? knop('‹ Terug', 'data-doe="terug"') : ''}${mag ? knop(verderNaam(), 'data-doe="volgende"', 'licht breed') : knop('Weet ik niet', 'data-doe="volgende"', 'breed')}`;
    el.undo.disabled = !s.terug.length;
    if (buitenOm) schuin();
    else beeld();
  }
  const verderNaam = () => ({ straat: 'Dit klopt', buiten: 'Dit klopt', kamers: s.etage === 'bg' ? 'Naar de 1e verdieping' : 'Naar het erf', erf: 'Klaar' })[s.stap];
  function naar(stap) {
    Object.assign(s, { stap, kies: null, open: null, gekozen: null, maat: null, tekenen: false, losKies: null, eigen: false });
    if (stap === 'kamers') s.etage = 'bg';
    document.querySelector('.inhoud')?.scrollTo?.(0, 0);
    teken();
  }
  function volgende() {
    if (s.stap === 'straat') { if (!s.straat) { kiesKant('onder'); s.gok = true; } return naar('buiten'); }
    if (s.stap === 'buiten') return naar('kamers');
    if (s.stap === 'kamers') { if (s.etage === 'bg') { Object.assign(s, { etage: 'e1', kies: null, open: null, gekozen: null }); return teken(); } return naar('erf'); }
    s.verste = 3;
    return naar('klaar');
  }
  function terug() {
    if (s.stap === 'kamers' && s.etage === 'e1') { Object.assign(s, { etage: 'bg', kies: null, open: null, gekozen: null }); return teken(); }
    const i = STAPPEN.findIndex(([id]) => id === s.stap);
    naar(STAPPEN[Math.max(0, i - 1)][0]);
    if (s.stap === 'kamers') { s.etage = 'e1'; teken(); }
  }

  /* ---- vinger ---- */
  function plak(m, as) {
    const lijnen = new Set();
    for (const d of s.huis.delen) { lijnen.add(as ? d.v : d.u); lijnen.add(as ? d.v + d.d : d.u + d.b); }
    if (s.stap === 'kamers') for (const [a, p] of muren(vloer(s.etage))) if (a === as) lijnen.add(r1((p - N / 2) * CEL));
    let best = r1(m); let ver = 0.36;
    for (const l of lijnen) if (Math.abs(l - m) < ver) { ver = Math.abs(l - m); best = r1(l); }
    return best;
  }
  const plek = (e) => { const r = el.svg.getBoundingClientRect(); return terugM(e.clientX - r.left, e.clientY - r.top); };
  function begin(e) {
    if (s.hoek || s.stap === 'klaar' || s.stap === 'later') return;
    const m = plek(e);
    const tik = e.target.closest('[data-maat], [data-los]');
    sleep = { m, x: e.clientX, y: e.clientY, tik };
    if (s.stap === 'erf') {
      const g = grepen().map((q) => ({ ...q, ver: Math.hypot(q.u - m[0], q.v - m[1]) * blik.k })).sort((a, b) => a.ver - b.ver)[0];
      if (g.ver < 26) { onthoud(); Object.assign(sleep, { soort: 'grens', w: g.w, erf: { ...s.huis.erf } }); }
    } else if (!tik && (s.stap === 'kamers' || (s.stap === 'buiten' && s.tekenen))) sleep.soort = 'vak';
    el.svg.setPointerCapture(e.pointerId);
  }
  function beweeg(e) {
    if (!sleep?.soort) return;
    const m = plek(e);
    if (sleep.soort === 'grens') {
      const z = sleep.erf;
      const n = { ...z };
      const [du, dv] = [r1(m[0] - sleep.m[0]), r1(m[1] - sleep.m[1])];
      if (sleep.w === 'l') { n.u = r1(z.u + du); n.b = r1(z.b - du); }
      if (sleep.w === 'r') n.b = r1(z.b + du);
      if (sleep.w === 'o') { n.v = r1(z.v + dv); n.d = r1(z.d - dv); }
      if (sleep.w === 'b') n.d = r1(z.d + dv);
      if (n.b > 8 && n.d > 10) s.huis.erf = n;
      return beeld();
    }
    if (!sleep.r && Math.hypot(e.clientX - sleep.x, e.clientY - sleep.y) < 10) return;
    const [u0, u1] = [plak(sleep.m[0], 0), plak(m[0], 0)].sort((a, b) => a - b);
    const [v0, v1] = [plak(sleep.m[1], 1), plak(m[1], 1)].sort((a, b) => a - b);
    sleep.r = { u: u0, v: v0, b: r1(u1 - u0), d: r1(v1 - v0) };
    s.open = null; s.gekozen = null;
    beeld();
  }
  function los() {
    const z = sleep;
    sleep = null;
    if (!z) return;
    if (z.soort === 'grens') return teken();
    const r = z.r && z.r.b >= 0.3 && z.r.d >= 0.3 ? z.r : null;
    if (r && s.stap === 'buiten') { onthoud(); s.huis.delen.push({ ...r, id: 'nieuw', naam: '' }); s.tekenen = false; return teken(); }
    if (r && s.stap === 'kamers') {
      if (!s.kies) { s.open = r; return teken(); }
      return geef(r);
    }
    if (z.r) return teken();
    // Een tik.
    if (z.tik?.dataset.maat) { const [id, welk] = z.tik.dataset.maat.split(':'); s.maat = { id, welk }; s.tekenen = false; return teken(); }
    if (z.tik?.dataset.los) { s.losKies = z.tik.dataset.los; return teken(); }
    if (s.stap === 'erf') { s.losKies = null; return teken(); }
    if (s.stap === 'kamers') {
      const t = stuk(s.etage, ...z.m);
      s.open = null;
      if (t && !t.w && s.kies) { onthoud(); const n = nummer(s.kies); for (const i of t.rij) s.cel[s.etage][i] = n; s.kies = null; } else s.gekozen = t?.w ? s.namen[t.w] : null;
      return teken();
    }
  }
  /** Het vak krijgt zijn kamer; daarna is er niets meer gekozen, dus de volgende veeg tekent weer een vak. */
  function geef(r, naam = s.kies) {
    onthoud();
    if (!vul(s.etage, r, naam)) s.terug.pop();
    Object.assign(s, { kies: null, open: null, eigen: false });
    teken();
  }
  function tikKnop(e) {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.kant) return kiesKant(d.kant);
    if (d.stap) return naar(d.stap);
    if (d.etage) { Object.assign(s, { etage: d.etage, kies: null, open: null, gekozen: null }); return teken(); }
    if (d.kamer) { if (s.open) return geef(s.open, d.kamer); s.kies = s.kies === d.kamer ? null : d.kamer; s.eigen = false; return teken(); }
    if (d.plus) { const x = s.huis.delen.find((q) => q.id === s.maat.id); onthoud(); const n = r1(x[s.maat.welk] + Number(d.plus)); if (n >= 1.5 && n <= 12) x[s.maat.welk] = n; return teken(); }
    if (d.losnaam != null) { const x = s.huis.los.find((q) => q.id === s.losKies); onthoud(); if (d.losnaam) { x.naam = d.losnaam; delete x.weg; } else x.weg = true; s.losKies = null; return teken(); }
    const doe = {
      volgende, terug, teken: () => { s.tekenen = true; teken(); }, 'niet-tekenen': () => { s.tekenen = false; teken(); }, 'maat-klaar': () => { s.maat = null; teken(); },
      los: () => { Object.assign(s, { open: null, gekozen: null }); teken(); }, eigen: () => { s.eigen = true; teken(); el.blad.querySelector('.sv-eigen').focus(); },
      'kamer-weg': () => { onthoud(); const n = s.namen.indexOf(s.gekozen); for (const c of [s.cel[s.etage]]) for (let i = 0; i < c.length; i++) if (c[i] === n) c[i] = 0; s.gekozen = null; teken(); },
      later: () => { s.stap = 'later'; teken(); }, verder: () => naar(STAPPEN[s.verste][0]), undo: stapTerug,
    }[d.doe];
    if (doe) doe();
  }

  /* ---- de standen van de schets ---- */
  function vulVoor(tot) {
    s.straat = true;
    if (tot === 'buiten') return;
    s.huis.delen.push(vak(0, 8, 2.2, 2, { id: 'nieuw', naam: '' }));
    if (tot === 'kamers') return;
    const z = (e, naam, ...r) => vul(e, vak(...r), naam);
    z('bg', 'Atelier', -4.6, 3.8, 3.1, 6.2);
    z('bg', 'Keuken', -1.5, 6.6, 3.7, 3.4);
    z('bg', 'Hal', -1.5, 3.8, 3.7, 2.8);
    if (tot === 'half') return;
    z('bg', 'Woonkamer', 0, 0, 6.5, 3.8); z('bg', 'Woonkamer', 2.2, 3.8, 4.3, 4.2);
    z('bg', 'Trap', 2.2, 3.8, 1, 2.4); z('bg', 'Toilet', 0.9, 6.6, 1.3, 1.4);
    if (tot === 'verdieping') return;
    z('e1', 'Slaapkamer', 0, 0, 6.5, 3.6); z('e1', 'Kinderkamer', 3.2, 3.6, 3.3, 4.4); z('e1', 'Badkamer', 0, 5.4, 3.2, 2.6); z('e1', 'Overloop', 0, 3.6, 3.2, 1.8);
    if (tot === 'erf') return;
    s.huis.los[0].naam = 'Schuur'; s.huis.los[1].naam = 'Tuinhuis';
  }
  function stand(h) {
    Object.assign(s, { huis: HUIS(), cel: { bg: new Uint8Array(N * N), e1: new Uint8Array(N * N) }, namen: [''], etage: 'bg', straat: false, bekend: false, verste: 0, terug: [], kies: null, open: null, gekozen: null, maat: null, tekenen: false, losKies: null, hoek: 0, eigen: false, gok: false });
    if (h === 'straat-bekend') { s.straat = true; s.bekend = true; s.stap = 'straat'; } else if (h === 'buitenkant') { vulVoor('buiten'); s.stap = 'buiten'; } else if (h === 'kamers' || h === 'kamers-half') { vulVoor(h === 'kamers' ? 'kamers' : 'half'); s.stap = 'kamers'; if (h === 'kamers-half') s.kies = 'Woonkamer'; } else if (h === 'verdieping') { vulVoor('verdieping'); s.stap = 'kamers'; s.etage = 'e1'; } else if (h === 'erf') { vulVoor('erf'); s.stap = 'erf'; } else if (h === 'klaar') { vulVoor('klaar'); s.stap = 'klaar'; s.verste = 3; } else if (h === 'later') { vulVoor('half'); s.stap = 'later'; s.verste = 2; } else { kwart(1); s.stap = 'straat'; } // de kaart ligt met het noorden boven: de straat links
    teken();
  }
  function start() {
    const $ = (n) => document.querySelector(`[data-sv="${n}"]`);
    el = Object.fromEntries(['svg', 'kanten', 'blad', 'voet', 'stappen', 'waar', 'etages', 'undo'].map((n) => [n, $(n)]));
    // Zonder dit ziet de browser een snelle veeg als schuiven, en slaat hij de eerste tik erna over.
    el.svg.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    el.svg.addEventListener('pointerdown', begin);
    el.svg.addEventListener('pointermove', beweeg);
    el.svg.addEventListener('pointerup', los);
    el.svg.addEventListener('pointercancel', () => { sleep = null; teken(); });
    document.addEventListener('click', tikKnop);
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || !e.target.matches?.('.sv-eigen')) return;
      const n = e.target.value.trim();
      if (!n) return;
      const gelijk = KAMERS.find((k) => k.naam.toLowerCase() === n.toLowerCase());
      if (s.open) return geef(s.open, gelijk?.naam ?? n);
      s.kies = gelijk?.naam ?? n; s.eigen = false; teken();
    });
    addEventListener('resize', teken);
    addEventListener('hashchange', () => stand(location.hash.slice(1)));
    stand(location.hash.slice(1));
    document.fonts?.ready.then(teken);
  }
  global.huisStappen = { start, s, scherm: (u, v) => { const r = el.svg.getBoundingClientRect(); const [x, y] = P(u - MIDDEN[0], v - MIDDEN[1]); return [r.left + x, r.top + y]; } };
})(window);
