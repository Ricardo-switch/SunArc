/*
 * SunArc: je huis tekenen, het tekenen (opgesplitst uit kit/huistekenen.js).
 *
 * De tekening zelf, laag voor laag: de vloer en de ruimtes, de muren, deuren en ramen met hun draairichting,
 * de trap, de apparaten als bolletjes, de namen, en de knop Hele huis. Alleen lezen: wat er verandert, doet de
 * tekenaar of het gebaar.
 *
 * global.htTeken(kern) maakt dit deel voor één tekenaar; `kern` geeft wat de tekenaar deelt (zie maak() in huistekenen.js).
 */
(function (global) {
  'use strict';
  const { CEL, BUITEN, MARGE, FONT, esc, T, nl, meter, klem, ik, TINT, SOORT_TINT, APP_KLEUR, APP_ICOON, randen, isMuur, muurOfOpen, lijnPad, MET_SCHARNIER, openingMuur, openingBinnen, TRAP_RICHTING, vlakPaden, maten, kapKant, kapPalen, kapDozen } = global.htVloer;
  /**
   * Het grootste stuk van gebouw `b` (u, v, b, d in meters) dat niet onder een kleiner gebouw uit `alle` ligt: daar
   * staat zijn naam. Null als het hele gebouw eronder ligt.
   */
  function vrijDeel(b, alle) {
    return global.htVloer.vrijeStukken(b, alle)[0] ?? null;
  }
  /**
   * De grenzen binnen een etage tussen de delen van het gebouw (hoofdhuis, uitbouw, garage), als pad in cellen.
   * Alleen waar aan beide kanten gebouw is; ligt een deel onder een kleiner deel, dan telt het kleine (zoals bij Vorm).
   * Tussen twee stukken van een laag deel van de kaart geen lijn: dat is één deel (besluit 374). Met `hoog` alleen
   * waar het hoofdhuis tegen een lager deel staat: daar wordt het dak lager (niet bij een vleugel, die is even hoog).
   */
  function delenGrens(etage, hoog = false) {
    if (!etage || etage.buiten) return '';
    const delen = (etage.blokken ?? []).filter((b) => b.soort !== 'erf' && b.b > 0 && b.d > 0);
    if (delen.length < 2) return '';
    const in_ = (b, u, v) => u > b.u && u < b.u + b.b && v > b.v && v < b.v + b.d;
    const STAP = 0.1;
    const stukken = new Set();
    for (const a of delen) {
      const kleiner = delen.filter((o) => o !== a && o.b * o.d < a.b * a.d);
      const anderen = delen.filter((o) => o !== a);
      // De vier randen: [as, op, van, tot, naar buiten].
      const randen4 = [['v', a.v, a.u, a.u + a.b, -1], ['v', a.v + a.d, a.u, a.u + a.b, 1], ['u', a.u, a.v, a.v + a.d, -1], ['u', a.u + a.b, a.v, a.v + a.d, 1]];
      for (const [as, op, van, tot, uit] of randen4) {
        for (let i = Math.round(van / STAP); i < Math.round(tot / STAP); i++) {
          const t = (i + 0.5) * STAP;
          const [pu, pv] = as === 'v' ? [t, op] : [op, t];
          const [bu, bv] = as === 'v' ? [t, op + uit * 0.15] : [op + uit * 0.15, t];
          if (kleiner.some((o) => in_(o, pu, pv))) continue;
          const buur = anderen.filter((o) => in_(o, bu, bv)).sort((p, q) => p.b * p.d - q.b * q.d)[0];
          if (!buur) continue;
          if (hoog ? a.soort !== 'hoofdhuis' || buur.vleugel : a.laag && buur.laag) continue;
          stukken.add(`${as}|${Math.round(op / STAP)}|${i}`);
        }
      }
    }
    // Aaneengesloten stukjes worden één lijn.
    let d = '';
    const lijnen = new Map();
    for (const k of stukken) {
      const [as, op, i] = k.split('|');
      const sleutel = `${as}|${op}`;
      if (!lijnen.has(sleutel)) lijnen.set(sleutel, []);
      lijnen.get(sleutel).push(Number(i));
    }
    const cel = (m) => (MARGE + m / CEL).toFixed(2);
    for (const [sleutel, rij] of lijnen) {
      const [as, op] = sleutel.split('|');
      rij.sort((p, q) => p - q);
      let begin = rij[0];
      for (let j = 1; j <= rij.length; j++) {
        if (j < rij.length && rij[j] === rij[j - 1] + 1) continue;
        const [a, b, c] = [Number(op) * STAP, begin * STAP, (rij[j - 1] + 1) * STAP];
        d += as === 'v' ? `M${cel(b)} ${cel(a)}H${cel(c)}` : `M${cel(a)} ${cel(b)}V${cel(c)}`;
        if (j < rij.length) begin = rij[j];
      }
    }
    return d;
  }
  global.htTeken = function (kern) {
      /* ---------- tekenen */
      kern.svg.classList.add('ht');
      kern.svg.style.touchAction = 'none';
      kern.svg.innerHTML = `<defs><pattern id="ht-leeg" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V3.2" stroke="rgb(247 181 72 / 0.13)" stroke-width="0.7"/></pattern><pattern id="ht-kap-overkapping" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 1.5H3" stroke="rgb(111 211 255 / 0.5)" stroke-width="0.9"/></pattern><pattern id="ht-kap-veranda" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M0 5H10M5 0V10" stroke="rgb(169 230 255 / 0.45)" stroke-width="0.5"/></pattern><pattern id="ht-kap-pergola" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 3H6" stroke="rgb(247 201 140 / 0.6)" stroke-width="1.4"/></pattern></defs><g data-l="onder"></g><g data-l="vlak"></g><g data-l="namen"></g><g data-l="app"></g><g data-l="over"></g><g data-l="knop"></g>`;
      const laag = (n) => kern.svg.querySelector(`[data-l="${n}"]`);
      const pil = (x, y, tekst, kleur = '#a9e6ff', draai = false) => {
        const bw = tekst.length * 6.9 + 16;
        return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})${draai ? ' rotate(-90)' : ''}" pointer-events="none"><rect x="${-bw / 2}" y="-12" width="${bw}" height="24" rx="8" fill="#0d1a30" stroke="${kleur}" stroke-opacity="0.55"/><text y="4.5" text-anchor="middle" ${FONT} font-size="12.5" font-weight="700" fill="${kleur}">${esc(tekst)}</text></g>`;
      };

      function teken() {
        if (!kern.kijk) return;
        // Het huis zoals getekend: de pagina tekent het met kit/huis-maat.js, net als op Thuis.
        if (kern.st.stand === 'huis') {
          for (const n of ['onder', 'namen', 'app', 'over', 'knop']) laag(n).innerHTML = '';
          // Zonder tekening van de pagina (de schetsen): het huis zelf, zonder erf, de gekozen etage open of dicht.
          const zelf = (t, B, H) => global.huisMaat?.teken(t, B, H, { hoek: kern.st.hoek, rand: 16, stil: B < 600, ...(kern.st.dicht ? {} : { etage: kern.st.etage, meubels: true, geenEiland: true }) }).svg ?? '';
          laag('vlak').innerHTML = (kern.huisTekening ?? zelf)(kern.t, kern.B, kern.Hpx);
          return;
        }
        // Bij Dak met een vliering of niets eronder: het huis van opzij (besluit 362).
        if (global.htBlad.metDoorsnede(kern.t)) {
          for (const n of ['onder', 'vlak', 'app', 'over', 'knop']) laag(n).innerHTML = '';
          laag('namen').innerHTML = global.htBlad.dakDoorsnede(kern.t, kern.B, kern.Hpx);
          return;
        }
        const v = kern.actie?.voorbeeld ?? kern.vloer();
        const m = maten(v);
        const tf = `translate(${kern.ox.toFixed(2)} ${kern.oy.toFixed(2)}) scale(${kern.k.toFixed(4)} ${(-kern.k).toFixed(4)})`;
        const app = kern.st.stand === 'apparaten';
        const vorm = kern.st.stand === 'vorm';

        // De etage eronder, als stippellijn om muren boven elkaar te zetten.
        const eronder = kern.onder();
        let s = '';
        if (eronder && kern.st.stand === 'kamers') {
          const d = randen(kern.st.vloeren[eronder.id], isMuur).filter((r) => r.soort === 1).map(lijnPad).join('');
          s = `<g transform="${tf}"><path d="${d}" fill="none" stroke="rgb(255 255 255 / 0.2)" stroke-width="1.5" stroke-dasharray="5 6" vector-effect="non-scaling-stroke"/></g>`;
        }
        // Waar het huis overgaat in een uitbouw of garage (de vakken van Vorm), als stippellijn om langs te tekenen.
        const deel = kern.st.stand === 'kamers' ? delenGrens(kern.etageVan(kern.st.etage)) : '';
        if (deel) s += `<g transform="${tf}"><path class="ht-deelgrens" d="${deel}" fill="none" stroke="rgb(255 255 255 / 0.4)" stroke-width="1.5" stroke-dasharray="6 5" vector-effect="non-scaling-stroke"/></g>`;
        // Het trapgat: waar de trap van de etage eronder hier uitkomt.
        if (kern.metOpeningen && eronder && kern.st.stand !== 'vorm') {
          const vo = kern.st.vloeren[eronder.id];
          const mo = maten(vo);
          for (const [id, r] of Object.entries(vo.ruimtes)) {
            if (kern.soortVan(r) !== 'trap' || !mo[id]) continue;
            const b = mo[id];
            s += `<g transform="${tf}"><rect x="${b.x0}" y="${b.y0}" width="${b.x1 - b.x0}" height="${b.y1 - b.y0}" fill="rgb(255 255 255 / 0.05)" stroke="#a9e6ff" stroke-opacity="0.6" stroke-width="1.5" stroke-dasharray="6 5" vector-effect="non-scaling-stroke"/></g>`;
            s += `<text x="${kern.X((b.x0 + b.x1) / 2).toFixed(1)}" y="${(kern.Y((b.y0 + b.y1) / 2) + 4).toFixed(1)}" text-anchor="middle" ${FONT} font-size="12" font-weight="700" fill="#a9e6ff" pointer-events="none">${esc(T('ht.trap.gat'))}</text>`;
          }
        }
        laag('onder').innerHTML = s;

        // De ruimtes in hun kleur, en de muren.
        const paden = vlakPaden(v);
        s = `<g transform="${tf}">`;
        // Bij Vorm: de gebouwen van de kaart eromheen, grijs, om aan te wijzen.
        if (vorm) {
          for (const q of kern.omgeving()) {
            const aan = kern.st.kies?.soort === 'omgeving' && kern.st.kies.i === q.i;
            s += `<polygon class="ht-omgeving" points="${q.punten.map(([x, y]) => `${(MARGE + x / CEL).toFixed(1)},${(MARGE + y / CEL).toFixed(1)}`).join(' ')}" fill="${aan ? 'rgb(111 211 255 / 0.22)' : 'rgb(255 255 255 / 0.07)'}" stroke="${aan ? '#6fd3ff' : 'rgb(255 255 255 / 0.35)'}" stroke-width="${aan ? 3 : 1.5}" stroke-dasharray="${aan ? '' : '6 5'}" vector-effect="non-scaling-stroke"/>`;
          }
          // Wat bij je huis hoort maar op het erf staat: een lichte, doorgetrokken rand.
          for (const q of kern.opErfBlokken()) s += `<rect class="ht-op-erf" x="${(MARGE + q.u / CEL).toFixed(1)}" y="${(MARGE + q.v / CEL).toFixed(1)}" width="${(q.b / CEL).toFixed(1)}" height="${(q.d / CEL).toFixed(1)}" fill="rgb(169 230 255 / 0.08)" stroke="#a9e6ff" stroke-opacity="0.7" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;
          // Een schuur die bij Erf getekend is, ook al staat hij niet op de kaart.
          for (const q of kern.erfSchuren()) s += `<rect class="ht-op-erf ht-erf-schuur" x="${q.x0}" y="${q.y0}" width="${q.x1 - q.x0}" height="${q.y1 - q.y0}" fill="rgb(169 230 255 / 0.08)" stroke="#a9e6ff" stroke-opacity="0.7" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;
        }
        /** Een gebouw op het erf dat alleen de kaart noemde: de bewoner zei nog niet wat het is. */
        const naamloos = (r) => !!r?.kamer?.startsWith(global.htVloer.GEBOUW_OP_ERF) && !!kern.bijBlokken().find((q) => global.htVloer.GEBOUW_OP_ERF + q.id === r.kamer)?.kies;
        for (const [id, d] of Object.entries(paden)) {
          const r = v.ruimtes[id];
          const naam = kern.naamVan(r);
          const gekozen = kern.st.kies?.soort === 'ruimte' && kern.st.kies.id === Number(id);
          const doel = kern.actie?.doel === Number(id);
          const dim = app && kern.st.zoom != null && kern.st.zoom !== Number(id);
          const tint = TINT[SOORT_TINT[kern.soortVan(r)] ?? (r?.kamer ? 'woon' : naam ? 'hal' : 'leeg')];
          const sterk = vorm ? 0.1 : doel ? 0.42 : gekozen ? 0.34 : naam ? (dim ? 0.07 : 0.19) : 0.05;
          s += `<path d="${d}" fill="rgb(${tint} / ${sterk})"/>`;
          // Bij Dak geen arcering voor een vak zonder naam: daar zijn de strepen voor wat lager is dan 1,5 m.
          if (!naam && !vorm && kern.st.stand !== 'dak') s += `<path d="${d}" fill="url(#ht-leeg)" opacity="${dim ? 0.3 : 1}"/>`;
        }
        // Een overkapping (besluit 362): het dak als arcering over zijn vak, met de palen.
        const buitenEtage = kern.t.huis.etages.find((e) => e.id === kern.st.etage && e.buiten);
        if (buitenEtage && !vorm) {
          const naarM = (c) => (c - MARGE) * CEL;
          for (const [id, d] of Object.entries(paden)) {
            const kap = kern.t.kamers[v.ruimtes[id]?.kamer]?.kap;
            const g = m[id]?.r;
            if (!kap || !g) continue;
            const r = { x0: naarM(g.x0), x1: naarM(g.x1), y0: naarM(g.y0), y1: naarM(g.y1) };
            s += `<path d="${d}" fill="url(#ht-kap-${kap.vorm})" class="ht-kap" data-kap="${esc(kap.vorm)}"/>`;
            for (const [x, y] of kapPalen(r, kapKant(r, kapDozen(buitenEtage.blokken), kap))) s += `<rect class="ht-paal" x="${(MARGE + x / CEL - 0.9).toFixed(1)}" y="${(MARGE + y / CEL - 0.9).toFixed(1)}" width="1.8" height="1.8" rx="0.3" fill="#eef3f7"/>`;
          }
        }
        const muren = randen(v, muurOfOpen(v));
        const binnen = muren.filter((r) => r.soort === 1).map(lijnPad).join('');
        const buiten = muren.filter((r) => r.soort === 2).map(lijnPad).join('');
        if (!vorm) s += `<path d="${binnen}" fill="none" stroke="#c9d3dc" stroke-width="3" stroke-linecap="square" vector-effect="non-scaling-stroke"/>`;
        // Een open grens (besluit 372): geen muur, een stippellijn.
        const open = muren.filter((r) => r.soort === 3).map(lijnPad).join('');
        if (!vorm && open) s += `<path class="ht-open" d="${open}" fill="none" stroke="#6ee7b7" stroke-width="3" stroke-dasharray="9 7" vector-effect="non-scaling-stroke"/>`;
        s += `<path d="${buiten}" fill="none" stroke="#eef3f7" stroke-width="${vorm ? 6 : 5}" stroke-linecap="square" vector-effect="non-scaling-stroke"/>`;
        if (vorm || kern.st.stand === 'kamers') {
          const lijst = kern.buurMuren();
          // Gedeeld en warm oranje, gedeeld en koud (een garage of berging van de buren) blauwgrijs (besluit 371).
          const koud = new Set(kern.t.huis.woning?.koud ?? []);
          for (const [kleur, ml] of [['#ffb07a', lijst.filter((b) => !koud.has(b.kant))], ['#8fb3cc', lijst.filter((b) => koud.has(b.kant))]]) {
            const bm = ml.map(lijnPad).join('');
            if (bm) s += `<path d="${bm}" fill="none" stroke="${kleur}" stroke-width="${vorm ? 7 : 6}" vector-effect="non-scaling-stroke"/><path d="${bm}" fill="none" stroke="#0b1424" stroke-width="${vorm ? 7 : 6}" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/>`;
          }
          // Stap 2: van een gekozen muur met een deel tegen de buren de twee stippen om te slepen.
          const gekozen = vorm && kern.st.kies?.soort === 'muur' ? kern.buurKantVan(kern.st.kies.run) : null;
          const deel = gekozen ? lijst.find((b) => b.kant === gekozen.kant && b.deel) : null;
          if (deel) {
            const rr = (10 / (kern.k || 1)).toFixed(2);
            for (const w of [deel.van, deel.tot]) {
              const [cx, cy] = deel.as === 'x' ? [deel.op, w] : [w, deel.op];
              s += `<circle class="ht-buurgreep" cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${rr}" fill="#0b1424" stroke="#6fd3ff" stroke-width="3" vector-effect="non-scaling-stroke"/>`;
            }
          }
        }
        if (kern.metOpeningen && !vorm) s += openingenPad(v);
        if (kern.metOpeningen && !vorm) s += trapPad(v, m);
        // Wat gekozen is: de rand van de ruimte, of de muur zelf.
        if (kern.st.kies?.soort === 'ruimte' && m[kern.st.kies.id]) {
          const id = kern.st.kies.id;
          s += `<path d="${randen(v, (a, b) => ((a === id) !== (b === id) ? 1 : 0)).map(lijnPad).join('')}" fill="none" stroke="#6fd3ff" stroke-width="4" stroke-linecap="square" vector-effect="non-scaling-stroke"/>`;
        }
        if (kern.actie?.doel != null && m[kern.actie.doel]) {
          const id = kern.actie.doel;
          s += `<path d="${randen(v, (a, b) => ((a === id) !== (b === id) ? 1 : 0)).map(lijnPad).join('')}" fill="none" stroke="#6ee7b7" stroke-width="4" stroke-linecap="square" vector-effect="non-scaling-stroke"/>`;
        }
        // Zones: een groene stippellijn in de kamer, geen muur.
        const zones = vorm ? [] : kern.zonesOp(v);
        for (const zz of zones) s += `<path d="${zz.stukken.map(lijnPad).join('')}" fill="none" stroke="#6ee7b7" stroke-width="${kern.actie?.type === 'zone' && kern.actie.kamer === zz.kamer ? 5 : 3}" stroke-dasharray="9 7" vector-effect="non-scaling-stroke"/>`;
        const muur = kern.actie?.type === 'muur' ? kern.actie.nu : kern.st.kies?.soort === 'muur' ? kern.st.kies.run : kern.actie?.kandidaat?.soort === 'muur' && !kern.actie.type ? kern.actie.kandidaat.m : null;
        if (muur) s += `<path d="${lijnPad(muur)}" fill="none" stroke="#6fd3ff" stroke-width="7" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
        s += '</g>';
        // De greep op een gekozen muur: laat zien dat hij te pakken is. Stap voor stap vraagt de lengte van die muur, dan niet.
        if (muur && !(vorm && kern.st.stap && !kern.actie)) {
          const mid = (muur.van + muur.tot) / 2;
          const gx = muur.as === 'x' ? kern.X(muur.op) : kern.X(mid);
          const gy = muur.as === 'x' ? kern.Y(mid) : kern.Y(muur.op);
          const pijl = muur.as === 'x' ? 'M-5 0h10M-5 0l3-3M-5 0l3 3M5 0l-3-3M5 0l-3 3' : 'M0-5v10M0-5l-3 3M0-5l3 3M0 5l-3-3M0 5l3-3';
          s += `<g transform="translate(${gx.toFixed(1)} ${gy.toFixed(1)})" pointer-events="none"><circle r="15" fill="#6fd3ff"/><path d="${pijl}" stroke="#0b1424" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></g>`;
        }
        // Het scharnier van de gekozen deur: een stip om te tikken.
        const sp = kern.metOpeningen ? scharnierStip(v) : null;
        if (sp) s += `<g transform="translate(${kern.X(sp.x).toFixed(1)} ${kern.Y(sp.y).toFixed(1)})" pointer-events="none"><circle r="10" fill="#6fd3ff" stroke="#0b1424" stroke-width="2.5"/><path d="M-3.5 -1.5a3.6 3.6 0 1 1 0 3" stroke="#0b1424" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>`;
        // De greep om een gekozen ruimte in zijn geheel te verplaatsen.
        const greep = !kern.actie || kern.actie.type === 'verplaats' ? kern.greepPlek(v) : null;
        if (greep) s += `<g transform="translate(${greep.px.toFixed(1)} ${greep.py.toFixed(1)})" pointer-events="none"><circle r="17" fill="#6fd3ff" stroke="#0b1424" stroke-width="2"/><path d="M-9 0h18M0-9v18M-9 0l3-3M-9 0l3 3M9 0l-3-3M9 0l-3 3M0-9l-3 3M0-9l3 3M0 9l-3-3M0 9l3-3" stroke="#0b1424" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/></g>`;
        laag('vlak').innerHTML = s;

        // De namen: in het grootste rechte stuk van de ruimte.
        s = '';
        for (const [id, mm] of Object.entries(m)) {
          const r = v.ruimtes[id];
          if (!mm.r) continue;
          const naam = kern.naamVan(r);
          const pb = (mm.r.x1 - mm.r.x0) * kern.k;
          const pd = (mm.r.y1 - mm.r.y0) * kern.k;
          const m2 = `${nl(mm.n * CEL * CEL, 0)} m²`;
          const dim = app && kern.st.zoom != null && kern.st.zoom !== Number(id);
          if (vorm) continue;
          if (app) {
            // Bij apparaten staat de naam klein in de hoek: het midden is voor de apparaten.
            // Een kamer met zones heet ook hier naar zijn zones: elke kant van de stippellijn zijn eigen naam.
            const zz = zones.find((x) => x.id === Number(id));
            if (zz) {
              const label = (x, y, tekst) => `<text x="${(kern.X(x) + 9).toFixed(1)}" y="${(kern.Y(y) + 19).toFixed(1)}" ${FONT} font-size="12.5" font-weight="700" fill="rgb(110 231 183 / ${dim ? 0.3 : 0.85})" pointer-events="none">${esc(tekst)}</text>`;
              s += zz.z.as === 'x' ? label(mm.x0, mm.y1, zz.namen[0] ?? '') + label(zz.z.op, mm.y1, zz.namen[1] ?? '') : label(mm.x0, zz.z.op, zz.namen[0] ?? '') + label(mm.x0, mm.y1, zz.namen[1] ?? '');
              continue;
            }
            if (pb > 50 && pd > 26) s += `<text x="${(kern.X(mm.r.x0) + 9).toFixed(1)}" y="${(kern.Y(mm.r.y1) + 19).toFixed(1)}" ${FONT} font-size="12.5" font-weight="700" fill="rgb(255 255 255 / ${dim ? 0.25 : 0.62})" pointer-events="none">${esc(naam ?? '')}</text>`;
            continue;
          }
          // Een kamer met zones heet naar zijn zones, bij de lijn.
          if (zones.some((zz) => zz.id === Number(id)) && !kern.actie?.type) continue;
          const cx = kern.X((mm.r.x0 + mm.r.x1) / 2);
          const cy = kern.Y((mm.r.y0 + mm.r.y1) / 2);
          // Bij Dak alleen de namen, klein en bescheiden: het dak en de dakkapel staan voorop.
          if (kern.st.stand === 'dak') {
            if (naam && pb > naam.length * 7 && pd > 18) s += `<text x="${cx.toFixed(1)}" y="${(cy + 4).toFixed(1)}" text-anchor="middle" ${FONT} font-size="12" font-weight="700" fill="rgb(255 255 255 / 0.4)" pointer-events="none">${esc(naam)}</text>`;
            continue;
          }
          // Een gebouw van de kaart waar de bewoner nog niets van zei: oranje, en in een klein vak een vraagteken.
          const vraagt = naamloos(r);
          let tekst = naam ?? T('ht.watIsDit');
          let fs = pb < 74 || pd < 44 ? 11.5 : pb > 200 && pd > 120 ? 17 : 14.5;
          if (vraagt && pb < tekst.length * fs * 0.5) {
            if (pb < tekst.length * 5.75) tekst = '?';
            else fs = 11.5;
          }
          // Een klein gebouw op het erf (het tuinhuis, op de telefoon): de naam kleiner, hij mag een paar pixels over de rand.
          const klein = !vraagt && fs === 11.5 && pb < tekst.length * 5.75 && pb + 10 >= tekst.length * 5.3 && pd >= 18 && /tuinhuis|schuur|garage|carport/.test((r.kamer ? kern.t.kamers[r.kamer]?.soort : r.soort) ?? '');
          if (klein) fs = 10;
          const nodig = klein ? pb : tekst.length * fs * 0.5;
          // Een donkere rand om de naam: de boog van een deur of een stippellijn loopt er dan niet doorheen.
          const rand = 'paint-order="stroke" stroke="#16263f" stroke-opacity="0.9" stroke-width="4" stroke-linejoin="round"';
          const kleur = naam && !vraagt ? (r.kamer ? '#eef3f7' : 'rgb(255 255 255 / 0.72)') : '#ffd38a';
          if (vraagt && kern.st.kies?.id !== Number(id)) s += `<rect class="ht-naamloos" x="${kern.X(mm.r.x0).toFixed(1)}" y="${kern.Y(mm.r.y1).toFixed(1)}" width="${pb.toFixed(1)}" height="${pd.toFixed(1)}" fill="rgb(247 181 72 / 0.12)" stroke="#f7b548" stroke-width="2" stroke-dasharray="6 4" pointer-events="none"/>`;
          // Een smal, hoog vak (een meterkast, een kast): de naam rechtop, als hij er zo wel in past.
          if ((pb < nodig || pd < 18) && pb >= 15 && pd >= nodig + 8 && !(greep && kern.st.kies.id === Number(id))) {
            s += `<text class="ht-rechtop" transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(-90)" y="4" text-anchor="middle" ${FONT} font-size="${fs}" font-weight="700" fill="${kleur}" pointer-events="none">${esc(tekst)}</text>`;
            continue;
          }
          if (pb < nodig || pd < 18) continue;
          // Met de greep in het midden staat de naam erboven, als daar plek is.
          if (greep && kern.st.kies.id === Number(id)) {
            if (pd > 78) s += `<text x="${cx.toFixed(1)}" y="${(cy - 26).toFixed(1)}" text-anchor="middle" ${FONT} font-size="${fs}" font-weight="700" fill="${kleur}" pointer-events="none">${esc(tekst)}</text>`;
            continue;
          }
          const metMaat = pd > 46 && pb > 60;
          s += `<text x="${cx.toFixed(1)}" y="${(cy + (metMaat ? -2 : 4)).toFixed(1)}" text-anchor="middle" ${rand} ${FONT} font-size="${fs}" font-weight="700" fill="${kleur}" pointer-events="none">${esc(tekst)}</text>`;
          if (metMaat) s += `<text x="${cx.toFixed(1)}" y="${(cy + 15).toFixed(1)}" text-anchor="middle" ${rand} ${FONT} font-size="11.5" fill="#94a3b5" pointer-events="none">${m2}${naam && !r.kamer && pb > 150 ? ` · ${esc(T('ht.nietInHA'))}` : ''}</text>`;
        }
        // De namen van de zones aan weerszijden van hun lijn, bij het langste stuk.
        if (!app && !kern.actie?.type) {
          for (const zz of zones) {
            const st2 = zz.stukken.reduce((a, b) => (b.tot - b.van > a.tot - a.van ? b : a));
            if ((st2.tot - st2.van) * kern.k < 60) continue;
            const mid = (st2.van + st2.tot) / 2;
            const [een, twee] = [zz.namen[0] ?? '', zz.namen[1] ?? ''];
            const half = (tekst) => (tekst.length * 6.9 + 16) / 2 + 9;
            if (zz.z.as === 'x') s += pil(kern.X(zz.z.op) - half(een), kern.Y(mid), een, '#6ee7b7') + pil(kern.X(zz.z.op) + half(twee), kern.Y(mid), twee, '#6ee7b7');
            else s += pil(kern.X(mid), kern.Y(zz.z.op) + 19, een, '#6ee7b7') + pil(kern.X(mid), kern.Y(zz.z.op) - 19, twee, '#6ee7b7');
          }
        }
        // De maten van wat gekozen is, of van het hele huis bij Vorm.
        // Stap voor stap gaat de eerste vraag alleen over de straat: dan geen maten en namen.
        if (!kern.actie?.type && kern.st.stap !== 'straat') {
          if (vorm) {
            // Korte muren eerst: die hebben geen ruimte om te schuiven. Komt een maat over een andere, dan schuift hij langs
            // zijn muur; past het nergens, dan staat hij er niet (hij komt terug als je inzoomt of de muur pakt).
            const gezet = [];
            const maatPil = (x, y, tekst, draai, lengte) => {
              const bw = tekst.length * 6.9 + 16;
              const speling = Math.max(0, (Math.abs(lengte) - bw) / 2) + 12;
              for (let d = 0; d <= speling; d += 6) {
                for (const kant of d ? [1, -1] : [0]) {
                  const [px, py] = draai ? [x, y + kant * d] : [x + kant * d, y];
                  const [hb, hh] = draai ? [12, bw / 2] : [bw / 2, 12];
                  if (gezet.some((g) => Math.abs(g.x - px) < g.hb + hb + 2 && Math.abs(g.y - py) < g.hh + hh + 2)) continue;
                  gezet.push({ x: px, y: py, hb, hh });
                  return pil(px, py, tekst, '#6ee7b7', draai);
                }
              }
              return '';
            };
            for (const r of muren.filter((x) => x.soort === 2 && x.tot - x.van >= 20).sort((a, b) => a.tot - a.van - (b.tot - b.van))) {
              const mid = (r.van + r.tot) / 2;
              const buitenkant = (r.as === 'x' ? v.cel[Math.floor(mid) * v.W + r.op] : v.cel[r.op * v.W + Math.floor(mid)]) === BUITEN ? 1 : -1;
              // Staat er een garage tegen die muur, dan staat de maat binnen: buiten staat de naam van de garage (besluit 362).
              const [c, q] = [(r.op - MARGE) * CEL + buitenkant * 0.4, (mid - MARGE) * CEL];
              // Ook voor en achter: een uitbouw achter het huis kreeg anders de maat over zijn naam.
              const [bu, bv] = r.as === 'x' ? [c, q] : [q, c];
              const erNaast = kern.bijBlokken().some((b) => bu > b.u && bu < b.u + b.b && bv > b.v && bv < b.v + b.d);
              const lang = (r.tot - r.van) * kern.k;
              s += r.as === 'x' ? maatPil(kern.X(r.op) + (erNaast ? -buitenkant : buitenkant) * 22, kern.Y(mid), meter(r.tot - r.van), true, lang) : maatPil(kern.X(mid), kern.Y(r.op) + (erNaast ? buitenkant : -buitenkant) * 20, meter(r.tot - r.van), false, lang);
            }
          } else if (kern.st.kies?.soort === 'ruimte' && m[kern.st.kies.id]?.r && !app) {
            const r = m[kern.st.kies.id].r;
            // Alleen waar ze de naam niet in de weg zitten; de maat staat ook in het blad.
            if ((r.x1 - r.x0) * kern.k > 150 && (r.y1 - r.y0) * kern.k > 110) {
              s += pil(kern.X((r.x0 + r.x1) / 2), kern.Y(r.y1) + 20, meter(r.x1 - r.x0));
              s += pil(kern.X(r.x0) + 20, kern.Y((r.y0 + r.y1) / 2), meter(r.y1 - r.y0), '#a9e6ff', true);
            }
          }
        }
        // Bij Vorm (besluit 374): een stippellijn alleen waar het dak lager wordt, tussen het huis en een lager deel.
        if (vorm && kern.st.etage === kern.benedenId()) {
          const h = kern.hoofdBlok();
          const erop = kern.bijBlokken().filter((q) => !kern.opErfBlokken().some((x) => x.id === q.id)).map((q) => kern.maatVan(q));
          const lijn = h && erop.length ? delenGrens({ blokken: [h, ...erop] }, true) : '';
          if (lijn) s += `<g transform="${tf}"><path class="ht-hoogtelijn" d="${lijn}" fill="none" stroke="rgb(255 255 255 / 0.6)" stroke-width="2" stroke-dasharray="8 6" vector-effect="non-scaling-stroke" pointer-events="none"/></g>`;
        }
        // Bij Dak (besluit 374): het gekozen deel met een blauwe rand, een laag deel met al zijn stukken.
        if (kern.st.stand === 'dak' && kern.st.kies?.soort === 'blok') {
          const b0 = kern.bijBlokken().find((q) => q.id === kern.st.kies.id);
          const alle = kern.bijBlokken().map((q) => kern.maatVan(q));
          for (const q of b0 ? (b0.laag ? kern.laagGroep(b0.id) : [b0]) : []) {
            const b = kern.maatVan(q);
            for (const p of q.laag ? global.htVloer.vrijeStukken(b, alle) : [b]) {
              const [px0, py0, px1, py1] = [kern.X(MARGE + p.u / CEL), kern.Y(MARGE + p.v / CEL), kern.X(MARGE + (p.u + p.b) / CEL), kern.Y(MARGE + (p.v + p.d) / CEL)];
              s += `<rect class="ht-deel-aan" x="${Math.min(px0, px1).toFixed(1)}" y="${Math.min(py0, py1).toFixed(1)}" width="${Math.abs(px1 - px0).toFixed(1)}" height="${Math.abs(py1 - py0).toFixed(1)}" fill="rgb(111 211 255 / 0.14)" stroke="#6fd3ff" stroke-width="3" pointer-events="none"/>`;
            }
          }
        }
        // Bij Vorm: wat er naast het hoofdhuis staat, met zijn naam; een gekozen gebouw met een blauwe rand.
        if (vorm && kern.st.stap !== 'straat' && (!kern.actie?.type || kern.actie.type === 'blokmaat')) {
          // Een getekende schuur op het erf: zijn naam en bij Buiten, net als een gebouw van de kaart.
          for (const q of kern.st.stap ? [] : kern.erfSchuren()) {
            const [x0, y0, x1, y1] = [kern.X(q.x0), kern.Y(q.y0), kern.X(q.x1), kern.Y(q.y1)];
            const past = Math.abs(x1 - x0) > String(q.naam).length * 6.5 && Math.abs(y1 - y0) > 30;
            const ty = past ? (y0 + y1) / 2 - 2 : Math.min(y0, y1) - 22;
            s += `<text x="${((x0 + x1) / 2).toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" ${FONT} font-size="12.5" font-weight="700" fill="#a9e6ff" pointer-events="none">${esc(q.naam)}</text>`;
            s += `<text x="${((x0 + x1) / 2).toFixed(1)}" y="${(ty + 14).toFixed(1)}" text-anchor="middle" ${FONT} font-size="11" font-weight="600" fill="rgb(169 230 255 / 0.75)" pointer-events="none">${esc(T('ht.gebouw.bijBuiten'))}</text>`;
          }
          // Wat niet op deze etage staat (een uitbouw of garage op de begane grond, gezien vanaf de 1e), krijgt een
          // stippelrand: anders stond alleen zijn naam in het lege vlak (besluit 365).
          const hier = new Set((kern.etageVan(kern.st.etage)?.blokken ?? []).map((x) => x.id));
          const opErf = new Set(kern.opErfBlokken().map((x) => x.id));
          const alle = kern.bijBlokken().map((q) => kern.maatVan(q));
          // Het huis zelf met zijn naam, zodat je ziet aan welke kant van de stippellijn het hoge deel ligt.
          const h = kern.hoofdBlok();
          const hv = h && alle.length && kern.st.etage === kern.benedenId() ? vrijDeel(h, alle) : null;
          if (hv && Math.abs(kern.X(MARGE + (hv.u + hv.b) / CEL) - kern.X(MARGE + hv.u / CEL)) > 60) {
            const [hx, hy] = [kern.X(MARGE + (hv.u + hv.b / 2) / CEL), kern.Y(MARGE + (hv.v + hv.d / 2) / CEL)];
            const hn = global.htVloer.blokNaam(h);
            s += `<text class="ht-huisnaam" x="${hx.toFixed(1)}" y="${(hy + 4).toFixed(1)}" text-anchor="middle" ${FONT} font-size="12.5" font-weight="700" fill="rgb(255 255 255 / 0.7)" pointer-events="none">${esc(hn.charAt(0).toUpperCase() + hn.slice(1))}</text>`;
          }
          const gekozen = kern.st.kies?.soort === 'blok' ? kern.st.kies.id : null;
          // Een laag deel van de kaart is één deel, ook als het uit meer stukken bestaat: één naam, en samen gekozen.
          const groepVan = (b) => (b.laag ? kern.laagGroep(b.id) : [b]);
          const gekozenGroep = gekozen ? groepVan(kern.bijBlokken().find((q) => q.id === gekozen) ?? { id: gekozen }).map((q) => q.id) : [];
          for (const b0 of kern.bijBlokken()) {
            const aan = gekozenGroep.includes(b0.id);
            const b = kern.maatVan(b0);
            const [x0, y0, x1, y1] = [kern.X(MARGE + b.u / CEL), kern.Y(MARGE + b.v / CEL), kern.X(MARGE + (b.u + b.b) / CEL), kern.Y(MARGE + (b.v + b.d) / CEL)];
            const rechthoek = `x="${Math.min(x0, x1).toFixed(1)}" y="${Math.min(y0, y1).toFixed(1)}" width="${Math.abs(x1 - x0).toFixed(1)}" height="${Math.abs(y1 - y0).toFixed(1)}"`;
            // De naam staat in het deel dat zichtbaar is: ligt er een kleiner gebouw over (een garage op een uitbouw van
            // de kaart), dan kwamen beide namen op dezelfde plek. Ligt het hele gebouw eronder, dan geen naam.
            const vrij = vrijDeel(b, alle);
            const [nx0, ny0, nx1, ny1] = vrij ? [kern.X(MARGE + vrij.u / CEL), kern.Y(MARGE + vrij.v / CEL), kern.X(MARGE + (vrij.u + vrij.b) / CEL), kern.Y(MARGE + (vrij.v + vrij.d) / CEL)] : [x0, y0, x1, y1];
            if (!aan && !hier.has(b.id) && !opErf.has(b.id)) s += `<rect class="ht-lager" ${rechthoek} fill="rgb(255 255 255 / 0.04)" stroke="rgb(255 255 255 / 0.55)" stroke-width="2" stroke-dasharray="6 5" pointer-events="none"/>`;
            // Van een laag deel licht alleen op wat te zien is: niet wat onder een getekende garage ligt.
            if (aan) {
              for (const p of b0.laag ? global.htVloer.vrijeStukken(b, alle) : [b]) {
                const [px0, py0, px1, py1] = [kern.X(MARGE + p.u / CEL), kern.Y(MARGE + p.v / CEL), kern.X(MARGE + (p.u + p.b) / CEL), kern.Y(MARGE + (p.v + p.d) / CEL)];
                s += `<rect x="${Math.min(px0, px1).toFixed(1)}" y="${Math.min(py0, py1).toFixed(1)}" width="${Math.abs(px1 - px0).toFixed(1)}" height="${Math.abs(py1 - py0).toFixed(1)}" fill="rgb(111 211 255 / 0.14)" stroke="#6fd3ff" stroke-width="3" pointer-events="none"/>`;
              }
            }
            // Van een laag deel staat de naam alleen in het grootste vrije stuk.
            if (b0.laag) {
              const groep = groepVan(b0);
              const grootste = groep.map((q) => ({ q, v: vrijDeel(kern.maatVan(q), alle) })).filter((x) => x.v).sort((p, q) => q.v.b * q.v.d - p.v.b * p.v.d)[0];
              if (grootste && grootste.q.id !== b0.id) continue;
            }
            // Wat voor deel het is (besluit 374): wat erin zit, staat bij Etages en kamers.
            const naam = global.htVloer.blokNaam(b);
            const Naam = esc(naam.charAt(0).toUpperCase() + naam.slice(1));
            const past = Math.abs(x1 - x0) > naam.length * 6.5;
            const pastVrij = vrij && Math.abs(nx1 - nx0) > naam.length * 6.5 && Math.abs(ny1 - ny0) > 16;
            // Op het erf: de naam met "bij Buiten", erboven als het gebouw te smal is.
            if (kern.opErfBlokken().some((q) => q.id === b.id)) {
              // Stap voor stap komt het erf later, met een eigen vraag.
              if (kern.st.stap) continue;
              const ty = past ? (y0 + y1) / 2 - 2 : Math.min(y0, y1) - 22;
              s += `<text x="${((x0 + x1) / 2).toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" ${FONT} font-size="12.5" font-weight="700" fill="#a9e6ff" pointer-events="none">${Naam}</text>`;
              s += `<text x="${((x0 + x1) / 2).toFixed(1)}" y="${(ty + 14).toFixed(1)}" text-anchor="middle" ${FONT} font-size="11" font-weight="600" fill="rgb(169 230 255 / 0.75)" pointer-events="none">${esc(T('ht.gebouw.bijBuiten'))}</text>`;
            } else if (pastVrij) {
              // Anders dan de kaart (besluit 374): klein eronder, de maat van de kaart staat in het blad.
              const anders = global.htVloer.aangepast({ ...b, kaartMaat: b0.kaartMaat });
              const ym = (ny0 + ny1) / 2 + (anders ? -3 : 4);
              s += `<text x="${((nx0 + nx1) / 2).toFixed(1)}" y="${ym.toFixed(1)}" text-anchor="middle" ${FONT} font-size="12.5" font-weight="700" fill="rgb(255 255 255 / 0.7)" pointer-events="none">${Naam}</text>`;
              if (anders && Math.abs(ny1 - ny0) > 34) s += `<text class="ht-aangepast" x="${((nx0 + nx1) / 2).toFixed(1)}" y="${(ym + 15).toFixed(1)}" text-anchor="middle" ${FONT} font-size="11" font-weight="600" fill="#9fdcff" pointer-events="none">${esc(T('ht.aangepast'))}</text>`;
            }
          }
        }
        // Een gebouw op het erf (stap 4): gekozen met een blauwe rand; tijdens het slepen waar het heen gaat, met zijn naam.
        const eg = kern.st.kies?.soort === 'erfgebouw' && kern.etageVan(kern.st.etage)?.buiten ? kern.maatVan(kern.bijBlokken().find((q) => q.id === kern.st.kies.blok)) : null;
        if (eg) {
          const [x0, y0, x1, y1] = [kern.X(MARGE + eg.u / CEL), kern.Y(MARGE + eg.v / CEL), kern.X(MARGE + (eg.u + eg.b) / CEL), kern.Y(MARGE + (eg.v + eg.d) / CEL)];
          s += `<rect x="${Math.min(x0, x1).toFixed(1)}" y="${Math.min(y0, y1).toFixed(1)}" width="${Math.abs(x1 - x0).toFixed(1)}" height="${Math.abs(y1 - y0).toFixed(1)}" fill="rgb(111 211 255 / 0.18)" stroke="#6fd3ff" stroke-width="3" pointer-events="none"/>`;
          if (kern.actie?.type === 'blokmaat') {
            const naam = kern.naamVan(kern.vloer().ruimtes[kern.st.kies.id]) ?? global.htVloer.blokNaam(eg);
            s += `<text x="${((x0 + x1) / 2).toFixed(1)}" y="${((y0 + y1) / 2 + 4).toFixed(1)}" text-anchor="middle" ${FONT} font-size="12.5" font-weight="700" fill="#a9e6ff" pointer-events="none">${esc(naam)}</text>`;
          }
        }
        // Net getekend bij Vorm (besluit 373): een vak met een stippelrand tot je zegt wat het is.
        const nv = vorm && kern.st.kies?.soort === 'nieuw' ? kern.st.nieuwVorm : null;
        if (nv) {
          const [x0, y0, x1, y1] = [kern.X(nv.x0), kern.Y(nv.y0), kern.X(nv.x1), kern.Y(nv.y1)];
          s += `<rect x="${Math.min(x0, x1).toFixed(1)}" y="${Math.min(y0, y1).toFixed(1)}" width="${Math.abs(x1 - x0).toFixed(1)}" height="${Math.abs(y1 - y0).toFixed(1)}" fill="rgb(111 211 255 / 0.14)" stroke="#6fd3ff" stroke-width="2.5" stroke-dasharray="7 5" pointer-events="none"/>`;
          s += `<text x="${((x0 + x1) / 2).toFixed(1)}" y="${((y0 + y1) / 2 + 4).toFixed(1)}" text-anchor="middle" ${FONT} font-size="12.5" font-weight="700" fill="#a9e6ff" pointer-events="none">${esc(T('ht.watIsDit'))}</text>`;
        }
        s += kern.kaartLaag(vorm);
        if (kern.st.stand === 'dak') s += kern.dakLaag();
        laag('namen').innerHTML = s;

        // De apparaten: een rond icoon; dichtbij ook de naam.
        s = '';
        if (app) {
          // Van ver klein genoeg om elkaar niet te dekken; dichtbij groot genoeg voor een vinger.
          const R = klem(kern.k * 3.4, 12, 25);
          const dichtbij = kern.st.zoom != null;
          for (const p of kern.apparaatPunten()) {
            const gekozen = kern.st.kies?.soort === 'apparaat' && kern.st.kies.id === p.a.id;
            const dim = kern.st.zoom != null && kern.st.zoom !== p.ruimte;
            const sleept = kern.actie?.type === 'apparaat' && kern.actie.a.id === p.a.id;
            const x = sleept ? kern.actie.px : kern.X(p.x);
            const y = sleept ? kern.actie.py : kern.Y(p.y);
            const kleur = APP_KLEUR[p.a.soort] ?? '#eef3f7';
            // Een lampgroep als één lamp (besluit 403): rechtsboven het aantal lampen.
            const n = p.a.leden?.length && !p.a.apart ? p.a.leden.length : 0;
            const tel = n ? `<circle cx="${R * 0.78}" cy="${-R * 0.78}" r="${klem(R * 0.42, 7, 9)}" fill="#f7b548"/><text x="${R * 0.78}" y="${-R * 0.78 + 3.4}" text-anchor="middle" ${FONT} font-size="${klem(R * 0.5, 9, 11)}" font-weight="800" fill="#0b1424">${n}</text>` : '';
            s += `<g class="ht-ap${gekozen ? ' gekozen' : ''}${sleept ? ' sleept' : ''}" data-ap="${esc(p.a.id)}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" opacity="${dim ? 0.3 : 1}" style="color: ${kleur}"><circle r="${gekozen || sleept ? R + 3 : R}" fill="#0d1a30" stroke="${gekozen || sleept ? '#6fd3ff' : p.zelf ? 'rgb(255 255 255 / 0.55)' : 'rgb(255 255 255 / 0.28)'}" stroke-width="${gekozen || sleept ? 3 : 1.5}"${p.zelf ? '' : ' stroke-dasharray="3 3"'}/>${ik(APP_ICOON[p.a.soort] ?? p.a.soort).replace('<svg ', `<svg x="${-R * 0.56}" y="${-R * 0.56}" width="${R * 1.12}" height="${R * 1.12}" `)}${(dichtbij && !dim) || gekozen ? `<text y="${R + 15}" text-anchor="middle" ${FONT} font-size="12" font-weight="600" fill="#eef3f7" paint-order="stroke" stroke="#0d1a30" stroke-width="4">${esc(p.a.naam)}</text>` : ''}${tel}</g>`;
          }
        }
        laag('app').innerHTML = s;
        laag('over').innerHTML = kern.over;
        // Ingezoomd: een knop terug naar het hele huis.
        const hk = heelKnop();
        laag('knop').innerHTML = hk ? `<g transform="translate(${hk.x} ${hk.y})" pointer-events="none"><rect width="${hk.b}" height="${hk.h}" rx="10" fill="#0d1a30" stroke="#6fd3ff" stroke-opacity="0.7"/><text x="${hk.b / 2}" y="${hk.h / 2 + 4.5}" text-anchor="middle" ${FONT} font-size="13" font-weight="700" fill="#a9e6ff">${esc(T('ht.heleHuis'))}</text></g>` : '';
      }
      /** De deuren, ramen en de voordeur op de plattegrond (in ruitjes, binnen de transform). */
      function openingenPad(v) {
        let s2 = '';
        // Een raam- of deursensor onderweg (besluit 403): elke deur en elk raam licht op, daar kan hij op.
        const sensorOnderweg = (kern.actie?.type === 'apparaat' && kern.actie.a?.soort === 'opening' && kern.actie.plek != null) || !!kern.actie?.sensor;
        for (const o of v.openingen ?? []) {
          const mu = openingMuur(v, o);
          if (!mu) continue;
          const gekozen = (kern.st.kies?.soort === 'opening' && kern.st.kies.id === o.id) || kern.actie?.kandidaat?.o?.id === o.id || sensorOnderweg;
          const lijn = (e, a = o.van, b = o.tot) => (o.as === 'x' ? `M${o.op + e} ${a}V${b}` : `M${a} ${o.op + e}H${b}`);
          // Het gat in de muur.
          s2 += `<path d="${lijn(0)}" stroke="#1a2740" stroke-width="${mu === 2 ? 7 : 5}" vector-effect="non-scaling-stroke" fill="none"/>`;
          const kleur = gekozen ? '#6fd3ff' : o.soort === 'raam' || o.soort === 'schuifpui' ? '#a9e6ff' : o.soort === 'voordeur' || o.soort === 'achterdeur' ? '#f7b548' : '#dfe6ec';
          if (o.soort === 'schuifpui') {
            // Twee glazen delen, een beetje verschoven, en binnen een pijl naar waar hij schuift.
            const mid = (o.van + o.tot) / 2;
            const binnenKant = openingBinnen(v, o);
            s2 += `<path d="${lijn(-0.6, o.van, mid + 1.5)}${lijn(0.6, mid - 1.5, o.tot)}" stroke="${kleur}" stroke-width="${gekozen ? 3.2 : 2.4}" vector-effect="non-scaling-stroke" fill="none"/>`;
            const r = o.schuift === 'tot' ? 1 : -1;
            const e = binnenKant * 4;
            const [a0, a1] = [mid - r * 4, mid + r * 4];
            const pt = (langs, uit) => (o.as === 'x' ? `${o.op + uit} ${langs}` : `${langs} ${o.op + uit}`);
            s2 += `<path d="M${pt(a0, e)}L${pt(a1, e)}M${pt(a1 - r * 1.6, e - 1.2)}L${pt(a1, e)}L${pt(a1 - r * 1.6, e + 1.2)}" stroke="${kleur}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" fill="none"/>`;
          } else if (o.soort === 'raam') {
            s2 += `<path d="${lijn(-0.45)}${lijn(0.45)}" stroke="${kleur}" stroke-width="${gekozen ? 2.6 : 1.8}" vector-effect="non-scaling-stroke" fill="none"/>`;
            // Een screen voor dit raam: een oranje streep aan de buitenkant.
            if (kern.st.apparaten.some((a) => a.soort === 'screen' && a.raam === o.id && a.plek?.etage === kern.st.etage)) s2 += `<path d="${lijn(-openingBinnen(v, o) * 1.6, o.van + 0.5, o.tot - 0.5)}" stroke="#ff9a6b" stroke-width="2.4" stroke-dasharray="4 3" vector-effect="non-scaling-stroke" fill="none"/>`;
          } else {
            // Een deur: per blad het blad open en de boog waar hij draait; openslaande deuren aan elk eind een blad.
            for (const b of deurBladen(v, o)) {
              const veeg = (b.sx - b.hx) * (b.ly - b.hy) - (b.sy - b.hy) * (b.lx - b.hx) > 0 ? 1 : 0;
              s2 += `<path d="M${b.hx} ${b.hy}L${b.lx} ${b.ly}" stroke="${kleur}" stroke-width="${gekozen ? 3 : 2}" stroke-linecap="round" vector-effect="non-scaling-stroke" fill="none"/>`;
              s2 += `<path d="M${b.sx} ${b.sy}A${b.w} ${b.w} 0 0 ${veeg} ${b.lx} ${b.ly}" stroke="${kleur}" stroke-width="1.2" stroke-dasharray="3 3" vector-effect="non-scaling-stroke" fill="none" opacity="0.8"/>`;
            }
          }
          // Een raam- of deursensor op deze deur of dit raam (besluit 403): een blauwe streep binnen langs.
          if (kern.st.apparaten.some((a) => a.soort === 'opening' && a.raam === o.id && a.plek?.etage === kern.st.etage)) s2 += `<path d="${lijn(openingBinnen(v, o) * 1.2, o.van + 0.5, o.tot - 0.5)}" stroke="#9cc0e4" stroke-width="2.2" stroke-linecap="round" vector-effect="non-scaling-stroke" fill="none"/>`;
        }
        return s2;
      }
      /**
       * De bladen van een deur, in ruitjes: het scharnier (h), het open blad (l)
       * en waar het blad dicht tegen de muur ligt (s), met de breedte w.
       */
      function deurBladen(v, o) {
        const kant = o.kant ?? openingBinnen(v, o);
        const at = (langs, uit) => (o.as === 'x' ? [o.op + uit, langs] : [langs, o.op + uit]);
        const blad = (h, vrij) => {
          const w = Math.abs(vrij - h);
          const [hx, hy] = at(h, 0);
          const [lx, ly] = at(h, kant * w);
          const [sx, sy] = at(vrij, 0);
          return { hx, hy, lx, ly, sx, sy, w };
        };
        if (o.soort === 'dubbel') {
          const mid = (o.van + o.tot) / 2;
          return [blad(o.van, mid), blad(o.tot, mid)];
        }
        return o.scharnier === 'tot' ? [blad(o.tot, o.van)] : [blad(o.van, o.tot)];
      }
      /** De stip op het scharnier van de gekozen deur: een tik zet het naar het andere eind. */
      function scharnierStip(v) {
        if (kern.st.stand !== 'kamers' || kern.st.kies?.soort !== 'opening') return null;
        const o = (v.openingen ?? []).find((x) => x.id === kern.st.kies.id);
        if (!o || !MET_SCHARNIER.has(o.soort) || !openingMuur(v, o)) return null;
        const b = deurBladen(v, o)[0];
        return { x: b.hx, y: b.hy, o };
      }
      /** De trap: treden dwars op de richting, en een pijl naar boven. */
      function trapPad(v, mm) {
        let s2 = '';
        for (const [id, r] of Object.entries(v.ruimtes)) {
          if (kern.soortVan(r) !== 'trap' || !mm[id]?.r) continue;
          const b = mm[id].r;
          const [rx, ry] = TRAP_RICHTING[r.omhoog ?? 'n'];
          const langs = rx ? [b.x0, b.x1] : [b.y0, b.y1];
          let d = '';
          for (let t2 = langs[0] + 2.5; t2 < langs[1] - 0.5; t2 += 2.5) d += rx ? `M${t2} ${b.y0 + 1}V${b.y1 - 1}` : `M${b.x0 + 1} ${t2}H${b.x1 - 1}`;
          s2 += `<path d="${d}" stroke="rgb(255 255 255 / 0.4)" stroke-width="1.2" vector-effect="non-scaling-stroke" fill="none"/>`;
          // De pijl van onder naar boven.
          const [cx, cy] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
          const half = ((rx ? b.x1 - b.x0 : b.y1 - b.y0) / 2) * 0.75;
          const [ax, ay, bx, by] = [cx - rx * half, cy - ry * half, cx + rx * half, cy + ry * half];
          const pk = 2.2;
          // Een kast onder de trap: onder het hoge eind, met een deurtje in de zijkant.
          if (r.onder) {
            const [k0, k1] = rx > 0 ? [cx, b.x1] : rx < 0 ? [b.x0, cx] : ry > 0 ? [cy, b.y1] : [b.y0, cy];
            const kast = rx ? { x: k0 + 0.4, y: b.y0 + 0.4, w: k1 - k0 - 0.8, h: b.y1 - b.y0 - 0.8 } : { x: b.x0 + 0.4, y: k0 + 0.4, w: b.x1 - b.x0 - 0.8, h: k1 - k0 - 0.8 };
            s2 += `<rect class="ht-trapkast" x="${kast.x}" y="${kast.y}" width="${Math.max(0, kast.w)}" height="${Math.max(0, kast.h)}" fill="rgb(247 181 72 / 0.12)" stroke="#f7b548" stroke-width="1.4" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>`;
            const deur = rx ? `M${(k0 + k1) / 2 - 3} ${b.y1}H${(k0 + k1) / 2 + 3}` : `M${b.x1} ${(k0 + k1) / 2 - 3}V${(k0 + k1) / 2 + 3}`;
            s2 += `<path d="${deur}" stroke="#f7b548" stroke-width="3.5" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
          }
          s2 += `<path d="M${ax} ${ay}L${bx} ${by}M${bx - rx * pk - ry * pk} ${by - ry * pk - rx * pk}L${bx} ${by}L${bx - rx * pk + ry * pk} ${by - ry * pk + rx * pk}" stroke="#a9e6ff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" fill="none"/>`;
        }
        return s2;
      }
      /** Waar de knop Hele huis staat, als er ingezoomd is: met de vingers, of op een kamer bij Apparaten (besluit 373). */
      function heelKnop() {
        if (!kern.st.eigen && kern.st.zoom == null) return null;
        const b = T('ht.heleHuis').length * 7.4 + 24;
        return { x: kern.B - b - 10, y: 10, b, h: 32 };
      }


    return { laag, pil, teken, scharnierStip, heelKnop };
  };
})(typeof window !== 'undefined' ? window : globalThis);
