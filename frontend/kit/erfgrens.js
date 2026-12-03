/*
 * De erfgrens (stap 7, schets G): een lijn met rechte hoeken om het erf, los van
 * de delen erbinnen. In meters op het papier, [u, v] per hoek, met de klok mee of
 * ertegen in. Alleen rekenen; tekenen en slepen doet de tekenaar.
 *
 * - Een hoek slepen maakt een inham (naar binnen) of een uitstulping (naar buiten):
 *   zo krijg je een L-vorm (keuze Ricardo: hoek inslepen).
 * - Een rand slepen schuift die rand recht van zich af.
 * - Een grens die zichzelf zou kruisen of te klein wordt, telt niet: dan blijft de vorige.
 */
(function (global) {
  'use strict';
  const m1 = (n) => Math.round(n * 10) / 10;
  const gelijk = (a, b) => Math.abs(a - b) < 0.05;
  /** Zo klein mag een stuk grens hooguit worden. */
  const MIN = 1;

  /** Een rechthoek als grens. */
  const rechthoek = (u, v, b, d) => [[m1(u), m1(v)], [m1(u + b), m1(v)], [m1(u + b), m1(v + d)], [m1(u), m1(v + d)]];

  /** Dubbele punten en punten midden op een rechte lijn eruit. */
  function vereenvoudig(p) {
    let uit = p.map(([u, v]) => [m1(u), m1(v)]);
    for (let n = 0; n < 4; n++) {
      const voor = uit.length;
      uit = uit.filter((q, i) => {
        const r = uit[(i + 1) % uit.length];
        return !(gelijk(q[0], r[0]) && gelijk(q[1], r[1]));
      });
      uit = uit.filter((q, i) => {
        const a = uit[(i - 1 + uit.length) % uit.length];
        const b = uit[(i + 1) % uit.length];
        return !((gelijk(a[0], q[0]) && gelijk(q[0], b[0])) || (gelijk(a[1], q[1]) && gelijk(q[1], b[1])));
      });
      if (uit.length === voor) break;
    }
    return uit;
  }

  /** Alle randen recht (alleen langs u of langs v). */
  const recht = (p) => p.every((q, i) => {
    const r = p[(i + 1) % p.length];
    return gelijk(q[0], r[0]) || gelijk(q[1], r[1]);
  });

  /** Kruisen twee randen elkaar (of raken ze elkaar zonder buren te zijn)? */
  function kruist(a, b, c, d) {
    const hor = (x, y) => gelijk(x[1], y[1]);
    const [p, q] = hor(a, b) ? [[a, b], [c, d]] : [[c, d], [a, b]];
    if (hor(p[0], p[1]) && hor(q[0], q[1])) {
      // Twee liggende randen: alleen als ze op dezelfde lijn liggen en overlappen.
      return gelijk(p[0][1], q[0][1]) && Math.min(Math.max(p[0][0], p[1][0]), Math.max(q[0][0], q[1][0])) - Math.max(Math.min(p[0][0], p[1][0]), Math.min(q[0][0], q[1][0])) > -0.05;
    }
    if (!hor(p[0], p[1]) && !hor(q[0], q[1])) {
      return gelijk(p[0][0], q[0][0]) && Math.min(Math.max(p[0][1], p[1][1]), Math.max(q[0][1], q[1][1])) - Math.max(Math.min(p[0][1], p[1][1]), Math.min(q[0][1], q[1][1])) > -0.05;
    }
    const [h, s] = hor(p[0], p[1]) ? [p, q] : [q, p];
    const y = h[0][1];
    const x = s[0][0];
    const inH = x >= Math.min(h[0][0], h[1][0]) - 0.05 && x <= Math.max(h[0][0], h[1][0]) + 0.05;
    const inS = y >= Math.min(s[0][1], s[1][1]) - 0.05 && y <= Math.max(s[0][1], s[1][1]) + 0.05;
    return inH && inS;
  }

  /** Een goede grens: minstens vier hoeken, rechte randen, randen van minstens 1 m, en hij kruist zichzelf niet. */
  function goed(p) {
    if (!Array.isArray(p) || p.length < 4 || !recht(p)) return false;
    const n = p.length;
    for (let i = 0; i < n; i++) {
      const a = p[i];
      const b = p[(i + 1) % n];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < MIN - 0.05) return false;
      for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        if (kruist(a, b, p[j], p[(j + 1) % n])) return false;
      }
    }
    return true;
  }

  /** De oppervlakte met teken: positief of negatief naar de draairichting. */
  const metTeken = (p) => p.reduce((s, q, i) => {
    const r = p[(i + 1) % p.length];
    return s + q[0] * r[1] - r[0] * q[1];
  }, 0) / 2;
  /** De oppervlakte in m². */
  const oppervlakte = (p) => Math.abs(metTeken(p));
  /** Een nieuwe grens telt alleen als hij goed is en niet omklapt (een rand voorbij de overkant). */
  const alsGoed = (was, nieuw) => (goed(nieuw) && Math.sign(metTeken(nieuw)) === Math.sign(metTeken(was)) ? nieuw : null);

  /** De rechthoek eromheen. */
  function maat(p) {
    const us = p.map((q) => q[0]);
    const vs = p.map((q) => q[1]);
    const u = Math.min(...us);
    const v = Math.min(...vs);
    return { u, v, b: m1(Math.max(...us) - u), d: m1(Math.max(...vs) - v) };
  }

  /** Ligt een punt binnen de grens? */
  function binnen(p, [x, y]) {
    let in_ = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [xi, yi] = p[i];
      const [xj, yj] = p[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) in_ = !in_;
    }
    return in_;
  }

  /**
   * Hoek i naar q. Naar binnen wordt de hoek drie hoeken: een inham, zo krijg je een L-vorm. Naar buiten schuiven
   * de twee randen aan de hoek mee, zodat het erf daar groter wordt. Geeft null als dat geen goede grens is.
   */
  function hoekNaar(p, i, q) {
    const n = p.length;
    const a = p[(i - 1 + n) % n];
    const h = p[i];
    const [x, y] = [m1(q[0]), m1(q[1])];
    if (gelijk(x, h[0]) && gelijk(y, h[1])) return p;
    // Komt de rand naar deze hoek langs u (liggend), dan eerst langs u naar de nieuwe plek.
    const liggend = gelijk(a[1], h[1]);
    if (binnen(p, [x, y])) {
      const drie = liggend ? [[x, h[1]], [x, y], [h[0], y]] : [[h[0], y], [x, y], [x, h[1]]];
      return alsGoed(p, vereenvoudig([...p.slice(0, i), ...drie, ...p.slice(i + 1)]));
    }
    // Naar buiten: de rand ervoor en de rand erna schuiven naar de nieuwe plek.
    const voor = (i - 1 + n) % n;
    const na = (i + 1) % n;
    const uit = p.map((r, j) => {
      if (j === i) return [x, y];
      if (j === voor) return liggend ? [r[0], y] : [x, r[1]];
      if (j === na) return liggend ? [x, r[1]] : [r[0], y];
      return r;
    });
    return alsGoed(p, vereenvoudig(uit));
  }

  /** Rand i (van hoek i naar hoek i+1) een stuk d recht van zich af. Geeft null als dat geen goede grens is. */
  function randNaar(p, i, d) {
    const n = p.length;
    const a = p[i];
    const b = p[(i + 1) % n];
    const liggend = gelijk(a[1], b[1]);
    const uit = p.map((q, j) => (j === i || j === (i + 1) % n ? (liggend ? [q[0], m1(q[1] + d)] : [m1(q[0] + d), q[1]]) : q));
    return alsGoed(p, vereenvoudig(uit));
  }

  /** De randen met hun lengte en of ze liggen (langs u). */
  const randen = (p) => p.map((a, i) => {
    const b = p[(i + 1) % p.length];
    return { i, a, b, liggend: gelijk(a[1], b[1]), lengte: m1(Math.hypot(b[0] - a[0], b[1] - a[1])) };
  });

  /**
   * De buitenrand van een stuk dat met ruitjes is gegeven (vol(x, y) per ruitje van `cel` meter, x van 0 tot W,
   * y van 0 tot H), in meters met `nul` als hoek van ruitje 0,0. Liggen er losse stukken, dan de rechthoek om alles.
   */
  function omtrekVan(vol, W, H, cel, nul = [0, 0]) {
    const randen_ = new Map();
    let aantal = 0;
    let eerste = null;
    const zet = (x0, y0, x1, y1) => {
      randen_.set(`${x0},${y0}`, [x1, y1]);
      aantal++;
      if (!eerste || y0 < eerste[1] || (y0 === eerste[1] && x0 < eerste[0])) eerste = [x0, y0];
    };
    let x0 = W;
    let y0 = H;
    let x1 = -1;
    let y1 = -1;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!vol(x, y)) continue;
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
        // Met de klok mee om elk vol ruitje; alleen waar het buurruitje leeg is.
        if (y === 0 || !vol(x, y - 1)) zet(x, y, x + 1, y);
        if (x === W - 1 || !vol(x + 1, y)) zet(x + 1, y, x + 1, y + 1);
        if (y === H - 1 || !vol(x, y + 1)) zet(x + 1, y + 1, x, y + 1);
        if (x === 0 || !vol(x - 1, y)) zet(x, y + 1, x, y);
      }
    }
    if (!eerste) return null;
    const naar = ([x, y]) => [m1(nul[0] + x * cel), m1(nul[1] + y * cel)];
    const rondom = () => rechthoek(nul[0] + x0 * cel, nul[1] + y0 * cel, (x1 - x0 + 1) * cel, (y1 - y0 + 1) * cel);
    /** @type {number[][]} */
    const lus = [eerste];
    let nu = randen_.get(`${eerste[0]},${eerste[1]}`);
    let stappen = 0;
    while (nu && !(nu[0] === eerste[0] && nu[1] === eerste[1]) && stappen++ < aantal) {
      lus.push(nu);
      nu = randen_.get(`${nu[0]},${nu[1]}`);
    }
    // Was de lus niet alles (losse stukken, of een gat): de rechthoek om alles.
    const p = vereenvoudig(lus.map(naar));
    const lang = lus.length;
    const buitenrand = 2 * (x1 - x0 + 1) + 2 * (y1 - y0 + 1);
    if (!goed(p) || lang < buitenrand || lang < aantal) return rondom();
    return p;
  }

  global.erfGrens = { rechthoek, vereenvoudig, goed, oppervlakte, maat, binnen, hoekNaar, randNaar, randen, omtrekVan };
})(typeof window !== 'undefined' ? window : globalThis);
