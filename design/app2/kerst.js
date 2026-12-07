/*
 * Kerst in het huis (schets, 7 december 2026). Alleen op 24, 25 en 26
 * december, in plaats van de lichtjes langs de goot (besluit 198):
 *
 * - De kale boom wordt een versierde kerstboom: een spar met ballen, lichtjes
 *   en een ster. 's Avonds branden de lichtjes en de ster.
 * - De zonneboog wordt de baan van de arreslee: de kerstman met zijn
 *   rendieren vliegt langs de boog over het huis, met een spoor van
 *   sterretjes. De zon en de maan blijven waar ze zijn.
 * - Stil getekend (besluit 195): de slee staat op een vaste plek op de boog.
 *   Overvliegen gebeurt één keer als het scherm aangaat, of bij een tik op de slee;
 *   met Minder beweging nooit.
 *
 * De tekening ligt over een echt beeld van Thuis (voorbeeldhuis, 24 december,
 * winter, zonder de slinger). Wand en telefoon delen dit bestand.
 */
(() => {
  const tel = document.body.dataset.scherm === 'tel';
  const W = tel ? 390 : 1280;
  const H = tel ? 844 : 800;

  /* Waar de dingen staan in de beelden (gemeten in het voorbeeldhuis, 24-12). */
  const PLEK = tel
    ? { boog: 'M 45 322 Q 190 118 336 322', bomen: [[80, 349, 0.62], [363, 387, 0.62]], slee: { dag: 0.72, avond: 0.28 }, maat: 0.5, vrij: [[0, 0, 390, 212]] }
    : { boog: 'M 185 312 Q 480 18 800 302', bomen: [[250, 388, 1], [770, 457, 0.85]], slee: { dag: 0.76, avond: 0.76 }, maat: 0.82, vrij: [[80, 95, 480, 300]] };

  const wortel = document.querySelector('[data-kerst]');
  const knoppen = document.querySelector('[data-kerst-knoppen]');
  let moment = location.hash === '#avond' ? 'avond' : 'dag';
  let vliegt = null;
  const stil = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- de kerstboom: een spar in drie lagen, ballen, lichtjes en een ster ---- */
  function kerstboom(x, y, s, avond) {
    const h = 86 * s;
    const b = 58 * s;
    const lagen = [
      { boven: 0.3, onder: 0.62, breed: 0.62 },
      { boven: 0.5, onder: 0.84, breed: 0.82 },
      { boven: 0.7, onder: 1.0, breed: 1.0 },
    ].reverse();
    const yv = (f) => y - h + f * h; // f = 0 bovenin, 1 op de grond
    const stam = `<rect x="${x - 4 * s}" y="${yv(0.97)}" width="${8 * s}" height="${0.1 * h}" rx="${2 * s}" fill="#4a3a2c"/>`;
    const schaduw = `<ellipse cx="${x}" cy="${y + 2 * s}" rx="${b * 0.55}" ry="${b * 0.16}" fill="#02050a" opacity="0.35"/>`;
    const groen = avond ? ['#285a44', '#1d4634', '#14352a'] : ['#4f9e70', '#3a7f59', '#2b6446'];
    const sparren = lagen
      .map((l, i) => {
        const top = yv(1 - l.onder - 0.36 + l.boven * 0.5);
        const voet = yv(l.onder);
        const half = (b / 2) * l.breed;
        const tand = half / 3;
        const rand = `L ${x + half} ${voet} Q ${x + half - tand} ${voet - 4 * s} ${x + half - tand * 1.5} ${voet + 2 * s} Q ${x} ${voet - 5 * s} ${x - half + tand * 1.5} ${voet + 2 * s} Q ${x - half + tand} ${voet - 4 * s} ${x - half} ${voet} Z`;
        const sneeuw = avond ? '' : `<path d="M ${x - half * 0.92} ${voet - 1 * s} Q ${x - half * 0.5} ${voet - 6 * s} ${x - half * 0.15} ${voet - 1 * s} M ${x + half * 0.2} ${voet - 1 * s} Q ${x + half * 0.55} ${voet - 6 * s} ${x + half * 0.9} ${voet - 1 * s}" stroke="#f4f7fa" stroke-width="${2.6 * s}" fill="none" stroke-linecap="round" opacity="0.92"/>`;
        return `<path d="M ${x} ${top} ${rand}" fill="url(#kb-groen-${moment})"/>${sneeuw}<path d="M ${x} ${top} L ${x + half * 0.35} ${voet - 3 * s}" stroke="${groen[0]}" stroke-width="${1.2 * s}" opacity="0.6"/>${i === 0 ? '' : ''}`;
      })
      .join('');
    // Een snoer lichtjes in twee bochten, en ballen ertussen.
    const lichtjes = [
      [-0.32, 0.86], [-0.16, 0.89], [0, 0.9], [0.16, 0.88], [0.32, 0.85],
      [-0.24, 0.66], [-0.08, 0.69], [0.08, 0.69], [0.22, 0.66],
      [-0.12, 0.47], [0.04, 0.49], [0.14, 0.46],
    ];
    const snoer = lichtjes
      .map(([dx, f], i) => {
        const cx = x + dx * b;
        const cy = yv(f);
        const kleur = ['#ffd27a', '#ffe9b8', '#ffc56b'][i % 3];
        return `${avond ? `<circle cx="${cx}" cy="${cy}" r="${4.5 * s}" fill="${kleur}" opacity="0.35" filter="url(#kb-gloed)"/>` : ''}<circle cx="${cx}" cy="${cy}" r="${1.5 * s}" fill="${avond ? kleur : '#f3d8a8'}"/>`;
      })
      .join('');
    const ballen = [
      [-0.22, 0.79, '#e8504f'], [0.1, 0.8, '#f2c14e'], [0.27, 0.76, '#7cc7ff'],
      [-0.06, 0.6, '#7cc7ff'], [0.15, 0.57, '#e8504f'], [-0.18, 0.56, '#f2c14e'],
      [0.02, 0.39, '#e8504f'],
    ]
      .map(([dx, f, k]) => `<circle cx="${x + dx * b}" cy="${yv(f)}" r="${3.2 * s}" fill="${k}"/><circle cx="${x + dx * b - 1 * s}" cy="${yv(f) - 1 * s}" r="${1 * s}" fill="#fff" opacity="0.7"/>`)
      .join('');
    const sy = yv(0.06);
    const ster = `${avond ? `<circle cx="${x}" cy="${sy}" r="${14 * s}" fill="#ffd27a" opacity="0.4" filter="url(#kb-gloed)"/>` : ''}<path d="${sterPad(x, sy, 7 * s, 3 * s)}" fill="#ffd27a" stroke="#f2a93b" stroke-width="${0.8 * s}"/>`;
    return `<g class="kb-boom">${schaduw}${stam}${sparren}${snoer}${ballen}${ster}</g>`;
  }
  function sterPad(cx, cy, R, r) {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const h = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r : R;
      d += `${i ? 'L' : 'M'} ${(cx + Math.cos(h) * rr).toFixed(1)} ${(cy + Math.sin(h) * rr).toFixed(1)} `;
    }
    return `${d}Z`;
  }

  /* ---- de arreslee: twee paar rendieren, de slee met de kerstman en de zak ---- */
  function rendier(x, y, s, neus, avond, fase) {
    const poot = (dx, kant) => {
      const a = (kant ? 0.9 : -0.7) + fase * 0.2;
      return `<path d="M ${x + dx} ${y + 4 * s} l ${Math.cos(a) * 9 * s} ${Math.abs(Math.sin(a)) * 6 * s + 3 * s}" stroke="#6b4429" stroke-width="${2.2 * s}" stroke-linecap="round"/>`;
    };
    return `<g>
      ${poot(-7 * s, 0)}${poot(-4 * s, 1)}${poot(7 * s, 0)}${poot(10 * s, 1)}
      <ellipse cx="${x}" cy="${y}" rx="${12 * s}" ry="${6 * s}" fill="#9a6a45"/>
      <ellipse cx="${x - 1 * s}" cy="${y + 2.5 * s}" rx="${8 * s}" ry="${3 * s}" fill="#c99a70" opacity="0.7"/>
      <path d="M ${x + 9 * s} ${y - 2 * s} Q ${x + 14 * s} ${y - 10 * s} ${x + 17 * s} ${y - 11 * s}" stroke="#9a6a45" stroke-width="${5 * s}" stroke-linecap="round" fill="none"/>
      <ellipse cx="${x + 20 * s}" cy="${y - 12 * s}" rx="${5 * s}" ry="${3.4 * s}" fill="#9a6a45"/>
      <path d="M ${x + 16 * s} ${y - 15 * s} l ${-2 * s} ${-7 * s} m ${1 * s} ${3 * s} l ${-4 * s} ${-1 * s} M ${x + 19 * s} ${y - 15 * s} l ${1 * s} ${-7 * s} m ${-0.5 * s} ${3 * s} l ${3 * s} ${-2 * s}" stroke="#d9b483" stroke-width="${1.4 * s}" stroke-linecap="round" fill="none"/>
      <circle cx="${x + 19 * s}" cy="${y - 13.5 * s}" r="${0.9 * s}" fill="#1a1410"/>
      ${neus ? `${avond ? `<circle cx="${x + 25 * s}" cy="${y - 12 * s}" r="${7 * s}" fill="#ff5a4f" opacity="0.55" filter="url(#kb-gloed)"/>` : ''}<circle cx="${x + 25 * s}" cy="${y - 12 * s}" r="${2.3 * s}" fill="#ff4a3f"/>` : `<circle cx="${x + 24.5 * s}" cy="${y - 12 * s}" r="${1.4 * s}" fill="#3a2418"/>`}
      <path d="M ${x - 12 * s} ${y - 1 * s} l ${-3 * s} ${-2 * s}" stroke="#f4ece0" stroke-width="${2.2 * s}" stroke-linecap="round"/>
    </g>`;
  }
  function slee(s, avond, fase = 0) {
    // Getekend met de neus naar rechts, (0,0) is het midden van de slee.
    const leidsel = `<path d="M ${14 * s} ${-6 * s} Q ${40 * s} ${-14 * s} ${66 * s} ${-14 * s} L ${118 * s} ${-16 * s}" stroke="#f2c14e" stroke-width="${1.2 * s}" fill="none" opacity="0.9"/>`;
    const dieren = `${rendier(62 * s, -12 * s, s, false, avond, fase)}${rendier(104 * s, -16 * s, s, true, avond, -fase)}`;
    const zak = `<path d="M ${-24 * s} ${-6 * s} Q ${-30 * s} ${-26 * s} ${-14 * s} ${-28 * s} Q ${-2 * s} ${-26 * s} ${-8 * s} ${-6 * s} Z" fill="#7a3b2e"/>
      <rect x="${-24 * s}" y="${-33 * s}" width="${8 * s}" height="${7 * s}" rx="${1 * s}" fill="#7cc7ff"/><path d="M ${-20 * s} ${-33 * s} v ${7 * s}" stroke="#f4f7fa" stroke-width="${1.2 * s}"/>
      <rect x="${-15 * s}" y="${-35 * s}" width="${7 * s}" height="${8 * s}" rx="${1 * s}" fill="#64d3a0"/><path d="M ${-15 * s} ${-31 * s} h ${7 * s}" stroke="#f2c14e" stroke-width="${1.2 * s}"/>`;
    const kerstman = `<g>
      <path d="M ${-6 * s} ${-6 * s} Q ${-8 * s} ${-22 * s} ${2 * s} ${-24 * s} Q ${12 * s} ${-22 * s} ${10 * s} ${-6 * s} Z" fill="#d8343f"/>
      <path d="M ${-6 * s} ${-12 * s} h ${16 * s}" stroke="#f4f7fa" stroke-width="${2 * s}"/>
      <circle cx="${3 * s}" cy="${-29 * s}" r="${5 * s}" fill="#f3c9a5"/>
      <path d="M ${-1.5 * s} ${-28 * s} Q ${3 * s} ${-16 * s} ${7.5 * s} ${-28 * s} Q ${3 * s} ${-25 * s} ${-1.5 * s} ${-28 * s} Z" fill="#f4f7fa"/>
      <path d="M ${-2.5 * s} ${-31 * s} Q ${2 * s} ${-44 * s} ${12 * s} ${-38 * s} L ${8.5 * s} ${-31 * s} Z" fill="#d8343f"/>
      <path d="M ${-3 * s} ${-31 * s} h ${12 * s}" stroke="#f4f7fa" stroke-width="${2.4 * s}" stroke-linecap="round"/>
      <circle cx="${12.5 * s}" cy="${-38 * s}" r="${2.4 * s}" fill="#f4f7fa"/>
      <path d="M ${9 * s} ${-19 * s} Q ${18 * s} ${-24 * s} ${21 * s} ${-31 * s}" stroke="#d8343f" stroke-width="${3.6 * s}" stroke-linecap="round" fill="none"/>
      <circle cx="${21.5 * s}" cy="${-32 * s}" r="${2.2 * s}" fill="#2b2b30"/>
    </g>`;
    const bak = `<path d="M ${-28 * s} ${-8 * s} L ${20 * s} ${-8 * s} Q ${28 * s} ${-8 * s} ${26 * s} ${-18 * s} Q ${32 * s} ${-14 * s} ${30 * s} ${-4 * s} Q ${28 * s} ${5 * s} ${16 * s} ${5 * s} L ${-22 * s} ${5 * s} Q ${-30 * s} ${3 * s} ${-28 * s} ${-8 * s} Z" fill="url(#kb-slee)"/>
      <path d="M ${-26 * s} ${-3 * s} L ${24 * s} ${-3 * s}" stroke="#f2c14e" stroke-width="${1.4 * s}"/>
      <path d="M ${-30 * s} ${12 * s} L ${24 * s} ${12 * s} Q ${36 * s} ${12 * s} ${34 * s} ${3 * s} Q ${32 * s} ${-2 * s} ${28 * s} ${1 * s}" stroke="#f2c14e" stroke-width="${2 * s}" fill="none" stroke-linecap="round"/>
      <path d="M ${-16 * s} ${5 * s} v ${7 * s} M ${14 * s} ${5 * s} v ${7 * s}" stroke="#f2c14e" stroke-width="${1.6 * s}"/>`;
    return `<g class="kb-slee">${leidsel}${dieren}${zak}${kerstman}${bak}</g>`;
  }

  /* ---- het spoor: sterretjes langs de boog, achter de slee ---- */
  function spoor(pad, tot, avond) {
    const lengte = pad.getTotalLength();
    let s = '';
    const n = tel ? 22 : 38;
    for (let i = 0; i < n; i++) {
      const f = (i / n) * tot;
      const p = pad.getPointAtLength(f * lengte);
      // Niet door de kop bovenin: daar vervaagt de zonneboog in de app ook (o.vrij).
      if (PLEK.vrij.some(([x0, y0, x1, y1]) => p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1)) continue;
      const dicht = f / tot; // dichter bij de slee: helderder
      const r = (i % 3 === 0 ? 2.4 : 1.3) * (tel ? 0.8 : 1);
      const kleur = i % 4 === 0 ? '#fff4d6' : '#ffd27a';
      s += i % 3 === 0
        ? `<path d="${sterPad(p.x, p.y, r * 1.8, r * 0.6)}" fill="${kleur}" opacity="${(0.15 + dicht * 0.85).toFixed(2)}"/>`
        : `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r}" fill="${kleur}" opacity="${(0.1 + dicht * 0.7).toFixed(2)}"/>`;
    }
    return `<g class="kb-spoor" ${avond ? 'filter="url(#kb-zacht)"' : ''}>${s}</g>`;
  }

  function teken(f = PLEK.slee[moment], fase = 0, inVlucht = false) {
    const avond = moment === 'avond';
    const defs = `<defs>
      <filter id="kb-gloed" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="3"/></filter>
      <filter id="kb-zacht" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="0.4"/></filter>
      <linearGradient id="kb-groen-dag" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5fb07f"/><stop offset="0.55" stop-color="#3a7f59"/><stop offset="1" stop-color="#2b6446"/></linearGradient>
      <linearGradient id="kb-groen-avond" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2f6a50"/><stop offset="0.55" stop-color="#1f4a37"/><stop offset="1" stop-color="#14352a"/></linearGradient>
      <linearGradient id="kb-slee" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2474f"/><stop offset="1" stop-color="#a8222c"/></linearGradient>
    </defs>`;
    wortel.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${defs}<path d="${PLEK.boog}" fill="none" stroke="none" data-boog/><g data-spoor></g>${PLEK.bomen.map(([x, y, s]) => kerstboom(x, y, s, avond)).join('')}<g data-slee></g></svg>`;
    const pad = wortel.querySelector('[data-boog]');
    wortel.querySelector('[data-spoor]').outerHTML = spoor(pad, f, avond);
    const L = pad.getTotalLength();
    const p = pad.getPointAtLength(f * L);
    const q = pad.getPointAtLength(Math.min(L, f * L + 4));
    const hoek = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI;
    const overKop = inVlucht && PLEK.vrij.some(([x0, y0, x1, y1]) => p.x > x0 - 30 && p.x < x1 + 30 && p.y > y0 && p.y < y1 + 20);
    wortel.querySelector('[data-slee]').outerHTML = `<g opacity="${overKop ? 0.25 : 1}" style="transition: opacity 0.4s" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${(hoek * 0.6).toFixed(1)}) translate(${(-30 * PLEK.maat).toFixed(1)} 0)">${slee(PLEK.maat, avond, fase)}</g>`;
  }

  function zet() {
    document.querySelector('.scherm').dataset.moment = moment;
    knoppen.querySelectorAll('[data-moment]').forEach((k) => k.setAttribute('aria-pressed', String(k.dataset.moment === moment)));
    teken();
  }

  /* Overvliegen: één keer langs de hele boog, in zo'n acht tellen, dan weer op zijn plek. */
  function vlieg(toch = false) {
    // Vanzelf nooit met Minder beweging; de knop van de schets laat het toch zien.
    if (vliegt || (stil && !toch)) return;
    // De hele boog langs; boven de kop bijna doorzichtig, zodat de tekst leesbaar blijft. Landt op zijn plek.
    const tot = PLEK.slee[moment];
    const van = 0.02;
    const begin = performance.now();
    const duur = 9000 * (tot - van) + 1500;
    const stap = (nu) => {
      const t = Math.min(1, (nu - begin) / duur);
      const zacht = 1 - (1 - t) ** 2; // langzaam landen
      const f = van + zacht * (tot - van);
      teken(f, Math.sin(nu / 160), true);
      if (t < 1) vliegt = requestAnimationFrame(stap);
      else {
        vliegt = null;
        teken();
      }
    };
    vliegt = requestAnimationFrame(stap);
  }

  knoppen.addEventListener('click', (e) => {
    const k = e.target.closest('button');
    if (!k) return;
    if (k.dataset.moment) {
      moment = k.dataset.moment;
      history.replaceState(null, '', `#${moment}`);
      if (vliegt) cancelAnimationFrame(vliegt), (vliegt = null);
      zet();
    }
    if (k.hasAttribute('data-vlieg')) vlieg(true);
  });
  wortel.addEventListener('click', () => vlieg());
  zet();
  // Zoals op de wand als het scherm aangaat: één keer overvliegen.
  setTimeout(vlieg, 700);
})();
