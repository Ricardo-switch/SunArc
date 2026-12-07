/*
 * SunArc: kerst in het huis (besluit 380). Met Kerst wordt de kale boom een versierde kerstboom, en
 * vliegt de kerstman met zijn rendieren langs de zonneboog over het huis. Beide tekenaars gebruiken dit: het
 * poppenhuis (kit/huis.js, de boom in kit/huis-tuin.js) en het huis zoals getekend (kit/huis-maat.js, de boom in
 * kit/huis-maat-buiten.js).
 *
 * Stil getekend (besluit 195): de slee staat op een vaste plek op de boog. Hij vliegt één keer over als het scherm
 * aangaat (de tekening komt in beeld, of de pagina wordt weer zichtbaar) en bij een tik op de slee; met Minder
 * beweging nooit. Boven de kop van de pagina vliegt hij bijna doorzichtig, en het spoor van sterretjes en zijn
 * rustplek blijven buiten de kop.
 *
 * Zonder kleurverloop of filters: een oude tablet tekent het zonder moeite. Schets: design/app2/Wand-Kerst.html.
 *
 * global.huisKerst = { boom, slee }; het vliegen regelt dit bestand zelf.
 */
(function (global) {
  'use strict';

  const n1 = (v) => v.toFixed(1);

  /** Een ster met vijf punten rond (cx, cy). */
  function sterPad(cx, cy, R, r) {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const h = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r : R;
      d += `${i ? 'L' : 'M'}${n1(cx + Math.cos(h) * rr)} ${n1(cy + Math.sin(h) * rr)}`;
    }
    return `${d}Z`;
  }

  /** Een zachte gloed zonder filter: drie kringen, van buiten naar binnen sterker. */
  function gloed(cx, cy, r, kleur, sterk = 0.35) {
    return [1, 0.66, 0.4].map((f, i) => `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(r * f)}" fill="${kleur}" opacity="${(sterk * (0.35 + i * 0.25)).toFixed(2)}"/>`).join('');
  }

  /**
   * De kerstboom: een spar in drie lagen met ballen, een snoer lichtjes en een ster; overdag sneeuw op de takken,
   * 's avonds branden de lichtjes en de ster. (x, voet) is de voet van de stam, h de hoogte in pixels.
   * @param {number} x @param {number} voet @param {number} h @param {{ avond?: boolean }} [o]
   */
  function boom(x, voet, h, { avond = false } = {}) {
    const s = h / 86;
    const b = 58 * s;
    const yv = (f) => voet - h + f * h; // f = 0 bovenin, 1 op de grond
    const groen = avond ? ['#2a5e47', '#1d4634', '#163a2b'] : ['#4f9e70', '#3a7f59', '#2b6446'];
    let x2 = `<ellipse cx="${n1(x)}" cy="${n1(voet + 2 * s)}" rx="${n1(b * 0.55)}" ry="${n1(b * 0.16)}" fill="#02050a" opacity="0.35"/>`;
    x2 += `<rect x="${n1(x - 4 * s)}" y="${n1(yv(0.97))}" width="${n1(8 * s)}" height="${n1(0.1 * h)}" rx="${n1(2 * s)}" fill="#4a3a2c"/>`;
    // Drie lagen, de onderste eerst; elk met een getande onderrand.
    [{ boven: 0.7, onder: 1.0, breed: 1.0 }, { boven: 0.5, onder: 0.84, breed: 0.82 }, { boven: 0.3, onder: 0.62, breed: 0.62 }].forEach((l, i) => {
      const top = yv(1 - l.onder - 0.36 + l.boven * 0.5);
      const v = yv(l.onder);
      const half = (b / 2) * l.breed;
      const tand = half / 3;
      x2 += `<path d="M${n1(x)} ${n1(top)}L${n1(x + half)} ${n1(v)}Q${n1(x + half - tand)} ${n1(v - 4 * s)} ${n1(x + half - tand * 1.5)} ${n1(v + 2 * s)}Q${n1(x)} ${n1(v - 5 * s)} ${n1(x - half + tand * 1.5)} ${n1(v + 2 * s)}Q${n1(x - half + tand)} ${n1(v - 4 * s)} ${n1(x - half)} ${n1(v)}Z" fill="${groen[2 - i]}"/>`;
      // Licht van links boven: een smalle lichtere baan.
      x2 += `<path d="M${n1(x)} ${n1(top)}L${n1(x - half * 0.55)} ${n1(v - 1 * s)}L${n1(x - half * 0.1)} ${n1(v - 2 * s)}Z" fill="${groen[0]}" opacity="0.55"/>`;
      if (!avond) x2 += `<path d="M${n1(x - half * 0.92)} ${n1(v - s)}Q${n1(x - half * 0.5)} ${n1(v - 6 * s)} ${n1(x - half * 0.15)} ${n1(v - s)}M${n1(x + half * 0.2)} ${n1(v - s)}Q${n1(x + half * 0.55)} ${n1(v - 6 * s)} ${n1(x + half * 0.9)} ${n1(v - s)}" stroke="#f4f7fa" stroke-width="${n1(2.6 * s)}" fill="none" stroke-linecap="round" opacity="0.92"/>`;
    });
    // Een snoer lichtjes in drie bochten.
    [[-0.32, 0.86], [-0.16, 0.89], [0, 0.9], [0.16, 0.88], [0.32, 0.85], [-0.24, 0.66], [-0.08, 0.69], [0.08, 0.69], [0.22, 0.66], [-0.12, 0.47], [0.04, 0.49], [0.14, 0.46]].forEach(([dx, f], i) => {
      const [cx, cy] = [x + dx * b, yv(f)];
      const kleur = ['#ffd27a', '#ffe9b8', '#ffc56b'][i % 3];
      if (avond) x2 += gloed(cx, cy, 4.5 * s, kleur, 0.5);
      x2 += `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(1.5 * s)}" fill="${avond ? kleur : '#f3d8a8'}"/>`;
    });
    // Ballen, met een glimp licht.
    for (const [dx, f, k] of /** @type {[number, number, string][]} */ ([[-0.22, 0.79, '#e8504f'], [0.1, 0.8, '#f2c14e'], [0.27, 0.76, '#7cc7ff'], [-0.06, 0.6, '#7cc7ff'], [0.15, 0.57, '#e8504f'], [-0.18, 0.56, '#f2c14e'], [0.02, 0.39, '#e8504f']])) {
      x2 += `<circle cx="${n1(x + dx * b)}" cy="${n1(yv(f))}" r="${n1(3.2 * s)}" fill="${k}"/><circle cx="${n1(x + dx * b - s)}" cy="${n1(yv(f) - s)}" r="${n1(s)}" fill="#fff" opacity="0.7"/>`;
    }
    const sy = yv(0.06);
    if (avond) x2 += gloed(x, sy, 14 * s, '#ffd27a', 0.55);
    x2 += `<path d="${sterPad(x, sy, 7 * s, 3 * s)}" fill="#ffd27a" stroke="#f2a93b" stroke-width="${n1(0.8 * s)}"/>`;
    return `<g class="sc-kerstboom" pointer-events="none">${x2}</g>`;
  }

  /** Een rendier, met de neus naar rechts; de voorste heeft een rode neus die 's avonds gloeit. */
  function rendier(x, y, s, neus, avond) {
    const poot = (dx, a) => `<path d="M${n1(x + dx)} ${n1(y + 4 * s)}l${n1(Math.cos(a) * 9 * s)} ${n1(Math.abs(Math.sin(a)) * 6 * s + 3 * s)}" stroke="#6b4429" stroke-width="${n1(2.2 * s)}" stroke-linecap="round"/>`;
    let x2 = poot(-7 * s, -0.7) + poot(-4 * s, 0.9) + poot(7 * s, -0.7) + poot(10 * s, 0.9);
    x2 += `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(12 * s)}" ry="${n1(6 * s)}" fill="#9a6a45"/>`;
    x2 += `<ellipse cx="${n1(x - s)}" cy="${n1(y + 2.5 * s)}" rx="${n1(8 * s)}" ry="${n1(3 * s)}" fill="#c99a70" opacity="0.7"/>`;
    x2 += `<path d="M${n1(x + 9 * s)} ${n1(y - 2 * s)}Q${n1(x + 14 * s)} ${n1(y - 10 * s)} ${n1(x + 17 * s)} ${n1(y - 11 * s)}" stroke="#9a6a45" stroke-width="${n1(5 * s)}" stroke-linecap="round" fill="none"/>`;
    x2 += `<ellipse cx="${n1(x + 20 * s)}" cy="${n1(y - 12 * s)}" rx="${n1(5 * s)}" ry="${n1(3.4 * s)}" fill="#9a6a45"/>`;
    x2 += `<path d="M${n1(x + 16 * s)} ${n1(y - 15 * s)}l${n1(-2 * s)} ${n1(-7 * s)}m${n1(s)} ${n1(3 * s)}l${n1(-4 * s)} ${n1(-s)}M${n1(x + 19 * s)} ${n1(y - 15 * s)}l${n1(s)} ${n1(-7 * s)}m${n1(-0.5 * s)} ${n1(3 * s)}l${n1(3 * s)} ${n1(-2 * s)}" stroke="#d9b483" stroke-width="${n1(1.4 * s)}" stroke-linecap="round" fill="none"/>`;
    x2 += `<circle cx="${n1(x + 19 * s)}" cy="${n1(y - 13.5 * s)}" r="${n1(0.9 * s)}" fill="#1a1410"/>`;
    if (neus) x2 += `${avond ? gloed(x + 25 * s, y - 12 * s, 7 * s, '#ff5a4f', 0.7) : ''}<circle cx="${n1(x + 25 * s)}" cy="${n1(y - 12 * s)}" r="${n1(2.3 * s)}" fill="#ff4a3f"/>`;
    else x2 += `<circle cx="${n1(x + 24.5 * s)}" cy="${n1(y - 12 * s)}" r="${n1(1.4 * s)}" fill="#3a2418"/>`;
    x2 += `<path d="M${n1(x - 12 * s)} ${n1(y - s)}l${n1(-3 * s)} ${n1(-2 * s)}" stroke="#f4ece0" stroke-width="${n1(2.2 * s)}" stroke-linecap="round"/>`;
    return x2;
  }

  /** De arreslee met de neus naar rechts; (0, 0) is het midden van de slee. */
  function arreslee(s, avond) {
    let x2 = `<path d="M${n1(14 * s)} ${n1(-6 * s)}Q${n1(40 * s)} ${n1(-14 * s)} ${n1(66 * s)} ${n1(-14 * s)}L${n1(118 * s)} ${n1(-16 * s)}" stroke="#f2c14e" stroke-width="${n1(1.2 * s)}" fill="none" opacity="0.9"/>`;
    x2 += rendier(62 * s, -12 * s, s, false, avond) + rendier(104 * s, -16 * s, s, true, avond);
    // De zak met cadeaus.
    x2 += `<path d="M${n1(-24 * s)} ${n1(-6 * s)}Q${n1(-30 * s)} ${n1(-26 * s)} ${n1(-14 * s)} ${n1(-28 * s)}Q${n1(-2 * s)} ${n1(-26 * s)} ${n1(-8 * s)} ${n1(-6 * s)}Z" fill="#7a3b2e"/>`;
    x2 += `<rect x="${n1(-24 * s)}" y="${n1(-33 * s)}" width="${n1(8 * s)}" height="${n1(7 * s)}" rx="${n1(s)}" fill="#7cc7ff"/><path d="M${n1(-20 * s)} ${n1(-33 * s)}v${n1(7 * s)}" stroke="#f4f7fa" stroke-width="${n1(1.2 * s)}"/>`;
    x2 += `<rect x="${n1(-15 * s)}" y="${n1(-35 * s)}" width="${n1(7 * s)}" height="${n1(8 * s)}" rx="${n1(s)}" fill="#64d3a0"/><path d="M${n1(-15 * s)} ${n1(-31 * s)}h${n1(7 * s)}" stroke="#f2c14e" stroke-width="${n1(1.2 * s)}"/>`;
    // De kerstman: jas, baard, muts met bol, en een zwaaiende arm.
    x2 += `<path d="M${n1(-6 * s)} ${n1(-6 * s)}Q${n1(-8 * s)} ${n1(-22 * s)} ${n1(2 * s)} ${n1(-24 * s)}Q${n1(12 * s)} ${n1(-22 * s)} ${n1(10 * s)} ${n1(-6 * s)}Z" fill="#d8343f"/>`;
    x2 += `<path d="M${n1(-6 * s)} ${n1(-12 * s)}h${n1(16 * s)}" stroke="#f4f7fa" stroke-width="${n1(2 * s)}"/>`;
    x2 += `<circle cx="${n1(3 * s)}" cy="${n1(-29 * s)}" r="${n1(5 * s)}" fill="#f3c9a5"/>`;
    x2 += `<path d="M${n1(-1.5 * s)} ${n1(-28 * s)}Q${n1(3 * s)} ${n1(-16 * s)} ${n1(7.5 * s)} ${n1(-28 * s)}Q${n1(3 * s)} ${n1(-25 * s)} ${n1(-1.5 * s)} ${n1(-28 * s)}Z" fill="#f4f7fa"/>`;
    x2 += `<path d="M${n1(-2.5 * s)} ${n1(-31 * s)}Q${n1(2 * s)} ${n1(-44 * s)} ${n1(12 * s)} ${n1(-38 * s)}L${n1(8.5 * s)} ${n1(-31 * s)}Z" fill="#d8343f"/>`;
    x2 += `<path d="M${n1(-3 * s)} ${n1(-31 * s)}h${n1(12 * s)}" stroke="#f4f7fa" stroke-width="${n1(2.4 * s)}" stroke-linecap="round"/>`;
    x2 += `<circle cx="${n1(12.5 * s)}" cy="${n1(-38 * s)}" r="${n1(2.4 * s)}" fill="#f4f7fa"/>`;
    x2 += `<path d="M${n1(9 * s)} ${n1(-19 * s)}Q${n1(18 * s)} ${n1(-24 * s)} ${n1(21 * s)} ${n1(-31 * s)}" stroke="#d8343f" stroke-width="${n1(3.6 * s)}" stroke-linecap="round" fill="none"/>`;
    x2 += `<circle cx="${n1(21.5 * s)}" cy="${n1(-32 * s)}" r="${n1(2.2 * s)}" fill="#2b2b30"/>`;
    // De bak, rood met een gouden bies, op twee glijders.
    x2 += `<path d="M${n1(-28 * s)} ${n1(-8 * s)}L${n1(20 * s)} ${n1(-8 * s)}Q${n1(28 * s)} ${n1(-8 * s)} ${n1(26 * s)} ${n1(-18 * s)}Q${n1(32 * s)} ${n1(-14 * s)} ${n1(30 * s)} ${n1(-4 * s)}Q${n1(28 * s)} ${n1(5 * s)} ${n1(16 * s)} ${n1(5 * s)}L${n1(-22 * s)} ${n1(5 * s)}Q${n1(-30 * s)} ${n1(3 * s)} ${n1(-28 * s)} ${n1(-8 * s)}Z" fill="#c92e38"/>`;
    x2 += `<path d="M${n1(-27 * s)} ${n1(1 * s)}L${n1(28 * s)} ${n1(1 * s)}Q${n1(26 * s)} ${n1(5 * s)} ${n1(16 * s)} ${n1(5 * s)}L${n1(-22 * s)} ${n1(5 * s)}Q${n1(-27 * s)} ${n1(4 * s)} ${n1(-27 * s)} ${n1(1 * s)}Z" fill="#a8222c"/>`;
    x2 += `<path d="M${n1(-26 * s)} ${n1(-3 * s)}L${n1(24 * s)} ${n1(-3 * s)}" stroke="#f2c14e" stroke-width="${n1(1.4 * s)}"/>`;
    x2 += `<path d="M${n1(-30 * s)} ${n1(12 * s)}L${n1(24 * s)} ${n1(12 * s)}Q${n1(36 * s)} ${n1(12 * s)} ${n1(34 * s)} ${n1(3 * s)}Q${n1(32 * s)} ${n1(-2 * s)} ${n1(28 * s)} ${n1(s)}" stroke="#f2c14e" stroke-width="${n1(2 * s)}" fill="none" stroke-linecap="round"/>`;
    x2 += `<path d="M${n1(-16 * s)} ${n1(5 * s)}v${n1(7 * s)}M${n1(14 * s)} ${n1(5 * s)}v${n1(7 * s)}" stroke="#f2c14e" stroke-width="${n1(1.6 * s)}"/>`;
    return x2;
  }

  /** De lengtes langs een baan van punten, voor een plek als deel van de hele lengte. */
  function lengtes(baan) {
    const L = [0];
    for (let i = 1; i < baan.length; i++) L.push(L[i - 1] + Math.hypot(baan[i][0] - baan[i - 1][0], baan[i][1] - baan[i - 1][1]));
    return L;
  }
  /** Het punt op `f` (0 tot 1) van de baan, en de richting daar. */
  function puntOp(baan, L, f) {
    const doel = Math.max(0, Math.min(1, f)) * L[L.length - 1];
    let i = 1;
    while (i < L.length - 1 && L[i] < doel) i++;
    const [a, b] = [baan[i - 1], baan[i]];
    const t = L[i] > L[i - 1] ? (doel - L[i - 1]) / (L[i] - L[i - 1]) : 0;
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, dx: b[0] - a[0], dy: b[1] - a[1] };
  }
  /** Waar de slee staat: op de baan, licht gekanteld met de boog mee, de neus de kant op die hij vliegt. */
  function plaats(baan, L, f, maat) {
    const p = puntOp(baan, L, f);
    const links = p.dx < 0;
    const hoek = (Math.atan2(links ? -p.dy : p.dy, links ? -p.dx : p.dx) * 180) / Math.PI;
    return `translate(${n1(p.x)} ${n1(p.y)}) ${links ? 'scale(-1 1) ' : ''}rotate(${n1(hoek * 0.6)}) translate(${n1(-30 * maat)} 0)`;
  }
  /** Het spoor van sterretjes achter de slee, van het begin van de baan tot `f`: dichter bij de slee helderder. */
  function spoor(baan, L, f, maat) {
    let x2 = '';
    const n = 30;
    for (let i = 0; i < n; i++) {
      const g = (i / n) * f;
      const p = puntOp(baan, L, g);
      const dicht = f > 0 ? g / f : 0;
      const r = (i % 3 === 0 ? 2.4 : 1.3) * Math.max(0.7, maat * 1.2);
      const kleur = i % 4 === 0 ? '#fff4d6' : '#ffd27a';
      x2 += i % 3 === 0
        ? `<path data-ster d="${sterPad(p.x, p.y, r * 1.8, r * 0.6)}" fill="${kleur}" opacity="${(0.15 + dicht * 0.85).toFixed(2)}"/>`
        : `<circle data-ster cx="${n1(p.x)}" cy="${n1(p.y)}" r="${n1(r)}" fill="${kleur}" opacity="${(0.1 + dicht * 0.7).toFixed(2)}"/>`;
    }
    return x2;
  }

  /**
   * De arreslee op zijn plek op de baan (punten in de tekening, van opkomst tot ondergang), met het spoor erachter.
   * `zon`: waar de zon nu staat; daar gaat hij niet op staan. `reserve`: een boog boven het huis, voor als er op de
   * zonneboog geen vrije plek is (een korte boog vol uren).
   * @param {{ baan: number[][], avond?: boolean, maat?: number, zon?: number[] | null, reserve?: number[][] | null }} o
   */
  function slee({ baan, avond = false, maat = 0.6, zon = null, reserve = null }) {
    const goed = (b) => (b ?? []).filter((p) => p && Number.isFinite(p[0]) && Number.isFinite(p[1]));
    const pp = goed(baan);
    if (pp.length < 2) return '';
    const L = lengtes(pp);
    if (L[L.length - 1] < 40) return '';
    // Op driekwart van de boog; staat de zon daar, dan op een kwart.
    const bij = puntOp(pp, L, 0.76);
    const rust = zon && Math.hypot(bij.x - zon[0], bij.y - zon[1]) < 70 * maat + 20 ? 0.24 : 0.76;
    const alsTekst = (b) => b.map((p) => `${Math.round(p[0])},${Math.round(p[1])}`).join(' ');
    const rv = goed(reserve);
    wacht();
    return `<g class="sc-kerst" data-kerst-baan="${alsTekst(pp)}"${rv.length > 1 ? ` data-kerst-reserve="${alsTekst(rv)}"` : ''} data-kerst-rust="${rust}" data-kerst-maat="${maat.toFixed(3)}" data-kerst-avond="${avond ? 1 : 0}"><g data-kerst-spoor pointer-events="none">${spoor(pp, L, rust, maat)}</g><g data-kerst-slee transform="${plaats(pp, L, rust, maat)}" pointer-events="visiblePainted" style="cursor: pointer">${arreslee(maat, avond)}</g></g>`;
  }

  /* ---- vliegen: één keer als het scherm aangaat, of bij een tik op de slee ---- */

  const stil = () => (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) || document.documentElement.classList.contains('sc-stil');
  /** De kop van de pagina (de tekst bovenin): daar vliegt de slee bijna doorzichtig, en daar staat hij niet. */
  const koppen = () => [...document.querySelectorAll('.titel, [data-kop]')].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height);
  const raakt = (a, rr, rand = 0) => rr.some((k) => a.right + rand > k.left && a.left - rand < k.right && a.bottom + rand > k.top && a.top - rand < k.bottom);
  /** Hoeveel van de slee over wat hij mijdt valt (de oppervlakte, met wat ruimte eromheen). */
  const overlap = (a, rr, rand = 16) => rr.reduce((som, k) => som + Math.max(0, Math.min(a.right + rand, k.right) - Math.max(a.left - rand, k.left)) * Math.max(0, Math.min(a.bottom + rand, k.bottom) - Math.max(a.top - rand, k.top)), 0);

  /** Lees de baan en de maat van een getekende slee. */
  const leesBaan = (t) => (t ?? '').split(' ').filter(Boolean).map((p) => p.split(',').map(Number));
  function vanGroep(groep) {
    const baan = leesBaan(groep.getAttribute('data-kerst-baan'));
    return { baan, L: lengtes(baan), maat: Number(groep.getAttribute('data-kerst-maat')) || 0.6, rust: Number(groep.getAttribute('data-kerst-rust')) || 0.76 };
  }

  /** Plekken op de boog om te proberen, de getekende eerst. */
  const PLEKKEN = [0.76, 0.66, 0.86, 0.56, 0.34, 0.24, 0.14, 0.46];

  /**
   * Schik een vers getekende slee: een rustplek op de boog die vrij is van de kop, de zon, de maan en de labels in de
   * tekening (`data-kerst-mijd`, `.sc-labels`); sterretjes van het spoor die in de kop vallen, weg. Midden in een
   * vlucht neemt hij meteen de plek van de vlucht over.
   */
  function schik(groep) {
    if (groep.hasAttribute('data-kerst-geschikt')) return;
    groep.setAttribute('data-kerst-geschikt', '');
    const { baan, L, maat, rust } = vanGroep(groep);
    const s = groep.querySelector('[data-kerst-slee]');
    if (!s) return;
    if (vlucht) return zet(groep, vlucht.f);
    const svg = groep.closest('svg');
    const kop = koppen();
    const mijd = [...kop, ...[...(svg?.querySelectorAll('[data-kerst-mijd], .sc-labels > *') ?? [])].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height)];
    // Eerst de zonneboog, dan de boog boven het huis; de eerste vrije plek, anders de plek die het minst raakt.
    const reserve = leesBaan(groep.getAttribute('data-kerst-reserve'));
    const banen = [{ b: baan, L }, ...(reserve.length > 1 ? [{ b: reserve, L: lengtes(reserve) }] : [])];
    let beste = null;
    zoek: for (const { b, L: l } of banen) {
      for (const f of [rust, ...PLEKKEN.filter((f) => f !== rust)]) {
        s.setAttribute('transform', plaats(b, l, f, maat));
        const o = overlap(s.getBoundingClientRect(), mijd);
        if (!beste || o < beste.o) beste = { b, l, f, o };
        if (o === 0) break zoek;
      }
    }
    if (beste.b !== baan) groep.setAttribute('data-kerst-baan', beste.b.map((p) => p.join(',')).join(' '));
    groep.setAttribute('data-kerst-rust', String(beste.f));
    s.setAttribute('transform', plaats(beste.b, beste.l, beste.f, maat));
    const sp = groep.querySelector('[data-kerst-spoor]');
    if (sp) sp.innerHTML = spoor(beste.b, beste.l, beste.f, maat);
    if (kop.length) for (const st of groep.querySelectorAll('[data-ster]')) if (raakt(st.getBoundingClientRect(), kop)) st.remove();
  }

  /** Zet de slee op `f`, met het spoor tot daar; boven de kop bijna doorzichtig. */
  function zet(groep, f) {
    const { baan, L, maat } = vanGroep(groep);
    const s = groep.querySelector('[data-kerst-slee]');
    if (!s) return;
    s.setAttribute('transform', plaats(baan, L, f, maat));
    const sp = groep.querySelector('[data-kerst-spoor]');
    const k = koppen();
    if (sp) {
      sp.innerHTML = spoor(baan, L, f, maat);
      if (k.length) for (const st of sp.querySelectorAll('[data-ster]')) if (raakt(st.getBoundingClientRect(), k)) st.remove();
    }
    s.setAttribute('opacity', k.length && raakt(s.getBoundingClientRect(), k) ? '0.25' : '1');
  }

  /** @type {{ f: number } | null} */
  let vlucht = null;
  /** Vlieg de hele boog langs, in een tel of acht, en land op de plek waar hij stond. */
  function vlieg() {
    if (vlucht || stil() || document.visibilityState === 'hidden') return;
    const groepen = () => [...document.querySelectorAll('.sc-kerst')].filter((g) => g.getBoundingClientRect().width);
    if (!groepen().length) return;
    const begin = performance.now();
    const van = 0.02;
    vlucht = { f: van };
    const stap = (nu) => {
      const gg = groepen();
      const rust = gg.length ? Number(gg[0].getAttribute('data-kerst-rust')) || 0.76 : 0.76;
      const duur = 9000 * (rust - van) + 1500;
      const t = Math.min(1, (nu - begin) / duur);
      // Langzaam landen.
      vlucht.f = van + (1 - (1 - t) ** 2) * (rust - van);
      for (const g of gg) zet(g, t < 1 ? vlucht.f : Number(g.getAttribute('data-kerst-rust')) || 0.76);
      if (t < 1 && gg.length) requestAnimationFrame(stap);
      else vlucht = null;
    };
    requestAnimationFrame(stap);
  }

  // Wacht tot een slee in beeld komt (de tekening wordt er vaak opnieuw in gezet): schikken, en de eerste keer vliegen.
  let kijker = null;
  let gevlogen = false;
  function wacht() {
    if (kijker || typeof MutationObserver === 'undefined' || typeof document === 'undefined' || !document.body) return;
    kijker = new MutationObserver(() => {
      const nieuw = document.querySelectorAll('.sc-kerst:not([data-kerst-geschikt])');
      if (!nieuw.length) return;
      nieuw.forEach(schik);
      if (!gevlogen) {
        gevlogen = true;
        setTimeout(vlieg, 700);
      }
    });
    kijker.observe(document.body, { childList: true, subtree: true });
    // Het scherm gaat weer aan (de pagina wordt zichtbaar): nog een keer.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') setTimeout(vlieg, 700);
    });
    // Een tik op de slee.
    document.addEventListener('click', (e) => {
      if (e.target instanceof Element && e.target.closest('[data-kerst-slee]')) vlieg();
    });
  }

  global.huisKerst = { boom, slee, vlieg };
})(typeof window !== 'undefined' ? window : globalThis);
