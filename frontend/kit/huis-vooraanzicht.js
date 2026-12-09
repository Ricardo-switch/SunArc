/*
 * Het Standaardhuis van voren (schets G, tab Huis): de etages op elkaar, elke
 * kamer een vak, het dak erboven, de buren gestippeld ernaast, en wat rond het
 * huis staat (garage, carport, tuinhuis, tuin). Alleen een plaatje: de pagina
 * geeft de gegevens, een tik op een etage met `data-voor-etage` doet de pagina.
 */
(function (global) {
  'use strict';
  const T = (k, p) => global.taal.t(k, p);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const r1 = (n) => Math.round(n * 10) / 10;
  const el = (naam, a, binnen = '') => `<${naam} ${Object.entries(a).map(([k, v]) => `${k}="${typeof v === 'number' ? r1(v) : esc(v)}"`).join(' ')}>${binnen}</${naam}>`;
  const tekst = (x, y, t, o = {}) => el('text', { x, y, 'text-anchor': o.anker ?? 'middle', 'font-size': o.fs ?? 13, 'font-weight': o.w ?? 700, fill: o.kleur ?? '#eef3f7', 'pointer-events': 'none' }, esc(t));
  const LIJN = '#eef3f7';
  const groot = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  const BLAUW = 'rgb(111 211 255 / 0.12)';
  const BLAUWRAND = 'rgb(111 211 255 / 0.4)';

  /** Een naam over hooguit twee regels, korter als hij niet past. */
  function regels(naam, breed, fs) {
    const past = (s) => s.length * fs * 0.56 <= breed;
    if (past(naam)) return [naam];
    const woorden = naam.split(/\s+/);
    if (woorden.length > 1) {
      for (let i = woorden.length - 1; i > 0; i--) {
        const a = woorden.slice(0, i).join(' ');
        const b = woorden.slice(i).join(' ');
        if (past(a) && past(b)) return [a, b];
      }
    }
    const n = Math.max(3, Math.floor(breed / (fs * 0.56)) - 1);
    return [naam.length > n ? `${naam.slice(0, n)}…` : naam];
  }

  /**
   * @param {object} o
   *   etages: [{ id, naam, kamers: [naam] }] van beneden naar boven, zonder buiten;
   *   dak: 'zadel' of 'plat'; zolder: de bovenste etage zit onder het zadeldak;
   *   woning: { soort, buren, verdieping, erboven }; rond: { garage, carport, tuinhuis, tuin, voortuin }; tel.
   * @param {number} W
   * @param {number} H
   */
  function svg(o, W, H) {
    const tel = !!o.tel;
    const woning = o.woning ?? { soort: 'vrijstaand', buren: [] };
    const flat = woning.soort === 'appartement';
    const buren = woning.buren ?? [];
    const rond = o.rond ?? {};
    const etages = o.etages.length ? o.etages : [{ id: 'bg', naam: '', kamers: [] }];
    const onderDak = o.dak === 'zadel' && o.zolder && etages.length > 1 ? etages[etages.length - 1] : null;
    const romp = onderDak ? etages.slice(0, -1) : etages;
    const erboven = flat ? Math.min(2, woning.erboven ?? 1) : 0;
    const eronder = flat ? Math.min(1, woning.verdieping ?? 1) : 0;
    const zadel = o.dak === 'zadel' && !erboven;
    // In meters: een etage 2,8 hoog, het huis 9 breed, het dak 3,6 hoog.
    const EH = 2.8;
    const HB = 9;
    const DAK = zadel ? 3.6 : 0.4;
    // Op de telefoon staat wat naast het huis staat smaller, zodat het huis zelf groter blijft.
    const k = tel ? 0.72 : 1;
    const links = buren.includes('links') || flat ? 2.2 * k : 0;
    const rechts = buren.includes('rechts') || flat ? 2.2 * k : 0;
    const garageKant = rond.garage ? (buren.includes('rechts') && !buren.includes('links') ? 'links' : 'rechts') : null;
    const carportKant = rond.carport ? (garageKant === 'rechts' || (buren.includes('rechts') && !buren.includes('links')) ? 'links' : 'rechts') : null;
    const bij = (kant) => (garageKant === kant ? 4.4 * k : 0) + (carportKant === kant ? 3.6 * k : 0);
    const huisje = rond.tuinhuis && !flat ? 3 * k : 0;
    const breed = links + rechts + HB + bij('links') + bij('rechts') + huisje + 1.2;
    const hoog = (romp.length + erboven + eronder) * EH + DAK + 0.6;
    const onderRuimte = tel ? 34 : 52;
    const s = Math.min((W - 24) / breed, (H - onderRuimte - 16) / hoog, tel ? 40 : 56);
    const x0 = (W - breed * s) / 2 + 0.6 * s;
    const grond = (H - onderRuimte + hoog * s) / 2 + 4;
    const huisX = x0 + (bij('links') + links) * s;
    const eh = EH * s;
    const hb = HB * s;
    const fs = tel ? 10.5 : 13;
    const d = [];

    // De buren: gestippeld, net zo hoog als het huis.
    const burenHoog = (romp.length + eronder) * eh;
    const buur = (x, w) => d.push(el('rect', { x, y: grond - burenHoog - (flat ? erboven * eh : 0), width: w, height: burenHoog + (flat ? erboven * eh : 0), fill: 'rgb(255 255 255 / 0.04)', stroke: 'rgb(255 255 255 / 0.2)', 'stroke-dasharray': '5 5' }));
    if (links) buur(huisX - links * s, (links - 0.2) * s);
    if (rechts) buur(huisX + hb + 0.2 * s, (rechts - 0.2) * s);

    // Bij een appartement de verdiepingen eronder en erboven, gestippeld.
    for (let i = 0; i < eronder; i++) d.push(el('rect', { x: huisX, y: grond - (i + 1) * eh, width: hb, height: eh, fill: 'rgb(255 255 255 / 0.04)', stroke: 'rgb(255 255 255 / 0.25)', 'stroke-dasharray': '5 5' }));
    const basis = grond - eronder * eh;
    const romptop = basis - romp.length * eh;
    for (let i = 0; i < erboven; i++) d.push(el('rect', { x: huisX, y: romptop - (i + 1) * eh, width: hb, height: eh, fill: 'rgb(255 255 255 / 0.04)', stroke: 'rgb(255 255 255 / 0.25)', 'stroke-dasharray': '5 5' }));

    /** De kamers van een etage als vakken naast elkaar, binnen x..x+w op hoogte y..y+h. */
    /** `ruimte(y)` geeft onder het dak de breedte op hoogte y: daar blijven de namen binnen de schuine kanten. */
    const vakken = (etage, x, y, w, h, clip = '', ruimte = null) => {
      const max = tel ? 4 : 5;
      const namen = etage.kamers.length > max ? [...etage.kamers.slice(0, max - 1), T('jehuis.voor.meer', { n: etage.kamers.length - max + 1 })] : etage.kamers;
      const g = [];
      if (!namen.length) {
        g.push(el('rect', { x: x + 3, y: y + 3, width: w - 6, height: h - 6, rx: 10, fill: 'rgb(255 255 255 / 0.03)', stroke: 'rgb(255 255 255 / 0.18)', 'stroke-dasharray': '4 4' }));
        g.push(tekst(x + w / 2, y + h / 2 + fs * 0.35, T('jehuis.voor.leeg', { naam: etage.naam }), { fs: fs - 1, w: 600, kleur: '#7f8e9c' }));
      }
      const bw = w / Math.max(1, namen.length);
      namen.forEach((naam, k) => {
        const bx = x + k * bw;
        g.push(el('rect', { x: bx + 3, y: y + 3, width: bw - 6, height: h - 6, rx: 10, fill: BLAUW, stroke: BLAUWRAND }));
        let lo = bx + 6;
        let hi = bx + bw - 6;
        if (ruimte) {
          const [a, b] = ruimte(y + h - fs * 3.4);
          lo = Math.max(lo, a + 4);
          hi = Math.min(hi, b - 4);
        }
        if (hi - lo < fs * 1.6) return;
        const kort = regels(naam, hi - lo, fs);
        const ty = clip ? y + h - fs * 1.2 - (kort.length - 1) * (fs + 2) : y + h / 2 + fs * 0.35 - ((kort.length - 1) * (fs + 2)) / 2;
        kort.forEach((r, j) => g.push(tekst((lo + hi) / 2, ty + j * (fs + 2), r, { fs })));
      });
      // De naam noemt wat er staat (WCAG 2.5.3): de etage en de kamers erin.
      const naamEtage = namen.length ? `${etage.naam}: ${namen.join(', ')}` : T('jehuis.voor.leeg', { naam: etage.naam });
      return `<g class="hv-etage" data-voor-etage="${esc(etage.id)}" role="button" tabindex="0" aria-label="${esc(naamEtage)}"${clip ? ` clip-path="url(#${clip})"` : ''}>${el('rect', { x, y, width: w, height: h, fill: 'transparent' })}${g.join(' ')}</g>`;
    };
    romp.forEach((etage, i) => d.push(vakken(etage, huisX, basis - (i + 1) * eh, hb, eh)));
    d.push(el('rect', { x: huisX, y: romptop, width: hb, height: romp.length * eh, fill: 'none', stroke: LIJN, 'stroke-width': 3 }));

    // Het dak: een zadeldak met de zolder erin, of plat met een randje.
    if (zadel) {
      const nok = romptop - DAK * s;
      const punten = `${huisX - 6},${romptop} ${huisX + hb / 2},${nok} ${huisX + hb + 6},${romptop}`;
      d.push(el('defs', {}, el('clipPath', { id: 'hv-zolder' }, el('polygon', { points: `${huisX},${romptop} ${huisX + hb / 2},${nok + 4} ${huisX + hb},${romptop}` }))));
      d.push(el('polygon', { points: punten, fill: 'rgb(255 255 255 / 0.1)', stroke: LIJN, 'stroke-width': 3, 'stroke-linejoin': 'round' }));
      // De breedte onder het dak op hoogte y: van de nok recht naar beneden naar de muren.
      const ruimte = (y) => {
        const half = (hb / 2) * Math.max(0, Math.min(1, (y - nok) / (romptop - nok)));
        return [huisX + hb / 2 - half, huisX + hb / 2 + half];
      };
      if (onderDak) d.push(vakken(onderDak, huisX, romptop - DAK * s * 0.72, hb, DAK * s * 0.72, 'hv-zolder', ruimte));
    } else if (!erboven) {
      d.push(el('rect', { x: huisX - 5, y: romptop - DAK * s, width: hb + 10, height: DAK * s, rx: 2, fill: 'rgb(255 255 255 / 0.14)', stroke: LIJN, 'stroke-width': 2.5 }));
    }

    // Wat naast het huis staat.
    const naast = (kant, binnen) => (kant === 'links' ? huisX - links * s - binnen * s : huisX + hb + rechts * s + binnen * s);
    if (garageKant) {
      const gw = 4.2 * k * s;
      const gx = garageKant === 'links' ? naast('links', 4.4 * k) : naast('rechts', 0.2);
      d.push(el('rect', { x: gx, y: grond - 2.6 * s, width: gw, height: 2.6 * s, fill: 'rgb(52 84 120 / 0.5)', stroke: LIJN, 'stroke-width': 2.5 }));
      d.push(tekst(gx + gw / 2, grond - 1.3 * s + fs * 0.35, groot(T('ht.bron.blok.garage')), { fs }));
    }
    if (carportKant) {
      const cw = 3.3 * k * s;
      const voorbij = carportKant === garageKant ? 4.4 * k : 0;
      const cx = carportKant === 'links' ? naast('links', voorbij + 3.6 * k) : naast('rechts', voorbij + 0.3);
      d.push(el('rect', { x: cx - 3, y: grond - 2.5 * s, width: cw + 6, height: 5, rx: 2, fill: LIJN }));
      d.push(el('line', { x1: cx + 4, x2: cx + 4, y1: grond - 2.5 * s, y2: grond, stroke: LIJN, 'stroke-width': 2.5 }));
      d.push(el('line', { x1: cx + cw - 4, x2: cx + cw - 4, y1: grond - 2.5 * s, y2: grond, stroke: LIJN, 'stroke-width': 2.5 }));
      d.push(tekst(cx + cw / 2, grond - 1.1 * s, T('soort.buiten.carport'), { fs: fs - 1, w: 600, kleur: '#b8c4cf' }));
    }
    if (huisje) {
      const tx = huisX + hb + (rechts + bij('rechts') + 0.7 * k) * s;
      d.push(el('path', { d: `M${r1(tx)} ${r1(grond)}V${r1(grond - 1.7 * s)}L${r1(tx + 1.1 * k * s)} ${r1(grond - 2.4 * s)}L${r1(tx + 2.2 * k * s)} ${r1(grond - 1.7 * s)}V${r1(grond)}Z`, fill: 'rgb(160 128 90 / 0.3)', stroke: 'rgb(255 255 255 / 0.55)', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
    }
    // De tuin: een paar struiken op de grond.
    if (rond.tuin || rond.voortuin) {
      const plekken = [huisX - (links + bij('links')) * s - 0.75 * s, huisX + hb + (rechts + bij('rechts') + huisje + 0.2) * s];
      for (const px of plekken) d.push(el('circle', { cx: px, cy: grond - 0.45 * s, r: 0.45 * s, fill: 'rgb(110 231 183 / 0.28)', stroke: 'rgb(110 231 183 / 0.6)' }));
    }
    d.push(el('line', { x1: x0 - 0.6 * s - 6, x2: x0 + (breed - 0.6) * s + 6, y1: grond, y2: grond, stroke: '#3f7d55', 'stroke-width': 5, 'stroke-linecap': 'round' }));
    d.push(tekst(W / 2, grond + (tel ? 22 : 30), T('jehuis.voor.zin'), { fs: tel ? 10.5 : 12.5, w: 500, kleur: '#7f8e9c' }));
    return `<svg class="hv-svg" viewBox="0 0 ${r1(W)} ${r1(H)}" width="${r1(W)}" height="${r1(H)}" font-family="Figtree, sans-serif" role="group" aria-label="${esc(T('jehuis.voor.zin'))}">${d.join('')}</svg>`;
  }

  global.huisVooraanzicht = { svg };
})(window);
