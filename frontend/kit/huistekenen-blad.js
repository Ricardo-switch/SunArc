/*
 * SunArc: je huis tekenen, de bladen (22 november 2026, opgesplitst uit kit/huistekenen.js).
 *
 * Wat naast en onder de tekening staat: het blad met wat je gekozen hebt (paneel), de etages (stapel), de strook
 * met apparaten zonder kamer (strook) en de uitleg onder de tekening (uitleg). Ze krijgen de tekenaar t mee en
 * lezen en veranderen alleen via die tekenaar; global.htBlad.
 */
(function (global) {
  'use strict';
  const { soortUitNaam, BEWAAR_SOORTEN, MARGE, kapKant, kapDozen, CEL, FONT, esc, T, nl, meter, ik, DRAAI, eigenNamen, APP_KLEUR, APP_ICOON, OPENING_SOORTEN, BINNEN_SOORTEN, MET_SCHARNIER, openingPlaatje } = global.htVloer;
  /**
   * Eén apparaat, één bolletje (20 november 2026): wat er ook in een apparaat
   * zit, zoals de schijnwerper en de bewegingsmelder van een camera. De naam
   * zonder die van het apparaat zelf; is er niets over, dan wat het doet.
   */
  function bijBlad(a) {
    if (!a.bij?.length) return '';
    const kort = (x) => {
      const n = (x.naam ?? '').trim();
      const rest = n.toLowerCase().startsWith((a.naam ?? '').toLowerCase()) ? n.slice((a.naam ?? '').length).trim() : n;
      return rest ? rest.charAt(0).toUpperCase() + rest.slice(1) : null;
    };
    const wat = (x) => T(`ht.bij.${['licht', 'beweging', 'meter', 'camera'].includes(x.soort) ? x.soort : 'anders'}`);
    return `<h4>${esc(T('ht.app.zitErin'))}</h4>${a.bij.map((x) => rij({ ik: APP_ICOON[x.soort] ?? x.soort, kleur: APP_KLEUR[x.soort], titel: kort(x) ?? wat(x), zin: kort(x) ? wat(x) : '', data: 'disabled' })).join('')}`;
  }
  const STRAAT_KANTEN = ['voor', 'links', 'rechts', 'achter'];
  /** Een huisje met de straat aan een kant. */
  const straatPlaatje = (kant, aan) => {
    const band = { voor: '<rect x="2" y="38" width="60" height="7" rx="2"', achter: '<rect x="2" y="3" width="60" height="7" rx="2"', links: '<rect x="2" y="2" width="8" height="44" rx="2"', rechts: '<rect x="54" y="2" width="8" height="44" rx="2"' }[kant];
    return `<svg viewBox="0 0 64 48" width="64" height="48" aria-hidden="true"><rect x="22" y="13" width="20" height="22" rx="2" fill="rgb(111 211 255 / 0.25)" stroke="#6fd3ff" stroke-width="1.8"/>${band} fill="${aan ? 'rgb(110 231 183 / 0.45)' : 'rgb(255 255 255 / 0.2)'}"/></svg>`;
  };
  /** De regel Straat in het blad van Vorm, met de straat aan de voorkant. */
  function straatRij(t) {
    const s = t.huis.straat;
    if (!s) return '';
    // Stap 2: de straat kies je altijd zelf, ook als de kaart er geen vond.
    if (!s.bekend) return rij({ ik: 'oprit', titel: T('ht.straat.kop'), zin: T('ht.straat.onbekend'), rechts: T('ht.dakkapel.wijzig'), data: 'data-ht="straat-open"', mist: true });
    if (!s.lijst.length) return rij({ ik: 'oprit', titel: T('ht.straat.een'), zin: T('ht.straat.onder'), rechts: T('ht.dakkapel.wijzig'), data: 'data-ht="straat-open"' });
    const voor = s.lijst.find((x) => x.kant === 'voor');
    const zin = voor ? T(voor.adres ? 'ht.straat.voorAdres' : 'ht.straat.voor', { maat: voor.afstand }) : T('ht.straat.geenVoor');
    return rij({ ik: 'oprit', titel: T(s.lijst.length > 1 ? 'jehuis.straat.twee' : 'ht.straat.een'), zin, rechts: T('ht.dakkapel.wijzig'), data: 'data-ht="straat-open"', mist: !s.bevestigd && !voor?.adres });
  }
  /** Het blad Waar is de straat: de straten van de kaart, of zelf een kant. */
  function straatBlad(t) {
    const s = t.huis.straat;
    const st = t.st;
    const kan = (kant) => kant === 'voor' || !s.getekend || !!s.draaibaar?.includes(kant);
    // De straat aan de voorkant eerst, dan de dichtstbijzijnde.
    // Per kant één straat: die van het adres, anders de dichtstbijzijnde (twee keer Andere straat achter het huis zei niets).
    const perKant = [...s.lijst].sort((a, b) => Number(b.adres) - Number(a.adres) || a.afstand - b.afstand).filter((x, i, l) => l.findIndex((y) => y.kant === x.kant) === i);
    const tegels = perKant
      .sort((a, b) => Number(b.kant === 'voor') - Number(a.kant === 'voor') || a.afstand - b.afstand)
      .map((x) => `<button type="button" class="kv-straat${x.kant === 'voor' ? ' aan' : ''}" data-ht="straat-kies" data-kant="${x.kant}" aria-pressed="${x.kant === 'voor'}"${kan(x.kant) ? '' : ' disabled'}>${straatPlaatje(x.kant, x.kant === 'voor')}<span><b>${esc(T(x.adres ? 'ht.straat.adres' : 'ht.straat.andere'))}</b><small>${esc(T('ht.straat.waar', { maat: x.afstand, kant: T(`ht.straat.kant.${x.kant}`) }))}</small></span>${x.adres ? `<i>${esc(T('ht.straat.jeAdres'))}</i>` : ''}</button>`)
      .join('');
    // Onbekend (stap 2): de tekening staat dan met het noorden boven, en niets is gekozen; elke kant met een plaatje.
    const onbekend = !s.bekend;
    const kanten = onbekend
      ? `<div class="ht-twee twee kv-kompas">${['achter', 'rechts', 'voor', 'links'].map((k) => `<button type="button" class="kv-straat" data-ht="straat-kies" data-kant="${k}"${kan(k) ? '' : ' disabled'}>${straatPlaatje(k, false)}<span><b>${esc(T(`ht.straat.kompas.${k}`))}</b></span></button>`).join('')}</div>`
      : `<div class="ht-twee kv-vier">${STRAAT_KANTEN.map((k) => `<button type="button" class="ht-klein${k === 'voor' ? ' aan' : ''}" data-ht="straat-kies" data-kant="${k}" aria-pressed="${k === 'voor'}"${kan(k) ? '' : ' disabled'}>${esc(T(`ht.straat.knop.${k}`))}</button>`).join('')}</div>`;
    return `<header><h3>${esc(T('ht.straat.kop'))}</h3><span>${esc(onbekend ? T('ht.straat.onbekend').toLowerCase() : T('ht.straat.gevonden', { n: perKant.length }))}</span></header>
      <p class="ht-zin">${esc(T(onbekend ? 'ht.straat.kies' : 'ht.straat.zin'))}</p>
      ${tegels}
      ${onbekend ? '' : `<h4 class="ht-dakkop">${esc(T('ht.straat.zelf'))}</h4>`}
      ${kanten}
      ${s.osmFout ? rij({ ik: 'kaarten', titel: T('ht.straat.opnieuw'), zin: T('ht.straat.osmFout'), rechts: '›', data: 'data-ht="straat-opnieuw"', mist: true }) : ''}
      ${onbekend ? `<p class="ht-voet">${esc(T('ht.straat.onbekendVoet'))}</p>` : ''}
      ${st.gebouwFout ? `<p class="ht-niet">${esc(st.gebouwFout)}</p>` : ''}
      ${st.gebouwBezig ? `<p class="ht-zin">${esc(T('ht.gebouw.bezig'))}</p>` : ''}
      <p class="ht-voet">${esc(T(!s.getekend ? 'ht.straat.voet' : s.draaibaar?.length ? 'ht.straat.draai' : 'ht.straat.getekend'))}</p>
      <div class="ht-onder">${rij({ ik: 'terug', titel: T('ht.vorm.woningKlaar'), zin: '', data: 'data-ht="straat-dicht"' })}</div>`;
  }
  /** Wat de plattegrond weet van een huis zonder 3D-kaart: elk getal van de kaart of geschat. */
  function weetDeel(t, nu) {
    const w = nu.kaartWeet;
    const lagen = t.huis.etages.filter((e) => !e.buiten && e.id !== 'kelder').length;
    const r = (titel, waarde, vanKaart) => `<div class="kv-weet${vanKaart ? '' : ' mist'}"><span>${esc(titel)}</span><b>${esc(waarde)}</b><i>${esc(T(vanKaart ? 'ht.weet.kaart' : 'ht.geschat'))}</i></div>`;
    return `<h4 class="ht-dakkop">${esc(T('ht.weet.kop'))}</h4><div class="kv-weten">
      ${r(T('ht.weet.lagen'), String(w.lagen ?? lagen), w.lagen != null)}
      ${r(T('ht.weet.goot'), `${nl(w.goot ?? nu.goot)} m`, w.goot != null)}
      ${r(T('ht.weet.nok'), `${nl(w.nok ?? nu.nok)} m`, w.nok != null)}
      ${r(T('jehuis.dak'), T(`daken.dakvorm.${w.dak ?? nu.dakvorm ?? 'zadel'}`), w.dak != null)}</div>`;
  }
  const rij = (o) => `<button type="button" class="ht-rij${o.mist ? ' mist' : ''}${o.aan ? ' aan' : ''}" ${o.data}>${o.ik ? `<span class="ik"${o.kleur ? ` style="color: ${o.kleur}"` : ''}>${ik(o.ik)}</span>` : ''}<span class="t"><b>${esc(o.titel)}</b>${o.zin ? `<small>${esc(o.zin)}</small>` : ''}</span>${o.rechts ? `<em>${esc(o.rechts)}</em>` : ''}</button>`;
  /*
   * Het dak van een gebouw (stap 4, keuze Ricardo 19 november 2026): het dak
   * teken je in Je huis, Zonnepanelen legt de panelen erop. De vier vormen en de
   * nok een kwart draaien; alleen in de app (`t.gebouw`), niet in een schets.
   */
  /** De naamsvermelding van de kaarten bij Vorm (stap 4: de kaart staat alleen hier): 3D BAG met "vorm aangepast", OpenStreetMap voor de plattegrond en de gebouwen eromheen. */
  const vermelding = (bron, omgeving) => {
    const links = [
      ...(bron === 'bag3d' ? [`<a href="https://docs.3dbag.nl/en/copyright" target="_blank" rel="noopener">${esc(T('daken.kk.bag'))}</a>`] : []),
      ...(bron === 'osm' || ((bron === 'bag3d' || bron === 'osm') && omgeving) ? [`<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">${esc(T('daken.kk.osm'))}</a>`] : []),
    ].join(' · ');
    return links ? `<p class="ht-voet ht-vermelding">${links}</p>` : '';
  };
  /** De naamsvermelding van het kadaster (besluit 362): open data met naamsvermelding, en geen meting. */
  /**
   * De erfgrens (stap 7, schets G): waar hij vandaan komt, wisselen zonder iets te wissen, en wat erbuiten ligt.
   * Open (Wijzig): het kadaster, de schatting of een leeg vel. Een rand gekozen: zijn lengte typen.
   */
  function grensDeel(t) {
    const g = t.st.grens;
    const EG = global.erfGrens;
    if (!g || !EG) return '';
    let s = '';
    if (t.st.grensOpen) {
      const gz = t.huis.grenzen ?? {};
      s += `<p class="ht-zin">${esc(T('ht.erf.kiesZin'))}</p>`;
      for (const b of ['kadaster', 'schatting', 'leeg'].filter((x) => gz[x])) {
        const mm = EG.maat(gz[b]);
        s += rij({ ik: 'tuin', titel: T(`ht.erf.van.${b}`), zin: T(b === 'leeg' ? 'ht.erf.leegZin' : 'ht.erf.maatKort', { breed: nl(mm.b), diep: nl(mm.d) }), rechts: g.bron === b ? '✓' : '›', aan: g.bron === b, data: `data-ht="grens-kies" data-waarde="${b}"` });
      }
      s += `<p class="ht-voet">${esc(T('ht.erf.blijft'))}</p>${g.bron === 'kadaster' || gz.kadaster ? erfVermelding() : ''}`;
      return `${s}<div class="ht-onder">${rij({ ik: 'terug', titel: T('algemeen.klaar'), zin: '', data: 'data-ht="grens-dicht"' })}</div>`;
    }
    const kad = t.huis.grenzen?.kadaster;
    const rond = (pp) => JSON.stringify((pp ?? []).map(([u, v]) => [Math.round(u * 10), Math.round(v * 10)]));
    const anders = g.bron === 'kadaster' && kad && rond(kad) !== rond(g.punten);
    s += rij({ ik: 'tuin', titel: T('ht.erf.grens'), zin: `${T(`ht.erf.van.${g.bron}`)}${anders ? ` · ${T('ht.aangepast')}` : ''} · ${T('ht.erf.opp', { opp: Math.round(EG.oppervlakte(g.punten)) })}`, rechts: T('ht.dakkapel.wijzig'), data: 'data-ht="grens-open"' });
    if (anders) {
      const km = EG.maat(kad);
      s += rij({ ik: 'terug', titel: T('ht.erf.kadasterTerug'), zin: T('ht.erf.kadasterMaat', { breed: nl(km.b), diep: nl(km.d) }), data: 'data-ht="grens-kies" data-waarde="kadaster"' });
    }
    const kies = t.st.kies?.soort === 'grens' && t.st.kies.i != null ? EG.randen(g.punten)[t.st.kies.i] : null;
    if (kies) {
      s += `<div class="ht-veld"><label for="ht-grens">${esc(T('ht.erf.rand'))}</label>
        <div class="ht-stap"><button type="button" data-ht="grens-stap" data-i="${kies.i}" data-d="-0.5" aria-label="${esc(T('ht.erf.korter'))}">−</button><input id="ht-grens" inputmode="decimal" value="${nl(kies.lengte)}" data-ht-grens="${kies.i}" aria-label="${esc(T('ht.erf.rand'))}"><span>m</span><button type="button" data-ht="grens-stap" data-i="${kies.i}" data-d="0.5" aria-label="${esc(T('ht.erf.langer'))}">+</button></div></div>
        <p class="ht-voet">${esc(T('ht.erf.randZin'))}</p>`;
    }
    const buiten = t.buitenDeGrens();
    if (buiten.length) {
      s += `<h4>${esc(T('ht.erf.buiten'))}</h4><p class="ht-zin">${esc(buiten.slice(0, 3).map((x) => `${x.naam ?? T('ht.erf.zonderNaam')} ${x.m2} m²`).join(' · '))}${buiten.length > 3 ? ' …' : ''}</p>`;
      s += `<div class="ht-knoppen"><button type="button" class="knop knop-licht" data-ht="grens-om">${esc(T('ht.erf.eromheen'))}</button>${buiten.some((x) => !x.vast) ? `<button type="button" class="knop" data-ht="grens-weg">${esc(T('w.weghalen'))}</button>` : ''}</div>`;
      if (buiten.some((x) => x.vast)) s += `<p class="ht-voet">${esc(T('ht.erf.vastBlijft'))}</p>`;
    } else if (t.st.kies?.soort === 'grens') s += `<p class="ht-voet">${esc(T('ht.erf.sleep'))}</p>`;
    return s;
  }
  const erfVermelding = () => `<p class="ht-voet ht-vermelding"><a href="https://www.pdok.nl/introductie/-/article/kadastrale-kaart" target="_blank" rel="noopener">${esc(T('ht.erf.bron'))}</a> · ${esc(T('ht.erf.geenMeting'))}</p>`;
  const dakDeel = (t, b) => {
    if (!b || !t.gebouw) return '';
    const vormen = ['zadel', 'schild', 'lessenaar', 'plat'];
    const nok = b.dak === 'plat' ? '' : `<button type="button" class="ht-dakknop" data-ht="gebouw-nok" data-id="${esc(b.id)}" title="${esc(T('ht.dak.nokZin'))}">${esc(T(b.dak === 'lessenaar' ? 'daken.andereKant' : 'daken.nokDraaien'))}</button>`;
    return `<h4 class="ht-dakkop">${esc(T('ht.dak.kop'))}${nok}</h4><div class="ht-twee vier">${vormen.map((v) => `<button type="button" class="ht-klein${b.dak === v ? ' aan' : ''}" data-ht="gebouw-dak" data-id="${esc(b.id)}" data-dakvorm="${v}" aria-pressed="${b.dak === v}">${esc(T(`daken.dakvorm.${v}`))}</button>`).join('')}</div>`;
  };

  /** Een doorsnede van het huis (de straat of links aan het begin): de etages, het dak, en de dakkapel op zijn kant en etage. */
  function doorsnede(t, kant, etage, [w, h]) {
    const m = t.dakMaat();
    if (!m) return '';
    const pad = 7;
    const hoog = Math.max(m.nok, ...m.goot) + 0.3;
    const sx = (w - 2 * pad) / m.lc;
    const sy = (h - 2 * pad - 10) / hoog;
    const P = (pp) => pp.map(([c, z]) => `${(pad + c * sx).toFixed(1)},${(h - pad - 10 - z * sy).toFixed(1)}`).join(' ');
    const dakOp = (c) => (c <= m.naar[0] ? m.goot[0] + ((m.nok - m.goot[0]) * c) / Math.max(0.1, m.naar[0]) : m.goot[1] + ((m.nok - m.goot[1]) * (m.lc - c)) / Math.max(0.1, m.naar[1]));
    let s = `<polygon points="${P([[0, 0], [0, m.goot[0]], [m.naar[0], m.nok], [m.lc, m.goot[1]], [m.lc, 0]])}" fill="rgb(255 255 255 / 0.07)" stroke="rgb(255 255 255 / 0.55)" stroke-width="1.5" stroke-linejoin="round"/>`;
    for (const e of t.huis.etages.filter((x) => !x.buiten)) {
      const z = t.vloerHoogte(e.id);
      if (z <= 0) continue;
      const tot = (c) => dakOp(c) > z;
      let c0 = 0;
      while (c0 < m.lc && !tot(c0)) c0 += 0.05;
      let c1 = m.lc;
      while (c1 > 0 && !tot(c1)) c1 -= 0.05;
      s += `<polyline points="${P([[c0, z], [c1, z]])}" fill="none" stroke="${kant != null && e.id === etage ? 'rgb(111 211 255 / 0.75)' : 'rgb(255 255 255 / 0.3)'}" stroke-width="${kant != null && e.id === etage ? 2 : 1}"/>`;
    }
    if (kant != null) {
      const z = t.vloerHoogte(etage) + 2.4;
      const gevel = kant === 0 ? 0.3 : m.lc - 0.3;
      const tot = kant === 0 ? ((z - m.goot[0]) * m.naar[0]) / Math.max(0.1, m.nok - m.goot[0]) : m.lc - ((z - m.goot[1]) * m.naar[1]) / Math.max(0.1, m.nok - m.goot[1]);
      if (Math.abs(tot - gevel) > 0.2) {
        s += `<polygon points="${P([[gevel, dakOp(gevel)], [gevel, z], [tot, z]])}" fill="rgb(111 211 255 / 0.32)" stroke="#6fd3ff" stroke-width="2" stroke-linejoin="round"/>`;
        s += `<polyline points="${P([[gevel, dakOp(gevel) + 0.3], [gevel, z - 0.4]])}" fill="none" stroke="#a9e6ff" stroke-width="3" stroke-linecap="round"/>`;
      }
    }
    const [l, r] = m.langs ? [T('ht.dakkapel.links'), T('ht.dakkapel.rechts')] : [T('ht.straat.een'), T('ht.dakkapel.tuin')];
    s += `<text x="${pad}" y="${h - 2}" ${FONT} font-size="9.5" font-weight="700" fill="rgb(255 255 255 / 0.4)">${esc(l.toUpperCase())}</text><text x="${w - pad}" y="${h - 2}" text-anchor="end" ${FONT} font-size="9.5" font-weight="700" fill="rgb(255 255 255 / 0.4)">${esc(r.toUpperCase())}</text>`;
    return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${s}</svg>`;
  }
  /*
   * Onder het dak (besluit 362, schets Wand-Huis-Vliering): een zolder met kamers, een lage vliering, of niets (het
   * schuine dak ligt op de bovenste etage). Bij een vliering of niets staat bij Dak het huis van opzij; bij een zolder,
   * of met dakkapellen, de plattegrond om die te schuiven.
   */
  const metDoorsnede = (t) => t.st.stand === 'dak' && t.st.kies?.soort !== 'blok' && ['vliering', 'dicht'].includes(t.huis.onderDak?.soort) && !!t.dakMaat() && !t.st.kapellen.length && !t.st.kapelErbij;
  /** De etages boven de grond, van boven naar beneden. */
  const bovenGronds = (t) => {
    const binnen = t.huis.etages.filter((e) => !e.buiten);
    const bg = binnen.findIndex((e) => e.id === t.huis.beneden);
    return bg < 0 ? binnen : binnen.slice(0, bg + 1);
  };

  /** Het huis van opzij, zo groot als de tekening: de etages, het dak met zijn goot en nok, en wat eronder zit. */
  function dakDoorsnede(t, B, H) {
    const m = t.dakMaat();
    const wand = B >= 600;
    const goot = Math.max(...m.goot);
    const vliering = t.huis.onderDak.soort === 'vliering';
    const rand = wand ? 3.2 : 2.4;
    const k = Math.min((B - 40) / (m.lc + 2 * rand), (H - 90) / (m.nok + 0.8));
    const x0 = (B - m.lc * k) / 2;
    const y0 = Math.min(H - 40, (H + m.nok * k) / 2 + 10);
    const X = (c) => (x0 + c * k).toFixed(1);
    const Y = (z) => (y0 - z * k).toFixed(1);
    const tekst = (c, z, x, { kleur = '#eef3f7', fs = wand ? 15 : 12, anker = 'middle' } = {}) => `<text x="${X(c)}" y="${Y(z)}" text-anchor="${anker}" ${FONT} font-size="${fs}" font-weight="700" fill="${kleur}">${esc(x)}</text>`;
    let s = `<defs><pattern id="ht-vliering" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="rgb(160 170 180 / 0.16)"/><line x1="0" y1="0" x2="0" y2="9" stroke="rgb(201 211 220 / 0.4)" stroke-width="2"/></pattern></defs>`;
    s += `<line x1="${X(-rand)}" x2="${X(m.lc + rand)}" y1="${Y(0)}" y2="${Y(0)}" stroke="#3f7d55" stroke-width="5" stroke-linecap="round"/>`;
    // Elke etage tot de vloer erboven, de bovenste tot zijn plafond. Aan de lage kant van een scheef dak loopt de muur tot de goot.
    const lijst = bovenGronds(t);
    const plafond = lijst.length ? Math.min(goot, t.vloerHoogte(lijst[0].id) + (lijst[0].hoogte ?? 2.8)) : goot;
    s += `<path d="M${X(0)} ${Y(0)}V${Y(m.goot[0])}L${X(m.naar[0])} ${Y(m.nok)}L${X(m.lc)} ${Y(m.goot[1])}V${Y(0)}Z" fill="rgb(120 190 255 / 0.12)"/>`;
    /*
     * Hoe ver iets op hoogte `z` onder het dak loopt: van muur tot muur, of aan de kant van een lagere goot tot het dak.
     * Zo steekt een plafond, een vloer of de vliering nooit door een scheef dak.
     */
    const onderDak = (z) => {
      const [van, tot] = [0, 1].map((i) => (m.goot[i] >= z ? 0 : Math.min(m.naar[i], (m.naar[i] * (z - m.goot[i])) / Math.max(0.01, m.nok - m.goot[i]))));
      return [van, m.lc - tot];
    };
    const [p0, p1] = onderDak(plafond);
    const hoek = (i, c) => (m.goot[i] > plafond ? `L${X(c)} ${Y(m.goot[i])}` : '');
    if (vliering) s += `<path class="ht-vlieringvak" d="M${X(p0)} ${Y(plafond)}${hoek(0, 0)}L${X(m.naar[0])} ${Y(m.nok)}${hoek(1, m.lc)}L${X(p1)} ${Y(plafond)}Z" fill="url(#ht-vliering)"/>`;
    const onder0 = t.vloerHoogte(lijst.at(-1)?.id);
    lijst.forEach((e, i) => {
      const z = t.vloerHoogte(e.id) - onder0;
      const top = i === 0 ? plafond : t.vloerHoogte(lijst[i - 1].id) - onder0;
      const [van, tot] = onderDak(top);
      s += `<line class="ht-plafond" x1="${X(van)}" x2="${X(tot)}" y1="${Y(top)}" y2="${Y(top)}" stroke="#eef3f7" stroke-width="4"/>`;
      s += tekst(m.lc / 2, (z + top) / 2 + 0.05, e.kort ?? e.naam) + tekst(m.lc / 2, (z + top) / 2 - 0.5, T('ht.stapel.hoog', { maat: nl(Math.round((top - z) * 10) / 10) }), { kleur: 'rgb(255 255 255 / 0.55)', fs: wand ? 13 : 10 });
    });
    s += `<path d="M${X(0)} ${Y(m.goot[0])}V${Y(0)}M${X(m.lc)} ${Y(m.goot[1])}V${Y(0)}" stroke="#eef3f7" stroke-width="4"/>`;
    s += `<path d="M${X(-0.4)} ${Y(m.goot[0] - 0.15)}L${X(m.naar[0])} ${Y(m.nok)}L${X(m.lc + 0.4)} ${Y(m.goot[1] - 0.15)}" fill="none" stroke="#e8836b" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (vliering) {
      const hoog = (m.nok - plafond) * k;
      if (hoog > 46) s += tekst(m.naar[0], plafond + (m.nok - plafond) * 0.4, T('ht.od.vliering'), { fs: wand ? 14 : 11 });
      if (hoog > 70) s += tekst(m.naar[0], plafond + 0.28, T('ht.od.inNok', { maat: nl(t.huis.onderDak.hoogteM) }), { kleur: 'rgb(255 255 255 / 0.6)', fs: wand ? 12 : 9 });
      if (t.huis.onderDak.luik) s += `<rect x="${X(m.lc * 0.7)}" y="${(Number(Y(plafond)) - 3).toFixed(1)}" width="${(0.8 * k).toFixed(1)}" height="6" rx="2" fill="#ffd27f"/>` + tekst(m.lc * 0.7 + 0.4, plafond - 0.45, T('ht.od.luikKlein'), { kleur: '#ffd27f', fs: wand ? 12 : 9 });
    }
    const maat = (z, x) => `<line x1="${X(-1.2)}" x2="${X(-0.5)}" y1="${Y(z)}" y2="${Y(z)}" stroke="rgb(255 255 255 / 0.45)" stroke-width="1.5"/>` + tekst(-1.35, z - 0.1, x, { kleur: 'rgb(255 255 255 / 0.65)', fs: wand ? 13 : 10, anker: 'end' });
    const nok = `${T('ht.dakkapel.nok')} ${nl(m.nok)} m`;
    // Op de telefoon is links geen plek voor de nok: dan erboven.
    return s + maat(m.goot[0], `${nl(m.goot[0])} m`) + (wand ? maat(m.nok, nok) : tekst(m.naar[0], m.nok + 0.35, nok, { kleur: 'rgb(255 255 255 / 0.65)', fs: 10 }));
  }

  /** Een klein huis van opzij per keuze. */
  function onderDakMini(soort) {
    const blauw = 'rgb(111 211 255 / 0.3)';
    const nok = { zolder: 4, vliering: 9, dicht: 14 }[soort];
    const dak = { zolder: `fill="${blauw}" stroke="#6fd3ff"`, vliering: 'fill="rgb(160 170 180 / 0.35)" stroke="#c9d3dc"', dicht: 'fill="none" stroke="#c9d3dc"' }[soort];
    return `<svg viewBox="0 0 64 38" width="64" height="38" aria-hidden="true"><path d="M12 34V20H52V34" fill="${blauw}" stroke="rgb(255 255 255 / 0.4)" stroke-width="1.5"/><line x1="12" x2="52" y1="27" y2="27" stroke="rgb(255 255 255 / 0.4)"/><path d="M10 20L32 ${nok}L54 20Z" ${dak} stroke-width="1.6" stroke-linejoin="round"/>${soort === 'zolder' ? '<rect x="27" y="12" width="10" height="5" rx="1" fill="#6fd3ff" opacity="0.7"/>' : '<line x1="14" x2="50" y1="20" y2="20" stroke="#eef3f7" stroke-width="2"/>'}<line x1="2" x2="62" y1="35" y2="35" stroke="rgb(110 231 183 / 0.5)" stroke-width="1.5"/></svg>`;
  }
  /**
   * Het Standaardhuis op de tab Huis (schets G): wat voor huis, het dak, en wat rond het huis staat.
   * Geen kaart en geen maten: Thuis tekent het huis zoals het bij de soort woning past.
   */
  function standaardBlad(t, ix) {
    const w = t.huis.woning;
    const wd = global.woningDeel;
    const knop = (actie, waarde, tekst, aan) => `<button type="button" class="ht-klein${aan ? ' aan' : ''}" data-ht="ix" data-actie="${actie}" data-waarde="${esc(waarde)}" aria-pressed="${aan}">${esc(tekst)}</button>`;
    let s = `<header><h3>${esc(T('jehuis.huisTab'))}</h3><span>${esc(T('ht.manier.standaard'))}</span></header>`;
    if (w && wd) {
      s += `<h4>${esc(T('ht.vorm.woning'))}</h4><div class="wn-soorten drie">${wd.SOORTEN.map((x) => `<button type="button" class="wn-soort${x === w.soort ? ' aan' : ''}" data-ht="woning" data-woning="${x}" aria-pressed="${x === w.soort}">${wd.mini(x)}<b>${esc(T(`wn.soort.${x}`))}</b></button>`).join('')}</div>`;
      if (w.soort !== 'vrijstaand') {
        const kanten = (w.buren ?? []).map((k) => T(`wn.kantKlein.${k}`)).join(', ');
        const tegen = kanten ? kanten.charAt(0).toUpperCase() + kanten.slice(1) : T('wn.tegenGeen');
        s += rij({ ik: 'thuis', titel: T(w.soort === 'appartement' ? 'jehuis.voor.flat' : 'wn.tegen'), zin: w.soort === 'appartement' ? [wd.vloer(wd.flatVan(w).verdieping, true), kanten].filter(Boolean).join(' · ') : tegen, rechts: T('ht.dakkapel.wijzig'), data: 'data-ht="wn-open"' });
      }
    }
    // Het dak: zadeldak of plat; onder een zadeldak een zolder, een vliering of niets.
    const od = t.huis.onderDak?.soort;
    if (ix && od && (!wd || wd.eigenDak(w))) {
      const plat = od === 'plat';
      s += `<h4>${esc(T('jehuis.dak'))}</h4><div class="ht-twee twee">${knop('onderdak', ix.zolderErbij ? 'dicht' : 'zolder', T('daken.dakvorm.zadel'), !plat)}${knop('onderdak', 'geen', T('ht.od.plat'), plat)}</div>`;
      if (!plat) s += `<h4>${esc(T('ht.od.kop'))}</h4><div class="ht-twee drie">${['zolder', 'vliering', 'dicht'].map((x) => knop('onderdak', x, T(`ht.od.${x}`), od === x)).join('')}</div>`;
    }
    if (ix) s += `<h4>${esc(T('ht.buiten.rond'))}</h4><div class="ht-twee drie">${ix.rond.map((r) => knop('rond', r.w, r.naam, r.aan)).join('')}</div>`;
    return `${s}<p class="ht-voet">${esc(T('ht.manier.standaardVoet'))}</p>`;
  }
  /** De drie keuzes met wat erbij hoort, boven in het blad van het dak. */
  function onderDakDeel(t, ix) {
    const od = t.huis.onderDak;
    if (!od || !ix || !t.dakMaat()) return '';
    const kies = (id, label, opties, nu) => `<h4>${esc(label)}</h4><select class="ht-naam" data-ht-ix="${id}" aria-label="${esc(label)}">${opties.map(([w, naam]) => `<option value="${esc(w)}"${nu === w ? ' selected' : ''}>${esc(naam)}</option>`).join('')}</select>`;
    let s = `<h4>${esc(T('ht.od.kop'))}</h4><div class="wn-breed"><div class="wn-soorten">${['zolder', 'vliering', 'dicht'].map((x) => `<button type="button" class="wn-soort${od.soort === x ? ' aan' : ''}" data-ht="ix" data-actie="onderdak" data-waarde="${x}" aria-pressed="${od.soort === x}">${onderDakMini(x)}<b>${esc(T(`ht.od.${x}`))}</b></button>`).join('')}</div></div>`;
    const top = bovenGronds(t)[0];
    if (od.soort === 'zolder' && ix.zolderErbij) s += kies('onderdak-etage', T('ht.od.etage'), [[top.id, top.naam], ['+', T('ht.od.erbij')]], top.id);
    if (od.soort === 'vliering') {
      const stap = (d, teken, label) => `<button type="button" data-ht="ix" data-actie="vliering-hoogte" data-waarde="${d}" aria-label="${esc(label)}">${teken}</button>`;
      s += od.gemeten
        ? rij({ ik: 'dak', titel: T('ht.od.hoogte'), zin: T('ht.afdak.vanKaart'), rechts: `${nl(od.hoogteM)} m`, data: 'disabled' })
        : `<div class="ht-stapper"><span>${esc(T('ht.od.hoogte'))}</span>${stap(-0.1, '−', T('hand.lager'))}<b>${nl(od.hoogteM)} m</b>${stap(0.1, '+', T('hand.hoger'))}</div>`;
      s += kies('vliering-luik', T('ht.od.luik'), [['', T('ht.od.luikNiet')], ...t.huis.kamers.filter((x) => x.etage === top?.id).map((x) => [x.id, x.naam])], od.luik ?? '');
      for (const a of t.st.apparaten.filter((x) => x.vliering)) s += rij({ ik: APP_ICOON[a.soort] ?? a.soort ?? 'apparaat', titel: a.naam, zin: T('ht.od.op'), rechts: '›', data: `data-ht="naar-app" data-app="${esc(a.id)}"` });
    }
    return od.soort === 'plat' ? s : `${s}<p class="ht-zin">${esc(T(`ht.od.zin.${od.soort}`, { etage: top?.naam ?? '' }))}</p>`;
  }

  /** De naam van een kant: voor en achter als de nok langs de straat loopt, anders links en rechts. */
  const kantNaam = (t, kant) => {
    const m = t.dakMaat();
    return m?.langs ? [T(kant === 0 ? 'ht.dakkapel.links' : 'ht.dakkapel.rechts'), ''] : [T(kant === 0 ? 'ht.dakkapel.voor' : 'ht.dakkapel.achter'), ''];
  };
  const etageNaam = (t, id) => {
    const e = t.huis.etages.find((x) => x.id === id);
    return e?.kort ?? e?.naam ?? id;
  };
  /*
   * Je huis › Dak (stap 4 punt 3, schets Wand-Huis-Dakkapel): het dak (de vorm
   * en de nok, eerst bij Vorm), een dakkapel erbij met de kant en de etage, of
   * een gekozen dakkapel met zijn maten.
   */
  function dakBlad(t, ix) {
    const st = t.st;
    const m = t.dakMaat();
    const b = t.hoofdBlok();
    const stap = (wat, titel, waarde, i) => `<div class="ht-stapper"><span>${esc(titel)}</span><button type="button" data-ht="kapel-anders" data-i="${i}" data-wat="${wat}" data-d="-0.1" aria-label="${esc(T('ht.gebouw.kleiner'))}">−</button><b>${esc(waarde)}</b><button type="button" data-ht="kapel-anders" data-i="${i}" data-wat="${wat}" data-d="0.1" aria-label="${esc(T('ht.gebouw.groter'))}">+</button></div>`;
    if (st.kapelErbij && m) {
      const keus = st.kapelErbij;
      const kantKnop = (kant) => {
        const [naam, zin] = kantNaam(t, kant);
        return `<button type="button" class="ht-kant${keus.kant === kant ? ' aan' : ''}" data-ht="kapel-keus" data-wat="kant" data-waarde="${kant}" aria-pressed="${keus.kant === kant}">${doorsnede(t, kant, keus.etage, [118, 64])}<b>${esc(naam)}</b><small>${esc(zin)}</small></button>`;
      };
      const etages = t.kapelEtages();
      return `<header><h3>${esc(T('ht.dakkapel.erbij'))}</h3><span>${esc(etageNaam(t, keus.etage))}</span></header>
        <p class="ht-zin">${esc(T('ht.dakkapel.erbijUitleg'))}</p>
        <h4>${esc(T('ht.dakkapel.welkeKant'))}</h4>
        <div class="ht-kanten">${kantKnop(0)}${kantKnop(1)}</div>
        ${etages.length > 1 ? `<h4>${esc(T('ht.dakkapel.welkeEtage'))}</h4><div class="ht-twee twee">${etages.map((id) => `<button type="button" class="ht-klein${keus.etage === id ? ' aan' : ''}" data-ht="kapel-keus" data-wat="etage" data-waarde="${esc(id)}" aria-pressed="${keus.etage === id}">${esc(etageNaam(t, id))}</button>`).join('')}</div>` : ''}
        <div class="ht-knoppen"><button type="button" class="knop" data-ht="kapel-niet">${esc(T('indeling.annuleren'))}</button><button type="button" class="knop knop-licht" data-ht="kapel-zet">${esc(T('ht.dakkapel.zet'))}</button></div>`;
    }
    const deel = st.kies?.soort === 'blok' ? (t.huis.bronnen?.[st.bron]?.blokken ?? []).find((q) => q.id === st.kies.id) : null;
    if (deel) return deelDakBlad(t, deel);
    const kk = st.kies?.soort === 'kapel' ? st.kapellen[st.kies.i] : null;
    if (kk && m) {
      const i = st.kies.i;
      const uitKaart = b?.kapelBron === 'kaart';
      const [kant, kantZin] = kantNaam(t, kk.kant);
      const etage = kk.etage ?? t.dakEtage();
      return `<header><h3>${esc(T('ht.dakkapel.naam'))}</h3><span>${nl(kk.tot - kk.van)} × ${nl(kk.diep)} m</span></header>
        <div class="ht-door">${doorsnede(t, kk.kant, etage, [268, 118])}</div>
        <p class="ht-zin">${esc(T(uitKaart ? 'ht.dakkapel.kaartZin' : 'ht.dakkapel.eigenZin'))}</p>
        ${rij({ ik: 'dak', titel: kant, zin: kantZin, rechts: T('ht.dakkapel.andere'), data: `data-ht="kapel-anders" data-i="${i}" data-wat="kant"` })}
        ${t.kapelEtages().length > 1 ? rij({ ik: 'etages', titel: etageNaam(t, etage), zin: T('ht.dakkapel.etageZin'), rechts: T('ht.dakkapel.wijzig'), data: `data-ht="kapel-anders" data-i="${i}" data-wat="etage"` }) : ''}
        ${stap('breed', T('ht.gebouw.breed'), `${nl(kk.tot - kk.van)} m`, i)}
        ${stap('diep', T('ht.gebouw.diep'), `${nl(kk.diep)} m`, i)}
        ${rij({ ik: 'kruis', titel: T('w.weghalen'), zin: uitKaart ? T('ht.dakkapel.wegKaart') : '', data: `data-ht="kapel-weg" data-i="${i}"` })}`;
    }
    const naam = b ? T(`daken.dakvorm.${b.dak ?? 'zadel'}`) : '';
    const etage = t.huis.etages.find((e) => e.id === st.etage);
    const onder = t.kapelEtages().includes(st.etage);
    return `<header><h3>${esc(T('ht.dak.kop'))}</h3><span>${esc(b?.nok ? `${naam.toLowerCase()} · ${T('ht.dakkapel.nok')} ${nl(b.nok)} m` : naam)}</span></header>
      ${onderDakDeel(t, ix)}
      ${!m ? `<p class="ht-zin">${esc(T('ht.dakkapel.plat'))}</p>` : metDoorsnede(t) ? '' : `<p class="ht-zin">${esc(onder ? T('ht.dakkapel.zin', { etage: (etage?.kort ?? etage?.naam ?? '').toLowerCase() }) : T('ht.dakkapel.geenEtage'))}</p>`}
      ${st.gebouwBezig ? `<p class="ht-zin">${esc(T('ht.gebouw.bezig'))}</p>` : dakDeel(t, b)}
      ${m && t.huis.onderDak?.soort !== 'dicht' && t.kapelEtages().length ? rij({ ik: 'dak', titel: T('ht.dakkapel.erbij'), rechts: '+', data: 'data-ht="kapel-erbij"' }) : ''}
      ${t.gebouw && !st.gebouwBezig ? delenRijen(t) : ''}`;
  }

  /** Het blad rechts (wand) of onder (telefoon): wat je hier kunt, in regels. */
  const metOpeningenVan = (t) => !!t.metOpeningen;
  /** Wat er op een etage getekend staat (stap 1): de ruimtes, de deuren en ramen, en de plekken van apparaten. */
  function getekendOp(t, etage) {
    const v = t.st.vloeren[etage];
    if (!v) return { ruimtes: 0, openingen: 0, plekken: 0 };
    const ruimtes = new Set(v.cel.filter((c) => c > 0 && v.ruimtes[c])).size;
    return { ruimtes, openingen: (v.openingen ?? []).length, plekken: t.st.apparaten.filter((a) => a.plek?.etage === etage).length };
  }
  /**
   * Stap 1: wie een andere bron kiest, ziet eerst wat er bewaard blijft. De tekening van nu blijft bij deze bron,
   * ook na een herstart; terug kan altijd. Kamers, klimaat, panelen en metingen veranderen niet.
   */
  function bronZeker(t) {
    const z = t.st.zeker;
    const naar = typeof z === 'string' && z.startsWith('bron:') ? z.slice(5) : null;
    const b = naar ? t.huis.bronnen?.[naar] : null;
    if (!b || naar === t.st.bron) return '';
    const nu = t.huis.bronnen?.[t.st.bron]?.naam ?? '';
    const wat = watGetekend(alleGetekend(t));
    return `<div class="ht-zeker"><p class="ht-zin"><b>${esc(T('ht.bron.zeker', { naam: b.naam }))}</b></p>
      <p class="ht-zin">${esc(wat ? T('ht.bron.zekerBlijft', { bron: nu, wat }) : T('ht.bron.zekerLeeg', { bron: nu }))}</p>
      <p class="ht-voet">${esc(T('ht.bron.zekerNiet'))}</p>
      <div class="ht-knoppen"><button type="button" class="knop" data-ht="kamer-zeker" data-kamer="">${esc(T('indeling.annuleren'))}</button><button type="button" class="knop knop-licht" data-ht="bron-ja" data-bron="${esc(naar)}">${esc(T('ht.bron.wissel'))}</button></div></div>`;
  }
  /** Een opsomming van wat er getekend staat, in de taal van nu; leeg als er niets staat. */
  function watGetekend(n) {
    const delen = [n.ruimtes ? T('ht.weg.ruimtes', { n: n.ruimtes }) : '', n.openingen ? T('ht.weg.deuren', { n: n.openingen }) : '', n.plekken ? T('ht.weg.plekken', { n: n.plekken }) : ''].filter(Boolean);
    return delen.length > 1 ? `${delen.slice(0, -1).join(', ')} ${T('wn.en')} ${delen.at(-1)}` : (delen[0] ?? '');
  }
  /** Alles wat er in het huis getekend staat, op elke etage en buiten. */
  function alleGetekend(t) {
    const som = { ruimtes: 0, openingen: 0, plekken: 0 };
    for (const e of t.huis.etages) {
      const n = getekendOp(t, e.id);
      som.ruimtes += n.ruimtes;
      som.openingen += n.openingen;
      som.plekken += n.plekken;
    }
    return som;
  }
  /*
   * De bladen van de indeling (stap 3, 17 november 2026, schets Wand-Huis-Aanvulling): wat eerst alleen
   * bij Kamers en indeling kon. De pagina geeft de gegevens en bewaart; hier alleen hoe het eruitziet.
   */
  /** De getekende ruimtes met alleen een eigen naam (een hal, een toilet): ook kamers, al kent Home Assistant ze niet. */
  const eigenKamers = (t, etage) => Object.values(t.st.vloeren[etage]?.ruimtes ?? {}).filter((r) => r.naam && !r.kamer).length;
  function indelingBlad(t, blad, ix, etage, hier) {
    const knop = (actie, waarde, tekst, aan, uit) => `<button type="button" class="ht-klein${aan ? ' aan' : ''}" data-ht="ix" data-actie="${actie}" data-waarde="${esc(waarde)}"${uit ? ' disabled' : ''}>${esc(tekst)}</button>`;
    if (blad === 'etage') {
      const e = ix.etage;
      let s = `<header><h3>${esc(etage.naam)}</h3><span>${esc(T('ht.kamers', { n: hier.length + eigenKamers(t, etage.id) }))}</span></header>
        <h4>${esc(T('w.naam'))}</h4><input class="ht-naam" data-ht-ix="etage-naam" value="${esc(etage.naam)}" maxlength="40" aria-label="${esc(T('w.naam'))}">
        ${t.huis.onderDak && etage.id === bovenGronds(t)[0]?.id && global.woningDeel?.eigenDak(t.huis.woning) !== false ? rij({ ik: 'dak', titel: T('ht.od.kop'), zin: T(`ht.od.${t.huis.onderDak.soort}`), rechts: '›', data: 'data-ht="naar-dak"' }) : ''}
        <h4>${esc(T('ht.etage.volgorde'))}</h4><div class="ht-twee twee">${knop('schuif', '-1', T('hand.hoger'), false, !e.kanHoger)}${knop('schuif', '1', T('hand.lager'), false, !e.kanLager)}</div>
        <div class="ht-stapper"><span>${esc(T('ht.hoogte'))}</span><button type="button" data-ht="ix" data-actie="etage-hoogte" data-waarde="-0.1" aria-label="${esc(T('hand.lager'))}">−</button><b>${nl(etage.hoogte ?? 2.7)} m</b><button type="button" data-ht="ix" data-actie="etage-hoogte" data-waarde="0.1" aria-label="${esc(T('hand.hoger'))}">+</button></div>
        <p class="ht-voet">${esc(T(etage.eigenHoogte ? 'ht.etage.hoogteEigen' : 'ht.etage.hoogteGeschat'))}</p>`;
      if (ix.nieuweEtages.length) s += `<h4>${esc(T('ht.etage.erbij'))}</h4>${ix.nieuweEtages.map(([id, naam]) => rij({ ik: id === 'kelder' ? 'kelder' : 'etages', titel: naam, rechts: '+', data: `data-ht="ix" data-actie="etage-erbij" data-waarde="${esc(id)}"` })).join('')}`;
      // Stap 1: eerst zien wat er uit de tekening gaat; de dienst bewaart vooraf een versie.
      if (e.kanWeg && t.st.zeker === `etage:${etage.id}`) {
        const wat = watGetekend(getekendOp(t, etage.id));
        return `${s}<div class="ht-onder"><p class="ht-zin"><b>${esc(T('ht.etage.zeker', { naam: etage.naam }))}</b></p>
          <p class="ht-zin">${esc(wat ? T('ht.etage.zekerWeg', { wat }) : T('ht.etage.leeg'))}</p>
          <p class="ht-voet">${esc(T('ht.etage.zekerBlijft'))}</p>
          <div class="ht-knoppen"><button type="button" class="knop" data-ht="kamer-zeker" data-kamer="">${esc(T('indeling.annuleren'))}</button><button type="button" class="knop knop-licht" data-ht="ix" data-actie="etage-weg" data-waarde="">${esc(T('w.weghalen'))}</button></div></div>`;
      }
      s += `<div class="ht-onder">${e.kanWeg ? rij({ ik: 'kruis', kleur: 'var(--gloed)', titel: T('ht.etage.weg'), data: `data-ht="kamer-zeker" data-kamer="etage:${esc(etage.id)}"` }) : ''}${rij({ ik: 'terug', titel: T('algemeen.klaar'), zin: '', data: 'data-ht="blad" data-blad=""' })}</div>`;
      return s;
    }
    if (blad === 'buiten') {
      let s = `<header><h3>${esc(T('ht.buiten.kop'))}</h3><span>${esc(T('ht.buiten.span'))}</span></header><h4>${esc(T('ht.buiten.rond'))}</h4>`;
      // Knoppen in twee kolommen, aan of uit: als regels liep het blad op de wand onder de rand (de wand schuift nooit).
      s += `<div class="ht-twee twee">${ix.rond.map((r) => `<button type="button" class="ht-klein${r.aan ? ' aan' : ''}" data-ht="ix" data-actie="rond" data-waarde="${esc(r.w)}" aria-pressed="${r.aan}">${esc(r.naam)}</button>`).join('')}</div>`;
      if (ix.huisje) s += `<h4>${esc(T('ht.buiten.tuin'))}</h4><div class="ht-twee">${ix.huisje.opties.map(([w, naam]) => knop('huisje', w, naam, ix.huisje.nu === w)).join('')}</div>`;
      if (ix.accu) s += `<h4>${esc(T('ht.buiten.accu', { naam: ix.accu.naam }))}</h4><select class="ht-naam" data-ht-ix="accu" aria-label="${esc(T('ht.buiten.accu', { naam: ix.accu.naam }))}">${ix.accu.opties.map(([w, naam]) => `<option value="${esc(w)}"${ix.accu.nu === w ? ' selected' : ''}>${esc(naam)}</option>`).join('')}</select>`;
      return s;
    }
    if (blad === 'kamers') return kamersBlad(t, etage, hier);
    if (blad.startsWith('kamer:')) return kamerBlad(t, blad.slice(6), ix);
    // Verborgen: om terug te halen.
    const lijst = t.huis.verborgenLijst ?? [];
    return `<header><h3>${esc(T('toev.verborgen'))}${window.hulp?.vraag('verbergen') ?? ''}</h3><span>${esc(T('ht.apparaten', { n: lijst.length }))}</span></header>
      <p class="ht-zin">${esc(T(lijst.length ? 'ht.verborgen.zin' : 'ht.verborgen.leeg'))}</p>
      ${lijst.map((a) => rij({ ik: APP_ICOON[a.soort] ?? a.soort ?? 'apparaat', titel: a.naam, rechts: T('toev.terughalen'), data: `data-ht="ix" data-actie="terug" data-waarde="${esc(a.id)}"` })).join('')}
      <div class="ht-onder">${rij({ ik: 'terug', titel: T('ht.verborgen.naarApparaten'), zin: '', data: 'data-ht="blad" data-blad=""' })}</div>`;
  }
  /*
   * De kamers en Home Assistant (besluit 362, schets Wand-Huis-KamersHA): de kamers van deze etage om te
   * openen, wat er in Home Assistant nog meer is, en wat verborgen is. Een eigen blad, want de wand schuift niet.
   */
  function kamersBlad(t, etage, hier) {
    const ha = t.huis.kamersHa ?? {};
    const ook = (ha.ook ?? []).filter((g) => !g.leeg);
    // Een gebied zonder apparaten (nieuw in Home Assistant): alleen op zijn eigen etage, anders is de lijst te lang.
    const leeg = (ha.ook ?? []).filter((g) => g.leeg && g.etage === etage.id);
    const weg = ha.verborgen ?? [];
    let s = `<header><h3>${esc(T('ht.kb.kop'))}</h3><span>${esc(etage.kort ?? etage.naam)}</span></header>`;
    // Twee kolommen: met regels liep het blad op de wand onder de rand.
    const vak = (naam, data, label = naam) => `<button type="button" class="ht-klein" ${data} aria-label="${esc(label)}">${esc(naam)}</button>`;
    const kamers = hier.filter((k) => !k.deelVan);
    if (kamers.length) s += `<div class="ht-twee twee">${kamers.map((k) => vak(k.naam, `data-ht="blad" data-blad="kamer:${esc(k.id)}"`)).join('')}</div>`;
    for (const [kop, lijst] of [['ht.kb.ook', ook], ['ht.uitHa.leeg', leeg]]) if (lijst.length) s += `<h4>${esc(T(kop))}</h4><div class="ht-twee twee">${lijst.map((g) => vak(`+ ${g.naam}`, `data-ht="ix" data-actie="kamer-toevoegen" data-waarde="${esc(g.id)}"`, `${T('w.toevoegen')}: ${g.naam}`)).join('')}</div>`;
    if (weg.length) s += `<h4>${esc(T('toev.verborgen'))}</h4>${weg.map((k) => rij({ ik: k.soort ?? 'kamer', titel: k.naam, zin: T('w.apparaten', { n: k.apparaten }), rechts: T('toev.terughalen'), data: `data-ht="ix" data-actie="kamer-terughalen" data-waarde="${esc(k.id)}"` })).join('')}`;
    return `${s}<div class="ht-onder">${rij({ ik: 'terug', titel: T('ht.kb.terug'), zin: '', data: 'data-ht="blad" data-blad=""' })}</div>`;
  }
  /**
   * Wat een vak nog meer kan zijn uit Home Assistant: een gebied dat nog geen kamer is, en binnen ook een kamer die daar
   * bij Buiten staat maar geen tuin of oprit is, zoals een salon met een eigen buitendeur. Kiezen maakt er een kamer op
   * deze etage van, of verhuist hem, met zijn apparaten. In Home Assistant verandert niets.
   */
  function uitHa(t, etage) {
    const overal = new Set(Object.values(t.st.vloeren).flatMap((vl) => Object.values(vl.ruimtes).map((r) => r.kamer).filter(Boolean)));
    const ook = t.huis.kamersHa?.ook ?? [];
    const gebied = (g) => ({ naam: g.naam, leeg: !!g.leeg, actie: 'vak-gebied', waarde: g.id });
    const kamer = (k) => ({ naam: k.naam, actie: 'vak-verhuis', waarde: k.id });
    return {
      hier: ook.filter((g) => g.etage === etage.id).map(gebied),
      buiten: etage.buiten ? [] : [...t.huis.kamers.filter((k) => k.overal && !overal.has(k.id)).map(kamer), ...ook.filter((g) => g.overal).map(gebied)],
      // Een getypte naam: ook een gebied dat in Home Assistant op een andere etage staat.
      naam(tekst) {
        const zelfde = (x) => x.naam.trim().toLowerCase() === tekst.trim().toLowerCase();
        const k = t.huis.kamers.find((x) => !x.deelVan && !t.vast?.includes(x.id) && zelfde(x) && !overal.has(x.id));
        const g = k ? null : ook.find(zelfde);
        return k ? kamer(k) : g ? gebied(g) : null;
      },
    };
  }
  /**
   * Wat een los gebouw op het erf in Home Assistant is: een ruimte die daar bij Buiten staat en nog nergens getekend is,
   * zonder de tuin en de oprit. `sleutel` gaat mee naar `erf-kamer`; `wordt` is het soort gebouw dat bij de naam past.
   */
  function erfNamen(t) {
    const { gebouwSoortUitNaam } = global.htVloer;
    const er = new Set(Object.values(t.st.vloeren).flatMap((vl) => Object.values(vl.ruimtes).map((r) => r.kamer).filter(Boolean)));
    const buiten = (x) => x.etage === 'buiten' && (x.overal || gebouwSoortUitNaam(x.naam) !== 'uitbouw');
    const wordt = (naam) => ({ uitbouw: 'anders', serre: 'anders' })[gebouwSoortUitNaam(naam)] ?? gebouwSoortUitNaam(naam);
    return [
      ...t.huis.kamers.filter((k) => buiten(k) && !k.deelVan && !k.gebouw && !k.kap && !er.has(k.id)).map((k) => ({ sleutel: `kamer:${k.id}`, naam: k.naam, wordt: wordt(k.naam) })),
      ...(t.huis.kamersHa?.ook ?? []).filter(buiten).map((g) => ({ sleutel: `gebied:${g.id}`, naam: g.naam, wordt: wordt(g.naam) })),
    ];
  }
  /** Eén kamer: de soort en de naam, op welke etage hij staat, en verbergen of weghalen. `plek`: hij wacht op een vak. */
  function kamerBlad(t, id, ix, plek = false) {
    const k = t.kamers[id];
    if (!k) return kamersBlad(t, t.huis.etages.find((e) => e.id === t.st.etage), t.huis.kamers.filter((x) => x.etage === t.st.etage && !t.vast?.includes(x.id)));
    const buiten = k.etage === 'buiten';
    const vast = (t.huis.kamersHa?.verwarming ?? []).includes(id);
    const kop = `<header><h3>${esc(k.naam)}</h3>${k.nieuw ? `<span>${esc(T('ht.kb.nieuw'))}</span>` : ''}</header>${plek ? `<p class="ht-zin mist">${esc(T('ht.tikVak'))}</p>` : ''}`;
    const terug = rij({ ik: 'terug', titel: T('ht.kb.terug'), zin: '', data: plek ? `data-ht="kamer" data-kamer="${esc(id)}"` : 'data-ht="blad" data-blad="kamers"' });
    if (t.st.zeker === id) {
      return `${kop}<p class="ht-zin">${esc(T('ht.kb.zeker', { naam: k.naam }))}</p>
        <div class="ht-knoppen"><button type="button" class="knop" data-ht="kamer-zeker" data-kamer="">${esc(T('indeling.annuleren'))}</button><button type="button" class="knop knop-licht" data-ht="ix" data-actie="kamer-weghalen" data-waarde="${esc(id)}">${esc(T('w.weghalen'))}</button></div>`;
    }
    const etages = (ix.etages ?? []).filter(([e]) => !vast || e !== 'buiten');
    const kies = `<h4>${esc(T('w.etage'))}</h4><select class="ht-naam" data-ht-ix="kamer-etage" data-kamer="${esc(id)}" aria-label="${esc(T('w.etage'))}">${etages.map(([e, naam]) => `<option value="${esc(e)}"${k.etage === e ? ' selected' : ''}>${esc(naam)}</option>`).join('')}</select>`;
    const onder = vast
      ? `<p class="ht-voet">${esc(T('ht.kb.verwarming'))}</p>`
      : `${rij({ ik: 'verborgen', titel: T('toev.verbergen'), zin: T('ht.kb.verbergZin'), data: `data-ht="ix" data-actie="kamer-verbergen" data-waarde="${esc(id)}"` })}${rij({ ik: 'kruis', kleur: 'var(--gloed)', titel: T('ht.kb.weg'), zin: T('ht.kb.wegZin'), data: `data-ht="kamer-zeker" data-kamer="${esc(id)}"` })}`;
    const soorten = buiten && ix.buitenSoorten ? `<h4>${esc(T('ht.kb.plek'))}</h4><select class="ht-naam" data-ht-ix="buiten-soort" data-kamer="${esc(id)}" aria-label="${esc(T('ht.kb.plek'))}">${ix.buitenSoorten.map(([w, naam]) => `<option value="${esc(w)}"${k.soort === w ? ' selected' : ''}>${esc(naam)}</option>`).join('')}</select>` : '';
    return `${kop}${soorten}${kamerNaam(t, id, ix, !buiten)}${kies}<div class="ht-onder">${onder}${terug}</div>`;
  }
  /*
   * Een overkapping (besluit 362, schets Wand-Huis-KamersHA #overkapping): de vorm, tegen het huis of los, plat of
   * schuin, hoe hoog, en welke lampen eronder hangen.
   */
  const kapMini = (vorm) => {
    const dak = { overkapping: 'fill="rgb(111 211 255 / 0.45)" stroke="#6fd3ff"', veranda: 'fill="rgb(169 230 255 / 0.16)" stroke="#a9e6ff"', pergola: 'fill="none" stroke="#f7c98c"' }[vorm];
    const latten = vorm === 'overkapping' ? '' : [0.25, 0.5, 0.75].map((f) => `<line x1="${8 + 48 * f}" x2="${8 + 48 * f}" y1="${9 + 5 * f}" y2="${14 + 5 * f}" stroke="${vorm === 'veranda' ? '#a9e6ff' : '#f7c98c'}" stroke-width="1.6"/>`).join('');
    return `<svg viewBox="0 0 64 38" width="64" height="38" aria-hidden="true"><line x1="8" x2="8" y1="3" y2="34" stroke="rgb(255 255 255 / 0.45)" stroke-width="3"/><path d="M8 9L56 14V19L8 14Z" ${dak} stroke-width="1.5" stroke-linejoin="round"/>${latten}<line x1="53" x2="53" y1="18" y2="34" stroke="#eef3f7" stroke-width="2"/><line x1="2" x2="62" y1="35" y2="35" stroke="rgb(110 231 183 / 0.5)" stroke-width="1.5"/></svg>`;
  };
  function kapDeel(t, id) {
    const kap = t.kamers[id]?.kap;
    if (!kap) return '';
    const doe = (veld, w) => `data-ht="ix" data-actie="kap" data-waarde="${esc(`${id}|${veld}|${w}`)}"`;
    const twee = (kop, veld, opties, nu) => `<h4>${esc(kop)}</h4><div class="ht-twee twee">${opties.map(([w, naam]) => `<button type="button" class="ht-klein${nu === w ? ' aan' : ''}" ${doe(veld, w)} aria-pressed="${nu === w}">${esc(naam)}</button>`).join('')}</div>`;
    // Raakt het vak het huis niet, dan staat hij los, wat er ook gekozen is.
    const etage = t.huis.etages.find((e) => e.buiten);
    const waar = t.kamerPlek()[id];
    const g = waar && etage && t.st.etage === etage.id ? t.maten()[waar.id]?.r : null;
    const m = (c) => (c - MARGE) * CEL;
    const raakt = g ? kapKant({ x0: m(g.x0), x1: m(g.x1), y0: m(g.y0), y1: m(g.y1) }, kapDozen(etage.blokken), { ...kap, los: false }) != null : true;
    const lampen = t.st.apparaten.filter((a) => a.kamer === id && a.soort === 'licht').length;
    return `<div class="wn-breed"><div class="wn-soorten">${['overkapping', 'veranda', 'pergola'].map((x) => `<button type="button" class="wn-soort wn-kap${kap.vorm === x ? ' aan' : ''}" ${doe('vorm', x)} aria-pressed="${kap.vorm === x}">${kapMini(x)}<b>${esc(T(`ht.kap.${x}`))}</b></button>`).join('')}</div></div>
      ${twee(T('ht.kap.staat'), 'los', [['0', T('ht.kap.tegen')], ['1', T('ht.kap.los')]], kap.los ? '1' : '0')}${kap.los || raakt ? '' : `<p class="ht-zin mist">${esc(T('ht.kap.raaktNiet'))}</p>`}
      ${twee(T('jehuis.dak'), 'dak', [['plat', T('ht.kap.plat')], ['schuin', T('ht.kap.schuin')]], kap.dak)}
      <div class="ht-stapper"><span>${esc(T('ht.hoogte'))}</span><button type="button" ${doe('hoogteM', -0.1)} aria-label="${esc(T('hand.lager'))}">−</button><b>${nl(kap.hoogteM)} m</b><button type="button" ${doe('hoogteM', 0.1)} aria-label="${esc(T('hand.hoger'))}">+</button></div>
      ${rij({ ik: 'licht', kleur: APP_KLEUR.licht, titel: T('ht.kap.eronder'), zin: T('ht.kap.lampen', { n: lampen }), rechts: '›', data: 'data-ht="naar-apparaten"' })}`;
  }
  /** De soort (alleen binnen) en de naam in de app. */
  function kamerNaam(t, kamer, ix, soort) {
    const k = t.kamers[kamer];
    const s = soort ? `<h4>${esc(T('ht.kamer.soort'))}</h4><select class="ht-naam" data-ht-ix="kamer-soort" data-kamer="${esc(kamer)}" aria-label="${esc(T('ht.kamer.soort'))}"><option value="">${esc(T('inr.uitNaam'))}</option>${ix.soorten.map(([w, naam]) => `<option value="${esc(w)}"${k.soort === w ? ' selected' : ''}>${esc(naam)}</option>`).join('')}</select>` : '';
    return `${s}<h4>${esc(T('ht.kamer.naam'))}</h4><input class="ht-naam" data-ht-ix="kamer-naam" data-kamer="${esc(kamer)}" value="${esc(k.naam)}" maxlength="40" aria-label="${esc(T('ht.kamer.naam'))}">
      <p class="ht-voet">${esc(T('ht.kamer.naamZin'))}</p>`;
  }
  /** Of een kamer een plek heeft: een eigen vak, of een vak van een van zijn zones (`kamer~zone`, besluit 373). */
  const metVak = (waar, id) => !!waar[id] || Object.keys(waar).some((x) => x.startsWith(`${id}~`));
  /**
   * Een lampgroep (besluit 373, schets #lampgroep en #lamp): elke lamp heeft een eigen plek en een soort, voor de
   * tekening en Thuis. Aan en uit gaat altijd met de hele groep, zoals in Home Assistant; per lamp schakelen kan niet.
   */
  const LAMP_SOORTEN = ['plafonniere', 'spot', 'staand', 'wand'];
  /** Als één lamp of elke lamp apart (besluit 403, schets Wand-Huis-Sensoren #samen en #groep). */
  const MINI_SAMEN = '<svg viewBox="0 0 64 34" aria-hidden="true"><rect x="5" y="4" width="54" height="26" rx="3" fill="rgb(200 210 220 / 0.14)"/><circle cx="32" cy="17" r="9" fill="#0b1424" stroke="#f7b548" stroke-width="1.6"/><circle cx="29" cy="15" r="1.6" fill="#f7b548"/><circle cx="35" cy="15" r="1.6" fill="#f7b548"/><circle cx="32" cy="20" r="1.6" fill="#f7b548"/></svg>';
  const MINI_APART = '<svg viewBox="0 0 64 34" aria-hidden="true"><rect x="5" y="4" width="54" height="26" rx="3" fill="rgb(200 210 220 / 0.14)"/><rect x="11" y="9" width="42" height="16" rx="8" fill="none" stroke="#f7b548" stroke-width="1" stroke-dasharray="3 2"/><circle cx="19" cy="17" r="5.5" fill="#0b1424" stroke="#f7b548" stroke-width="1.5"/><circle cx="32" cy="17" r="5.5" fill="#0b1424" stroke="#f7b548" stroke-width="1.5"/><circle cx="45" cy="17" r="5.5" fill="#0b1424" stroke="#f7b548" stroke-width="1.5"/></svg>';
  function plaatsing(samen) {
    const knop = (w, plaatje, kop, zin) => `<button type="button" class="dr-soort${(w === 'samen') === samen ? ' aan' : ''}" data-ht="lamp-apart" data-w="${w}" aria-pressed="${(w === 'samen') === samen}">${plaatje}<b>${esc(T(kop))}</b><small>${esc(T(zin))}</small></button>`;
    return `<div class="dr-soorten twee">${knop('samen', MINI_SAMEN, 'ht.lamp.samen', 'ht.lamp.samenZin')}${knop('apart', MINI_APART, 'ht.lamp.apart', 'ht.lamp.apartZin')}</div>`;
  }
  function lampgroepBlad(t, kies, punten, ix) {
    const st = t.st;
    const groep = kies.groep ? st.apparaten.find((x) => x.id === kies.groep) : kies;
    const lampen = st.apparaten.filter((x) => x.groep === groep?.id);
    const plek = (a) => {
      const p = punten.find((x) => x.a.id === a.id);
      return p ? [t.zoneVan(p), t.plekNaam(p)].filter(Boolean).join(' · ') : (t.kamers[a.kamer]?.naam ?? T('ht.app.andereEtage'));
    };
    if (!kies.groep) {
      // Standaard als één lamp (besluit 403): het getal in de tekening zegt dat het een groep is.
      const samen = !kies.apart;
      const knop = (w) => `<button type="button" class="ht-klein${kies.lamp === w ? ' aan' : ''}" data-ht="lamp-soort" data-w="${w}" aria-pressed="${kies.lamp === w}">${esc(T(`ht.lamp.${w}`))}</button>`;
      const p = punten.find((x) => x.a.id === kies.id);
      let s = `<header><h3>${esc(kies.naam)}</h3><span>${esc(T('ht.lamp.groep', { n: lampen.length }))}</span></header>`;
      s += `<h4>${esc(T('ht.lamp.inTekening'))}</h4>${plaatsing(samen)}`;
      if (samen) {
        s += `<h4>${esc(T('ht.lamp.soort'))}</h4><div class="ht-twee twee">${LAMP_SOORTEN.map(knop).join('')}</div>`;
        s += rij({ ik: t.kamers[kies.kamer]?.soort ?? 'kamer', titel: T('w.kamer'), zin: t.kamers[kies.kamer]?.naam ?? T('ht.app.nietGekozen'), rechts: '›', data: `data-ht="app-waar" data-app="${esc(kies.id)}"` });
        s += rij({ ik: 'standaard', titel: T('ht.app.plek'), zin: p ? [t.zoneVan(p), t.plekNaam(p)].filter(Boolean).join(' · ') : T('ht.app.andereEtage'), rechts: p?.zelf ? T('ht.app.laatKiezen') : '', data: p?.zelf ? `data-ht="app-vrij" data-app="${esc(kies.id)}"` : 'disabled' });
      }
      s += `<h4>${esc(T(samen ? 'ht.lamp.erin' : 'tk.soort.licht'))}</h4>`;
      s += lampen.map((l) => (samen ? rij({ ik: 'licht', kleur: APP_KLEUR.licht, titel: l.naam, zin: l.lamp ? T(`ht.lamp.${l.lamp}`) : '', data: 'disabled' }) : rij({ ik: 'licht', kleur: APP_KLEUR.licht, titel: l.naam, zin: [l.lamp ? T(`ht.lamp.${l.lamp}`) : T('ht.lamp.geenSoort'), plek(l)].join(' · '), rechts: '›', data: `data-ht="app" data-app="${esc(l.id)}"` }))).join('');
      s += `<p class="ht-voet">${esc(T(samen ? 'ht.lamp.samenVoet' : 'ht.lamp.groepVoet'))}</p>`;
      s += rij({ ik: 'apparaat', titel: T('ht.app.openen'), rechts: '›', data: t.naar && kies.kamer ? `data-ht="openen" data-app="${esc(kies.id)}"` : 'disabled' });
      if (ix) s += `<div class="ht-onder">${rij({ ik: 'verborgen', titel: T('toev.verbergen'), zin: T('ht.app.verbergenZin'), data: `data-ht="ix" data-actie="verberg" data-waarde="${esc(kies.id)}"` })}</div>`;
      return s;
    }
    const knop = (w) => `<button type="button" class="ht-klein${kies.lamp === w ? ' aan' : ''}" data-ht="lamp-soort" data-w="${w}" aria-pressed="${kies.lamp === w}">${esc(T(`ht.lamp.${w}`))}</button>`;
    // Ook bij een lamp van de groep: terug naar één lamp met één tik (0.306.2); de groep zelf staat dan niet in de tekening.
    return `<header><h3>${esc(kies.naam)}</h3><span>${esc(T('ht.lamp.van', { naam: groep?.naam ?? '' }))}</span></header>
      ${groep ? `<h4>${esc(T('ht.lamp.inTekening'))}</h4>${plaatsing(false)}` : ''}
      <h4>${esc(T('ht.lamp.soort'))}</h4><div class="ht-twee twee">${LAMP_SOORTEN.map(knop).join('')}</div>
      ${rij({ ik: t.kamers[kies.kamer]?.soort ?? 'kamer', titel: T('w.kamer'), zin: t.kamers[kies.kamer]?.naam ?? T('ht.app.nietGekozen'), rechts: '›', data: `data-ht="app-waar" data-app="${esc(kies.id)}"` })}
      ${rij({ ik: 'standaard', titel: T('ht.app.plek'), zin: plek(kies), data: 'disabled' })}
      ${groep ? rij({ ik: 'licht', kleur: APP_KLEUR.licht, titel: groep.naam, zin: T('ht.lamp.groep', { n: lampen.length }), rechts: '›', data: `data-ht="app" data-app="${esc(groep.id)}"` }) : ''}
      <p class="ht-voet">${esc(T('ht.lamp.voet'))}</p>`;
  }
  /** Kamer of Zone (besluit 373, schets #kamer en #zone): een kamer heeft muren, een zone is een deel van een kamer ernaast. */
  const MINI_KAMER = '<svg viewBox="0 0 64 34" aria-hidden="true"><rect x="5" y="5" width="25" height="24" rx="2" fill="rgb(111 211 255 / 0.14)"/><rect x="34" y="5" width="25" height="24" rx="2" fill="rgb(111 211 255 / 0.14)"/><line x1="32" y1="3" x2="32" y2="31" stroke="#eef3f7" stroke-width="3"/></svg>';
  const MINI_ZONE = '<svg viewBox="0 0 64 34" aria-hidden="true"><rect x="5" y="5" width="54" height="24" rx="2" fill="rgb(110 231 183 / 0.16)"/><line x1="32" y1="5" x2="32" y2="29" stroke="#6ee7b7" stroke-width="2.2" stroke-dasharray="4 3.5"/></svg>';
  function kamerOfZone(zone) {
    const knop = (w, plaatje, kop, zin) => `<button type="button" class="dr-soort${(w === 'zone') === zone ? ' aan' : ''}" data-ht="als-zone" data-w="${w}" aria-pressed="${(w === 'zone') === zone}">${plaatje}<b>${esc(T(kop))}</b><small>${esc(T(zin))}</small></button>`;
    return `<div class="dr-soorten twee">${knop('kamer', MINI_KAMER, 'ht.zone.kamer', 'ht.zone.kamerZin')}${knop('zone', MINI_ZONE, 'ht.zone.zone', 'ht.zone.zoneZin')}</div>`;
  }
  /**
   * Een vak als zone (besluit 373): een zone die er al is maar nog geen vak heeft, of een nieuwe zone van een kamer
   * ernaast (met een naam, of een gebied uit Home Assistant: zijn apparaten gaan mee). De muren naar dezelfde kamer
   * worden een stippellijn; een andere muur tik je in de tekening aan.
   */
  function zoneDeel(t, id, r, ix) {
    const st = t.st;
    const v = t.vloer();
    const waar = t.kamerPlek();
    const naam = (k) => t.kamers[k]?.naam ?? '';
    let s = '';
    // De kamers ernaast; hun zones zonder vak. De zone `kamer` is de rest van de kamer zelf: die heeft het vak van de kamer.
    const naast = new Set(t.buren(id).map((b) => v.ruimtes[b]?.kamer?.split('~')[0]).filter(Boolean));
    const delen = t.huis.kamers.filter((k) => k.etage === st.etage && k.deelVan && (r.kamer === k.id || (!waar[k.id] && naast.has(k.deelVan) && !k.id.endsWith('~kamer'))));
    for (const z of delen) {
      const aan = r.kamer === z.id;
      s += rij({ ik: z.soort ?? 'kamer', titel: z.naam, zin: T('ht.zone.van', { naam: naam(z.deelVan) }), aan, rechts: aan ? '✓' : '', data: `data-ht="noem-zone" data-kamer="${esc(z.id)}"` });
    }
    // Een nieuwe zone: van een kamer ernaast die er nog geen heeft.
    const buren = [...new Set(t.buren(id).map((b) => v.ruimtes[b]?.kamer).filter((k) => k && t.kamers[k] && !t.kamers[k].deelVan && !k.includes('~') && (t.kamers[k].zones ?? []).length < 2))];
    if (ix && t.indeling) {
      const ha = (t.huis.kamersHa?.ook ?? []).slice(0, 6);
      for (const k of buren) {
        s += `<h4>${esc(T('ht.zone.nieuw', { naam: naam(k) }))}</h4><input class="ht-naam" data-ht-ix="zone-maak" data-kamer="${esc(k)}" value="" maxlength="40" placeholder="${esc(T('ht.zones.maakNaam'))}" aria-label="${esc(T('ht.zone.nieuw', { naam: naam(k) }))}">`;
        if (ha.length) s += `<p class="ht-voet">${esc(T('ht.zones.uitHa'))}</p><div class="ht-twee twee">${ha.map((g) => `<button type="button" class="ht-klein" data-ht="ix" data-actie="zone-maak" data-waarde="${esc(`${k}|${g.naam}`)}">${esc(g.naam)}</button>`).join('')}</div>`;
        // Een kamer die SunArc al kent, nog zonder plek op deze etage (punt B van Lent): zijn apparaten gaan mee.
        const warm = new Set(t.huis.kamersHa?.verwarming ?? []);
        const bekend = t.huis.kamers.filter((x) => x.id !== k && x.etage === st.etage && !x.deelVan && !waar[x.id] && !(x.zones ?? []).length && !x.regelzone && !x.meedoenMet && !warm.has(x.id)).slice(0, 8);
        if (bekend.length) s += `<p class="ht-voet">${esc(T('ht.zones.bekend'))}</p><div class="ht-twee twee">${bekend.map((x) => `<button type="button" class="ht-klein" data-ht="ix" data-actie="kamer-als-zone" data-waarde="${esc(`${k}|${x.id}`)}">${esc(x.naam)}</button>`).join('')}</div>`;
      }
    }
    if (!delen.length && !buren.length) s += `<p class="ht-zin mist">${esc(T('ht.zone.geenBuur'))}</p>`;
    // Zelf gemaakt (besluit 372): weer weg te halen; een zone uit Home Assistant niet.
    const [kk, zz] = String(r.kamer ?? '').split('~');
    if (ix && zz && t.kamers[kk]?.zelfZones && zz !== 'kamer' && t.indeling) s += rij({ ik: 'kruis', titel: T('ht.zones.wegKop', { naam: naam(r.kamer) }), zin: T('ht.zones.wegZin'), data: `data-ht="ix" data-actie="zone-weg" data-waarde="${esc(kk)}"` });
    return `${s}<p class="ht-voet">${esc(T('ht.zone.voet'))}</p>`;
  }
  /** Bij een kamer die in Home Assistant bestaat: de soort, de naam in de app, en de weg naar Verwarmen en koelen. */
  function kamerIndeling(t, kamer, ix) {
    return `${kamerNaam(t, kamer, ix, true)}
      <h4>${esc(T('ht.kamer.klimaat'))}</h4>${rij({ ik: 'klimaat', kleur: 'var(--gloed)', titel: T('ht.kamer.klimaatRij'), rechts: '›', data: `data-ht="ix" data-actie="klimaat" data-waarde="${esc(kamer)}"` })}`;
  }

  /**
   * Weghalen terwijl er panelen op liggen (besluit 373): eerst waar ze dan liggen, op een ander gebouw. SunArc zet er
   * geen geschat gebouw meer voor neer. Laat staan houdt alles zoals het is.
   */
  function panelenWaar(t, b) {
    const Groot = (x) => x.charAt(0).toUpperCase() + x.slice(1);
    const anderen = (t.huis.bronnen?.[t.st.bron]?.blokken ?? []).filter((q) => q.id !== b.id);
    return `<p class="ht-zin mist">${esc(T('ht.gebouw.panelenVraag', { n: b.panelen }))}</p>
      ${anderen.map((q) => rij({ ik: 'panelen', titel: Groot(global.htVloer.blokNaam(q)), rechts: '›', data: `data-ht="gebouw-weg" data-panelen="${esc(q.id)}"` })).join('')}
      ${rij({ ik: 'terug', titel: T('ht.gebouw.laatStaan'), zin: '', data: 'data-ht="panelen-niet"' })}`;
  }

  /**
   * Een nieuw deel bij Vorm (besluit 374, Vorm en kamers gescheiden): een getekend vak of een grijs gebouw van de kaart.
   * Bij het huis of los op het erf; de naam komt later, bij Etages en kamers of bij Erf.
   */
  function nieuwDeelBlad(t) {
    const st = t.st;
    const nv = t.nieuwVorm();
    const kop = T(st.kies?.soort === 'omgeving' ? 'ht.nieuwDeel.kaartKop' : 'ht.nieuwDeel.kop');
    return `<header><h3>${esc(kop)}</h3>${nv ? `<span>${nl(nv.b)} × ${nl(nv.d)} m</span>` : ''}</header>
      <p class="ht-zin">${esc(T('ht.nieuwDeel.zin'))}</p>
      ${st.gebouwFout ? `<p class="ht-niet">${esc(st.gebouwFout)}</p>` : ''}
      ${st.gebouwBezig ? `<p class="ht-zin">${esc(T('ht.gebouw.bezig'))}</p>` : `${rij({ ik: 'thuis', titel: T('ht.nieuwDeel.huis'), zin: T('ht.nieuwDeel.huisZin'), rechts: '›', data: 'data-ht="deel-erbij" data-los="0"' })}${rij({ ik: 'tuin', titel: T('ht.nieuwDeel.los'), zin: T('ht.nieuwDeel.losZin'), rechts: '›', data: 'data-ht="deel-erbij" data-los="1"' })}`}
      <div class="ht-onder">${rij({ ik: 'kruis', titel: T(st.kies?.soort === 'nieuw' ? 'ht.vorm.tochNiet' : 'ht.gebouw.niet'), zin: '', data: 'data-ht="gebouw-terug"' })}</div>`;
  }

  /**
   * Wat een gebouw op het erf is (besluit 374): een schuur, een carport, een garage of iets anders. Het noemen gebeurt
   * hier, bij Erf; een carport die aan het huis vastzit, kies je bij Dak als open deel.
   */
  function erfSoort(t, b) {
    // Wat alleen de kaart zo noemde (besluit 375), staat nog nergens op: de bewoner kiest.
    const nu = b.kies ? null : b.soort === 'carport' ? 'carport' : b.soort === 'garage' ? 'garage' : b.soort === 'anders' ? 'anders' : 'tuinhuis';
    const knop = (w, titel) => `<button type="button" class="ht-klein${nu === w ? ' aan' : ''}" data-ht="erf-soort" data-w="${w}" aria-pressed="${nu === w}">${esc(titel)}</button>`;
    // Een ruimte die in Home Assistant bij Buiten staat, kan dit gebouw zijn: dan krijgt het haar naam en apparaten.
    const ha = t.indeling ? erfNamen(t).map((x) => `<button type="button" class="ht-klein" data-ht="ix" data-actie="erf-kamer" data-waarde="${esc(`${b.id}|${x.sleutel}`)}">${esc(x.naam)}</button>`) : [];
    const uitHaRij = ha.length ? `<h4>${esc(T('energie.uitHA'))}</h4><div class="ht-twee twee">${ha.join('')}</div>` : '';
    return `<h4>${esc(T('ht.watIsDit'))}</h4><div class="ht-twee twee">${knop('tuinhuis', T('ht.eigen.schuur'))}${knop('carport', T('ht.eigen.carport'))}${knop('garage', T('ht.eigen.garage'))}${knop('anders', T('ht.erf.anders'))}</div>${uitHaRij}<p class="ht-zin">${esc(T('ht.erf.carportZin'))}</p>`;
  }

  /** Hoe een deel heet in een blad: Laag deel, Uitbouw, Garage, met een hoofdletter. */
  const deelNaam = (b) => {
    const n = global.htVloer.blokNaam(b);
    return n.charAt(0).toUpperCase() + n.slice(1);
  };
  /** Het dak en de hoogte van een deel in een paar woorden: plat dak · 1 laag, glas, open. */
  const deelDakZin = (t, b) => [T(`daken.dakvorm.${b.dak ?? 'plat'}`).toLowerCase(), b.vleugel ? T('ht.deel.zoHoog') : T('ht.deel.eenLaag'), ...(b.serre ? [T('ht.deel.glas')] : b.soort === 'carport' ? [T('ht.deel.open')] : [])].join(' · ');

  /**
   * Een deel bij Vorm (besluit 374): alleen de buitenkant. De maat (met Terug naar de kaart als hij is aangepast), het
   * dak en de hoogte bij Dak, en wat erin zit bij Etages en kamers. Een laag deel van de kaart is één deel, ook als
   * het om het huis heen loopt.
   */
  function deelBlad(t, b) {
    const st = t.st;
    const bm = t.maatVan(b);
    const groep = b.laag ? t.laagGroep(b.id) : [b];
    const m2 = b.laag ? t.laagVrij(b.id).reduce((n, q) => n + q.b * q.d, 0) : bm.b * bm.d;
    const anders = bm && global.htVloer.aangepast({ ...bm, kaartMaat: b.kaartMaat });
    const erin = t.inDeel(b.id);
    const binnen = global.htVloer.hoortBinnen(b, t.huis.garageBinnen);
    let s = `<header><h3>${esc(deelNaam(b))}</h3><span>${b.laag ? `${nl(m2, 0)} m²` : `${nl(bm.b)} × ${nl(bm.d)} m`}${anders ? ` · ${esc(T('ht.aangepast'))}` : ''}</span></header>`;
    if (t.opErf(b.id) && t.erfEtage()) s += rij({ ik: 'tuin', titel: T('ht.gebouw.naarBuiten'), rechts: '›', data: 'data-ht="naar-buiten"' });
    else s += `<p class="ht-zin">${esc(T(b.laag ? 'ht.laag.zin' : 'ht.deel.zin'))}</p>`;
    if (t.gebouw && !st.gebouwBezig && !b.laag && t.erfEtage() && global.htVloer.HOORT_SOORTEN.includes(b.soort)) {
      // Aan het huis of los op het erf: dat is de buitenkant. Een carport aan het huis is een open deel.
      const knop = (w) => `<button type="button" class="ht-klein${(w === 'binnen') === binnen ? ' aan' : ''}" data-ht="gebouw-hoort" data-bij="${w}" aria-pressed="${(w === 'binnen') === binnen}">${esc(T(w === 'binnen' ? 'ht.huis.binnen' : 'ht.gebouw.hoortBuiten'))}</button>`;
      s += `<h4>${esc(T('ht.gebouw.hoort'))}</h4><div class="ht-twee">${knop('binnen')}${knop('buiten')}</div><p class="ht-zin">${esc(T(binnen ? 'ht.gebouw.hoortZinBinnen' : 'ht.gebouw.hoortZinBuiten'))}</p>`;
    }
    if (st.gebouwFout) s += `<p class="ht-niet">${esc(st.gebouwFout)}</p>`;
    if (st.gebouwBezig) return `${s}<p class="ht-zin">${esc(T('ht.gebouw.bezig'))}</p>`;
    if (st.panelenVraag === b.id) return s + panelenWaar(t, b);
    const kaartM = b.kaartMaat ? `${nl(b.kaartMaat.b)} × ${nl(b.kaartMaat.d)} m` : null;
    s += rij({ ik: 'thuis', titel: T('accu.maat'), zin: b.laag ? `${nl(m2, 0)} m²` : kaartM ? T('ht.gebouw.kaartMaat', { maat: kaartM }) : `${nl(bm.b)} × ${nl(bm.d)} m`, rechts: (kaartM || b.laag) && !anders ? T('ht.deel.zoalsKaart') : '', data: 'disabled' });
    if (kaartM && anders) s += rij({ ik: 'terug', titel: T('ht.gebouw.kaartTerug'), zin: T('ht.gebouw.kaartMaat', { maat: kaartM }), data: 'data-ht="blok-kaart"' });
    if (binnen) {
      s += rij({ ik: 'dak', titel: T('ht.deel.dakHoogte'), zin: deelDakZin(t, b), rechts: '›', data: `data-ht="naar-dak" data-id="${esc(b.id)}"` });
      s += rij({ ik: 'kamers', titel: T('ht.deel.erin'), zin: erin.namen.length ? erin.namen.join(' · ') : T('ht.deel.nogNiets'), rechts: '›', mist: !erin.namen.length, data: `data-ht="naar-kamers" data-id="${esc(b.id)}"` });
    }
    s += `<p class="ht-voet">${esc(T('ht.deel.sleep'))}</p>`;
    s += `<div class="ht-onder">${groep.length === 1 ? rij({ ik: 'kruis', titel: T('w.weghalen'), zin: T('ht.gebouw.wegZin'), data: b.panelen ? 'data-ht="gebouw-weg-vraag"' : 'data-ht="gebouw-weg"' }) : ''}${rij({ ik: 'thuis', titel: T('ht.gebouw.terug'), zin: '', data: 'data-ht="gebouw-terug"' })}</div>`;
    return s;
  }

  /**
   * Het dak en de hoogte van een deel (besluit 374, bij Dak): één laag of zo hoog als het huis, de dakvorm, en wat voor
   * deel het is: gewoon, van glas (een serre) of open zonder muren (een carport aan het huis). Een laag deel van de
   * kaart krijgt het voor al zijn stukken.
   */
  function deelDakBlad(t, b) {
    const st = t.st;
    const ids = (b.laag ? t.laagGroep(b.id) : [b]).map((q) => q.id);
    const ook = ids.filter((x) => x !== b.id).join(',');
    let s = `<header><h3>${esc(deelNaam(b))}</h3><span>${esc(T('ht.dakDeel.span'))}</span></header>`;
    if (st.gebouwFout) s += `<p class="ht-niet">${esc(st.gebouwFout)}</p>`;
    if (st.gebouwBezig) return `${s}<p class="ht-zin">${esc(T('ht.gebouw.bezig'))}</p>`;
    const meerLagen = t.huis.etages.filter((e) => !e.buiten && e.id !== 'kelder').length > 1;
    if (b.soort === 'uitbouw' && !b.serre && meerLagen) {
      const knop = (hoog) => `<button type="button" class="ht-klein${hoog === !!b.vleugel ? ' aan' : ''}" data-ht="gebouw-vleugel" data-aan="${hoog ? 1 : 0}" data-ook="${esc(ook)}" aria-pressed="${hoog === !!b.vleugel}">${esc(T(hoog ? 'ht.dakDeel.alsHuis' : 'ht.gebouw.eenLaag'))}</button>`;
      s += `<h4>${esc(T('ht.hoogte'))}</h4><div class="ht-twee twee">${knop(false)}${knop(true)}</div>`;
    }
    if (b.vleugel) s += `<p class="ht-zin">${esc(T('ht.gebouw.zoHoogZin'))}</p>`;
    else {
      const vormen = ['zadel', 'schild', 'lessenaar', 'plat'];
      const nok = b.dak === 'plat' ? '' : `<button type="button" class="ht-dakknop" data-ht="gebouw-nok" data-id="${esc(b.id)}" data-ook="${esc(ook)}" title="${esc(T('ht.dak.nokZin'))}">${esc(T(b.dak === 'lessenaar' ? 'daken.andereKant' : 'daken.nokDraaien'))}</button>`;
      s += `<h4 class="ht-dakkop">${esc(T('ht.dak.kop'))}${nok}</h4><div class="ht-twee vier">${vormen.map((v) => `<button type="button" class="ht-klein${b.dak === v ? ' aan' : ''}" data-ht="gebouw-dak" data-id="${esc(b.id)}" data-ook="${esc(ook)}" data-dakvorm="${v}" aria-pressed="${b.dak === v}">${esc(T(`daken.dakvorm.${v}`))}</button>`).join('')}</div>`;
    }
    // Wat voor deel: gewoon (een garage ook), glas of open.
    const nu = b.serre ? 'serre' : b.soort === 'carport' ? 'carport' : 'gewoon';
    const soort = (w, titel) => `<button type="button" class="ht-klein${nu === w ? ' aan' : ''}" data-ht="deel-soort" data-w="${w}" data-ids="${esc(ids.join(','))}" aria-pressed="${nu === w}">${esc(titel)}</button>`;
    s += `<h4>${esc(T('ht.dakDeel.soort'))}</h4><div class="ht-twee drie">${soort('gewoon', T('ht.dakDeel.gewoon'))}${soort('serre', T('ht.dakDeel.glas'))}${soort('carport', T('ht.dakDeel.open'))}</div>`;
    s += `<p class="ht-zin">${esc(T(nu === 'serre' ? 'ht.dakDeel.glasZin' : nu === 'carport' ? 'ht.dakDeel.openZin' : 'ht.dakDeel.gewoonZin'))}</p>`;
    if (b.panelen) s += rij({ ik: 'panelen', titel: T('ht.dakDeel.panelen'), zin: '', rechts: String(b.panelen), data: 'disabled' });
    s += `<p class="ht-voet">${esc(T('ht.dakDeel.voet'))}</p>`;
    s += `<div class="ht-onder">${rij({ ik: 'terug', titel: T('algemeen.klaar'), zin: '', data: 'data-ht="kies-weg"' })}</div>`;
    return s;
  }

  /** De delen naast het hoofdhuis om aan te tikken bij Dak (besluit 374): een laag deel één keer. */
  function delenRijen(t) {
    const gezien = new Set();
    let s = '';
    for (const b of (t.huis.bronnen?.[t.st.bron]?.blokken ?? []).filter((q) => q.soort !== 'hoofdhuis' && global.htVloer.hoortBinnen(q, t.huis.garageBinnen))) {
      if (gezien.has(b.id)) continue;
      for (const q of b.laag ? t.laagGroep(b.id) : [b]) gezien.add(q.id);
      s += rij({ ik: 'dak', titel: deelNaam(b), zin: deelDakZin(t, b), rechts: '›', data: `data-ht="kies-deel" data-id="${esc(b.id)}"` });
    }
    return s ? `<h4>${esc(T('ht.dak.delen'))}</h4>${s}` : '';
  }

  function paneel(el, t) {
    const teken = () => {
      // Wie een maat aan het typen is, houdt zijn veld.
      if (document.activeElement?.matches?.('[data-ht-maat], [data-ht-naam], [data-ht-ix], [data-ht-grens], [data-ht-afdak]') && el.contains(document.activeElement)) return;
      const st = t.st;
      const v = t.vloer();
      const m = t.maten();
      const etage = t.huis.etages.find((e) => e.id === st.etage);
      const hier = t.huis.kamers.filter((k) => k.etage === st.etage && !t.vast?.includes(k.id));
      const waar = t.kamerPlek();
      let s;
      const ix = t.indeling?.gegevens?.() ?? null;
      const blad = ix && st.blad && !st.kies && st.blad.etage === st.etage && st.blad.stand === st.stand ? st.blad.naam : null;
      if (blad) s = indelingBlad(t, blad, ix, etage, hier);
      else if (st.stand === 'dak') s = dakBlad(t, ix);
      else if (st.kies?.soort === 'grens' && st.grens) {
        // De erfgrens aangetikt (stap 7): het blad van de grens, met de lengte van de rand als je een rand koos.
        s = `<header><h3>${esc(T('ht.erf.grens'))}</h3></header>${grensDeel(t)}${st.grensOpen ? '' : `<div class="ht-onder">${rij({ ik: 'terug', titel: T('algemeen.klaar'), zin: '', data: 'data-ht="kies-weg"' })}</div>`}`;
      } else if (st.kies?.soort === 'erfhuis') {
        // Het huis op het erf (20 november 2026): het volgt de vorm van je huis; die pas je aan bij Vorm.
        const opp = m[st.kies.id] ? Math.round(m[st.kies.id].n * CEL * CEL) : null;
        s = `<header><h3>${esc(T('thuis.hetHuis'))}</h3>${opp ? `<span>${opp} m²</span>` : ''}</header>
          <p class="ht-zin">${esc(T('ht.erfhuis.zin'))}</p>
          ${rij({ ik: 'etages', titel: T('ht.erfhuis.binnen'), rechts: '›', data: 'data-ht="naar-binnen"' })}
          ${rij({ ik: 'thuis', titel: T('ht.erfhuis.vorm'), rechts: '›', data: 'data-ht="naar-vorm"' })}`;
      } else if (st.kies?.soort === 'erfgebouw') {
        // Een schuur, carport of garage op het erf (stap 4): hoort bij Buiten, verslepen en op maat trekken in de tekening.
        const b = t.maatVan((t.huis.bronnen?.[st.bron]?.blokken ?? []).find((q) => q.id === st.kies.blok));
        const soort = b ? global.htVloer.blokNaam(b) : '';
        const naam = t.naamVan(v.ruimtes[st.kies.id]) ?? soort.charAt(0).toUpperCase() + soort.slice(1);
        s = `<header><h3>${esc(naam)}</h3>${b ? `<span>${nl(b.b)} × ${nl(b.d)} m · ${nl(b.b * b.d, 0)} m²</span>` : ''}</header>
          <p class="ht-zin">${esc(T('ht.erf.hoortBuiten'))}</p>
          ${st.gebouwFout ? `<p class="ht-niet">${esc(st.gebouwFout)}</p>` : ''}
          ${st.gebouwBezig ? `<p class="ht-zin">${esc(T('ht.gebouw.bezig'))}</p>` : `${b ? erfSoort(t, b) : ''}${b && !b.kies && (b.soort === 'tuinhuis' || b.soort === 'garage') ? dakDeel(t, { ...b, dak: b.dak ?? (b.soort === 'garage' ? 'plat' : 'zadel') }) : ''}<p class="ht-voet">${esc(T('ht.erf.gebouwSleep'))}</p>
          <div class="ht-onder">${rij({ ik: 'kruis', titel: T('w.weghalen'), zin: T('ht.gebouw.wegZin'), data: b?.panelen ? 'data-ht="gebouw-weg-vraag"' : 'data-ht="gebouw-weg"' })}</div>`}`;
        if (b && st.panelenVraag === b.id) s = `<header><h3>${esc(naam)}</h3></header>${panelenWaar(t, b)}`;
      } else if (st.stand === 'vorm' && (st.kies?.soort === 'omgeving' || st.kies?.soort === 'nieuw') && t.gebouw) {
        // Een nieuw deel (besluit 374): bij het huis of los op het erf; de naam komt later.
        s = nieuwDeelBlad(t);
      } else if (st.stand === 'vorm' && st.kies?.soort === 'afdak' && t.afdakVak()) {
        // Het afdak (ronde 2): uit de dakdelen van de 3D-kaart, een eigen stuk met een eigen dak.
        // Afdak of uitbouw: de kaart ziet alleen wat buiten het dak uitsteekt, dus de diepte kun je aanpassen.
        const a = t.afdakVak().a;
        const ub = !!a.uitbouw;
        s = `<header><h3>${esc(T(`${ub ? 'ht.uitbouw' : 'ht.afdak'}.kop.${a.kant}`))}</h3><span>${esc(T('ht.afdak.diep', { maat: nl(a.diep) }))}</span></header>
          ${rij({ ik: 'dak', titel: T(a.plat ? 'ht.afdak.plat' : 'ht.afdak.schuin', { laag: nl(a.laag), hoog: nl(a.hoog) }), zin: T('ht.afdak.vanKaart'), data: 'disabled' })}
          <div class="ht-veld"><div class="ht-stap"><button type="button" data-ht="afdak-diep" data-d="-1" aria-label="${esc(T('ht.muur.terug'))}">−</button><input id="ht-afdak" inputmode="decimal" value="${esc(nl(a.diep, Math.round(a.diep * 100) % 10 ? 2 : 1))}" data-ht-afdak aria-label="${esc(T('ht.uitbouw.label', { maat: nl(a.diep, 2) }))}"><span>m</span><button type="button" data-ht="afdak-diep" data-d="1" aria-label="${esc(T('ht.muur.verder'))}">+</button></div></div>
          ${a.kaartDiep != null ? `<p class="ht-voet">${esc(T('ht.afdak.kaartDiep', { maat: nl(a.kaartDiep) }))}</p>` : ''}
          <p class="ht-zin">${esc(T(ub ? 'ht.uitbouw.zin' : 'ht.gebouw.blokZin'))}</p>
          ${st.gebouwFout ? `<p class="ht-niet">${esc(st.gebouwFout)}</p>` : ''}
          ${st.gebouwBezig ? `<p class="ht-zin">${esc(T('ht.gebouw.bezig'))}</p>` : `${rij({ ik: 'vink', titel: T('welkom.klopt'), zin: '', data: 'data-ht="afdak-klopt"' })}${rij({ ik: 'thuis', titel: T(ub ? 'ht.uitbouw.isAfdak' : 'ht.afdak.isUitbouw'), zin: '', rechts: '›', data: `data-ht="afdak-soort" data-w="${ub ? 'ja' : 'uitbouw'}"` })}${rij({ ik: 'kruis', titel: T('ht.afdak.nee'), data: 'data-ht="afdak-nee"' })}`}
          ${rij({ ik: 'thuis', titel: T('ht.gebouw.terug'), zin: '', data: 'data-ht="gebouw-terug"' })}`;
      } else if (st.stand === 'vorm' && st.kies?.soort === 'blok' && (t.huis.bronnen?.[st.bron]?.blokken ?? []).some((q) => q.id === st.kies.id)) {
        // Een deel (besluit 374): alleen de buitenkant; dak en hoogte bij Dak, wat erin zit bij Etages en kamers.
        s = deelBlad(t, (t.huis.bronnen?.[st.bron]?.blokken ?? []).find((q) => q.id === st.kies.id));
      } else if (st.stand === 'vorm' && st.kies?.soort === 'muur' && t.indeling && t.huis.woning && t.buurKantVan(st.kies.run)) {
        // Stap 2: een muur van het huis aangetikt. Van mij alleen of gedeeld met de buren, de hele muur of een deel.
        const w = t.buurKantVan(st.kies.run);
        const gedeeld = (t.huis.woning.buren ?? []).includes(w.kant);
        const koud = gedeeld && (t.huis.woning.koud ?? []).includes(w.kant);
        const deel = st.buurDeel?.kant === w.kant ? st.buurDeel.deel : (t.huis.woning.deel?.[w.kant] ?? null);
        const knop = (waarde, tekst, aan) => `<button type="button" class="ht-klein lang${aan ? ' aan' : ''}" data-ht="ix" data-actie="${waarde[0]}" data-waarde="${esc(waarde[1])}" aria-pressed="${aan}">${esc(tekst)}</button>`;
        s = `<header><h3>${esc(T(`ht.buur.muur.${w.kant}`))}</h3><span>${esc(`${nl(w.lengte)} m`)}</span></header>
          <div class="ht-twee drie">${knop(['buur-zet', `${w.kant}:nee`], T('ht.buur.alleen'), !gedeeld)}${knop(['buur-zet', `${w.kant}:ja`], T('ht.buur.warm'), gedeeld && !koud)}${knop(['buur-zet', `${w.kant}:koud`], T('ht.buur.koud'), koud)}</div>
          <p class="ht-zin">${esc(T(koud ? 'ht.buur.koudZin' : gedeeld ? 'ht.buur.gedeeldZin' : 'ht.buur.alleenZin'))}</p>
          ${gedeeld && w.kant === 'voor' ? `<p class="ht-zin mist">${esc(T('ht.buur.straatKant'))}</p>` : ''}
          ${gedeeld ? `<h4>${esc(T('ht.buur.welk'))}</h4><div class="ht-twee twee">${knop(['buur-deel', `${w.kant}:heel`], T('ht.buur.heel'), !deel)}${knop(['buur-deel', `${w.kant}:deel:${w.lengte}`], T('ht.buur.deel'), !!deel)}</div>${deel ? `<p class="ht-zin">${esc(T('ht.buur.deelZin', { van: nl(deel[0]), tot: nl(deel[1]) }))}</p>` : ''}` : ''}
          <div class="ht-onder"><p class="ht-voet">${esc(T('ht.buur.voet'))}</p>${rij({ ik: 'terug', titel: T('algemeen.klaar'), zin: '', data: 'data-ht="kies-weg"' })}</div>`;
      } else if (st.stand === 'vorm' && st.straatOpen && t.huis.straat) {
        s = straatBlad(t);
      } else if (st.stand === 'vorm' && st.wnOpen && t.huis.woning && global.woningDeel) {
        // Wat voor huis (20 november 2026): de vijf soorten en de muren tegen de buren.
        s = `<header><h3>${esc(T('ht.vorm.woning'))}</h3><span>${esc(T(`wn.soort.${t.huis.woning.soort}`).toLowerCase())}</span></header>
          <div class="wn-breed wn-twee">${global.woningDeel.html({ ...t.huis.woning, ht: true })}</div>
          <div class="ht-onder">${rij({ ik: 'terug', titel: T('ht.vorm.woningKlaar'), zin: '', data: 'data-ht="wn-dicht"' })}</div>`;
      } else if (st.stand === 'vorm' && t.huis.manier === 'standaard') {
        s = standaardBlad(t, ix);
      } else if (st.stand === 'vorm') {
        // Vorm is ook de plek waar je ziet wat elke bron van je huis vindt, en waar je kiest.
        const o = t.omtrek();
        const nu = t.huis.bronnen?.[st.bron];
        // Ronde 2: tijdens het zoeken de keuzes grijs, met een draaiend icoon en een vinkje per kaart.
        const zoekt = !!(t.kijk && t.huis.kijk?.bezig);
        const wacht = (x) => (zoekt ? `<div class="kv-wacht" aria-hidden="true">${x}</div>` : x);
        const zoekBlok = () => `<div class="kv-zoek" role="status"><div class="kv-zoekkop">${DRAAI}<span><b>${esc(T('ht.vorm.kijkt'))}</b><small>${esc(T('ht.zoek.zin'))}</small></span></div><ol class="kv-stappen">${(t.huis.kijk.stappen ?? []).map((x) => `<li class="kv-${x.stand}"><span class="kv-st">${x.stand === 'klaar' ? ik('vink') : x.stand === 'bezig' ? DRAAI : ''}</span><span><b>${esc(x.naam)}</b><small>${esc(x.zin)}</small></span></li>`).join('')}</ol></div>`;
        s = `<header><h3>${esc(T('ht.vorm.kop'))}</h3><span>${nl((o.x1 - o.x0) * CEL)} × ${nl((o.y1 - o.y0) * CEL)} m</span></header>
          ${zoekt ? '<div class="kv-wacht" aria-hidden="true">' : ''}${t.huis.woning && global.woningDeel ? rij({ ik: 'thuis', titel: T(`wn.soort.${t.huis.woning.soort}`), zin: t.huis.woning.soort === 'vrijstaand' ? T('wn.zin.vrijstaand') : (t.huis.woning.soort === 'appartement' ? `${global.woningDeel.vloer(global.woningDeel.flatVan(t.huis.woning).verdieping, true)} · ` : '') + T('ht.vorm.woningTegen', { kanten: (t.huis.woning.buren ?? []).map((k) => T(`wn.kantKlein.${k}`)).join(', ') || '—' }), rechts: T('ht.dakkapel.wijzig'), data: 'data-ht="wn-open"' }) : ''}
          ${straatRij(t)}
          <p class="ht-zin">${esc(T(t.huis.manier === 'zelf' ? 'ht.manier.zelfZin' : 'ht.vorm.zin'))}</p>
          ${bronZeker(t)}
          ${Object.entries(t.huis.bronnen ?? {})
            .filter(([id]) => (t.huis.manier === 'zelf' ? id === 'zelf' : id !== 'zelf' || !t.huis.manier))
            .map(([id, b]) => `<button type="button" class="ht-bron${st.bron === id ? ' aan' : ''}" data-ht="bron" data-bron="${esc(id)}" aria-pressed="${st.bron === id}"><span class="pl">${t.bronPlaatje(id, 92, 70)}</span><span class="t"><b>${esc(b.naam)}</b><small>${esc(b.vond)}</small><small>${esc(b.weet)}</small><em>${esc(st.bron === id ? T('ht.vorm.inGebruik') : T('ht.vorm.gebruik'))}</em></span></button>`)
            .join('')}
          ${(t.huis.nietGevonden ?? []).map((x) => `<p class="ht-niet"><b>${esc(x.naam)}</b> ${esc(x.zin)}</p>`).join('')}${zoekt ? '</div>' : ''}
          ${t.gebouw && !zoekt ? `<p class="ht-voet">${esc(T('ht.vorm.tekenZin'))}</p>` : ''}
          ${nu?.kaartWeet ? wacht(weetDeel(t, nu)) : ''}
          ${zoekt ? zoekBlok() : t.kijk && t.huis.kijk ? rij({ ik: 'dak', titel: T('ht.vorm.kijk'), zin: t.huis.kijk.fout ?? '', rechts: '›', data: 'data-ht="kijk"' }) : ''}
          ${nu?.kaartWeet ? '' : wacht(rij({ ik: 'etages', titel: T('ht.hoogte'), zin: nu?.hoogte ?? '', rechts: nu?.gemeten ? T('ht.gemeten') : T('ht.geschat'), data: 'disabled' }))}
          ${st.gebouwFout ? `<p class="ht-niet">${esc(st.gebouwFout)}</p>` : ''}
          ${st.gebouwBezig ? `<p class="ht-zin">${esc(T('ht.gebouw.bezig'))}</p>` : ''}
          ${vermelding(st.bron, (t.huis.bronnen?.[st.bron]?.omgeving ?? []).length > 0)}`;
      } else if (st.stand === 'kamers' && st.kies?.soort === 'opening' && (v.openingen ?? []).some((x) => x.id === st.kies.id)) {
        // Een deur, raam of de voordeur: de breedte, en weghalen.
        const o = v.openingen.find((x) => x.id === st.kies.id);
        const screen = o.soort === 'raam' ? st.apparaten.find((a) => a.raam === o.id && a.plek?.etage === st.etage) : null;
        const buitenmuur = t.openingMuur(o) === 2;
        const soorten = (buitenmuur ? OPENING_SOORTEN : BINNEN_SOORTEN).map((x) => `<button type="button" class="dr-soort${x === o.soort ? ' aan' : ''}" data-ht="opening-zet" data-wat="soort" data-w="${x}" aria-pressed="${x === o.soort}">${openingPlaatje(x)}<b>${esc(T(`ht.opening.${x}`))}</b></button>`).join('');
        const keus = (wat, opties, nu) => `<div class="ht-twee twee">${opties.map(([w, naam]) => `<button type="button" class="ht-klein${String(nu) === String(w) ? ' aan' : ''}" data-ht="opening-zet" data-wat="${wat}" data-w="${w}" aria-pressed="${String(nu) === String(w)}">${esc(naam)}</button>`).join('')}</div>`;
        // Het scharnier en de schuifrichting heten links en rechts zoals je ze in de tekening ziet: langs de muur van links naar rechts, of van onder naar boven.
        const eindNaam = (w) => T(o.as === 'y' ? (w === 'van' ? 'ht.opening.links' : 'ht.opening.rechts') : w === 'van' ? 'ht.opening.voorkant' : 'ht.opening.achterkant');
        const binnenKant = t.openingBinnen(o);
        const [ka, kb] = t.muurKanten({ as: o.as, op: o.op, van: o.van, tot: o.tot });
        const kamerNaam = (k) => (buitenmuur ? T(k === binnenKant ? 'ht.opening.naarBinnen' : 'ht.opening.naarBuiten') : (t.naamVan(v.ruimtes[k === -1 ? ka : kb]) ?? T('ht.vakZonderNaam')));
        const richting = o.soort === 'raam'
          ? ''
          : o.soort === 'schuifpui'
            ? `<h4 class="ht-dakkop">${esc(T('ht.opening.schuiftNaar'))}</h4>${keus('schuift', [['van', eindNaam('van')], ['tot', eindNaam('tot')]], o.schuift ?? 'van')}`
            : `${MET_SCHARNIER.has(o.soort) ? `<h4 class="ht-dakkop">${esc(T('ht.opening.scharnier'))}</h4>${keus('scharnier', [['van', eindNaam('van')], ['tot', eindNaam('tot')]], o.scharnier ?? 'van')}` : ''}
              <h4 class="ht-dakkop">${esc(T('ht.opening.draait'))}</h4>${keus('kant', buitenmuur ? [[binnenKant, kamerNaam(binnenKant)], [-binnenKant, kamerNaam(-binnenKant)]] : [[-1, kamerNaam(-1)], [1, kamerNaam(1)]], t.openingKant(o))}`;
        s = `<header><h3>${esc(T(`ht.opening.${o.soort}`))}</h3><span>${esc(meter(o.tot - o.van))}</span></header>
          <div class="dr-soorten">${soorten}</div>
          ${richting}
          <p class="ht-zin">${esc(T(`ht.opening.${o.soort}Zin`))}</p>
          <div class="ht-veld"><label>${esc(T('ht.opening.breed'))}</label>
            <div class="ht-stap"><button type="button" data-ht="opening-breed" data-d="-1" aria-label="${esc(T('ht.opening.smaller'))}">−</button><input readonly value="${nl((o.tot - o.van) * CEL)}" aria-label="${esc(T('ht.opening.breed'))}"><span>m</span><button type="button" data-ht="opening-breed" data-d="1" aria-label="${esc(T('ht.opening.breder'))}">+</button></div></div>
          ${o.soort === 'raam' ? rij({ ik: 'screen', titel: T('ht.opening.screen'), zin: screen ? T('ht.opening.screenErvoor', { naam: screen.naam }) : T('ht.opening.screenZin'), data: 'disabled' }) : ''}
          <div class="ht-onder">${rij({ ik: 'kruis', kleur: 'var(--gloed)', titel: T('ht.opening.weg'), data: 'data-ht="opening-weg"' })}</div>`;
      } else if (st.stand === 'kamers' && metOpeningenVan(t) && st.kies?.soort === 'muur' && st.kies.run?.soort === 2) {
        // Een buitenmuur bij Kamers: schuiven doe je bij Vorm; hier een raam of de voordeur.
        const run = st.kies.run;
        s = t.opBuurMuur(run)
          ? `<header><h3>${esc(T('ht.opening.buurmuur'))}</h3><span>${esc(T('ht.muur.lang', { maat: meter(run.tot - run.van) }))}</span></header>
          <p class="ht-zin">${esc(T('ht.opening.buurmuurZin'))}</p>`
          : `<header><h3>${esc(T('ht.opening.buitenmuur'))}</h3><span>${esc(T('ht.muur.lang', { maat: meter(run.tot - run.van) }))}</span></header>
          <div class="dr-soorten">${OPENING_SOORTEN.map((x) => `<button type="button" class="dr-soort" data-ht="opening-plaats" data-soort="${x}">${openingPlaatje(x)}<b>${esc(T(`ht.opening.${x}`))}</b></button>`).join('')}</div>`;
      } else if (st.stand === 'kamers') {
        if (st.kies?.soort === 'muur' && st.kies.run) {
          const run = st.kies.run;
          const o = t.omtrek();
          const [a, b] = t.grensKanten();
          const na = t.naamVan(v.ruimtes[a]) ?? T('ht.vakZonderNaam');
          const nb = t.naamVan(v.ruimtes[b]) ?? T('ht.vakZonderNaam');
          const vanaf = run.as === 'x' ? run.op - o.x0 : run.op - o.y0;
          // Een open grens (besluit 372): geen muur maar een stippellijn, beide kamers blijven als zones van één ruimte.
          const open = t.grensIsOpen();
          const keusGrens = `<div class="ht-twee twee">${[['dicht', T('ht.grens.muur')], ['open', T('ht.dakDeel.open')]].map(([w, naam]) => `<button type="button" class="ht-klein${(w === 'open') === open ? ' aan' : ''}" data-ht="grens" data-w="${w}" aria-pressed="${(w === 'open') === open}">${esc(naam)}</button>`).join('')}</div>`;
          s = `<header><h3>${esc(T(open ? 'ht.grens.kop' : 'ht.grens.muur'))}</h3><span>${esc(T('ht.muur.lang', { maat: meter(run.tot - run.van) }))}</span></header>
            <p class="ht-zin">${esc(T('ht.muur.zin', { a: na, b: nb }))}</p>
            ${keusGrens}
            <p class="ht-voet">${esc(open ? T('ht.grens.openZin', { a: na, b: nb }) : T('ht.grens.dichtZin'))}</p>
            <div class="ht-veld"><label for="ht-maat">${esc(run.as === 'x' ? T('ht.muur.vanLinks') : T('ht.muur.vanVoor'))}</label>
              <div class="ht-stap"><button type="button" data-ht="muur-stap" data-d="-1" aria-label="${esc(T('ht.muur.terug'))}">−</button><input id="ht-maat" inputmode="decimal" value="${nl(vanaf * CEL)}" data-ht-maat data-nul="${run.as === 'x' ? o.x0 : o.y0}" aria-label="${esc(T('ht.muur.meter'))}"><span>m</span><button type="button" data-ht="muur-stap" data-d="1" aria-label="${esc(T('ht.muur.verder'))}">+</button></div></div>
            ${metOpeningenVan(t) && !open ? `<h4 class="ht-dakkop">${esc(T('ht.opening.watHier'))}</h4><div class="dr-soorten">${BINNEN_SOORTEN.map((x) => `<button type="button" class="dr-soort" data-ht="opening-plaats" data-soort="${x}">${openingPlaatje(x)}<b>${esc(T(`ht.opening.${x}`))}</b></button>`).join('')}</div>` : ''}
            ${run.heel ? rij({ ik: 'kamers', titel: T('ht.muur.heel'), zin: T('ht.muur.heelZin', { maat: meter(run.heel.tot - run.heel.van) }), rechts: '›', data: 'data-ht="muur-heel"' }) : ''}
            ${rij({ ik: 'kruis', titel: T('ht.muur.weg'), zin: T('ht.muur.wegZin'), data: 'data-ht="muur-weg"' })}`;
        } else if (st.kies?.soort === 'ruimte' && v.ruimtes[st.kies.id]) {
          const id = st.kies.id;
          const r = v.ruimtes[id];
          const mm = m[id];
          const naam = t.naamVan(r);
          const maat = mm.recht ? `${nl((mm.x1 - mm.x0) * CEL)} × ${nl((mm.y1 - mm.y0) * CEL)} m` : T('ht.metHoek');
          // In een deel naast het huis (besluit 374): Wat is dit?, met de naam van het deel.
          const inDeel = !etage.buiten && t.deelVan ? t.deelVan(id) : null;
          s = `<header><h3>${esc(naam ?? T(etage.buiten || inDeel ? 'ht.watIsDit' : 'ht.nieuwVak'))}</h3><span>${inDeel && !naam ? `${nl(mm.n * CEL * CEL, 0)} m² · ${esc(global.htVloer.blokNaam(inDeel))}` : `${maat} · ${nl(mm.n * CEL * CEL, 0)} m²`}</span></header>`;
          if (inDeel && !naam) s += `<p class="ht-zin">${esc(T('ht.deel.meerZin'))}</p>`;
          // Op het erf (stap 4): wat je hier tekent, hoort bij Buiten, zoals bij Vorm bij de begane grond.
          if (etage.buiten) s += `<p class="ht-zin">${esc(T('ht.erf.hoortBuiten'))}</p>`;
          // Een serre of berging tegen het huis (besluit 376): de vraag of hij bij het huis hoort.
          const bijHuis = etage.buiten && t.erfBijHuis ? t.erfBijHuis(id) : null;
          if (bijHuis) {
            s += `<h4>${esc(T('ht.erfHuis.kop'))}</h4>`;
            s += st.gebouwBezig ? `<p class="ht-zin">${esc(T('ht.gebouw.bezig'))}</p>` : rij({ ik: 'thuis', titel: T('ht.erfHuis.ja'), zin: T(bijHuis === 'serre' ? 'ht.erfHuis.serreZin' : 'ht.erfHuis.deelZin'), rechts: '›', data: 'data-ht="erf-huis"' });
            if (st.gebouwFout) s += `<p class="ht-niet">${esc(st.gebouwFout)}</p>`;
          }
          const isKap = !!(ix && t.kamers[r.kamer]?.kap) && st.anders !== id;
          if (isKap) s += kapDeel(t, r.kamer);
          // Eén ruimte zonder muren (besluit 372): de delen als zones.
          const delen = t.ruimteDelen ? t.ruimteDelen(id) : [id];
          if (delen.length > 1) s += rij({ ik: 'kamers', titel: T('ht.grens.ruimte', { n: delen.length }), zin: delen.map((x) => t.naamVan(v.ruimtes[x]) ?? T('ht.vakZonderNaam')).join(' · '), data: 'disabled' });
          if (ix && r.kamer && t.kamers[r.kamer] && !t.kamers[r.kamer].deelVan && !t.vast?.includes(r.kamer)) s += rij({ ik: 'kamers', titel: T('ht.kb.meer'), zin: t.kamers[r.kamer].naam, rechts: '›', data: `data-ht="blad" data-blad="kamer:${esc(r.kamer)}"` });
          if (isKap) s += rij({ ik: 'standaard', titel: T('ht.kap.anders'), rechts: '›', data: `data-ht="anders" data-id="${id}"` });
          else s += `<h4>${esc(T('ht.watIsDit'))}</h4>`;
          // Binnen (besluit 373): een kamer met muren, of een zone van een kamer ernaast, met een stippellijn.
          const alsZone = !etage.buiten && !isKap && (st.alsZone?.id === id ? st.alsZone.zone : !!t.kamers[r.kamer]?.deelVan);
          if (!etage.buiten && !isKap) s += kamerOfZone(alsZone);
          // Alleen wat nog geen vak heeft, en wat hier staat: een kamer uit Home Assistant komt maar één keer in de tekening.
          for (const km of isKap || alsZone ? [] : hier.filter((k) => (etage.buiten || !k.deelVan) && (!waar[k.id] || r.kamer === k.id || etage.buiten))) {
            const w = waar[km.id];
            const aan = r.kamer === km.id;
            s += rij({ ik: km.soort ?? 'kamer', titel: km.naam, zin: aan ? T('ht.staatHier') : w ? T('ht.wisselen') : T('ht.nogGeenPlek'), mist: !w, aan, rechts: aan ? '✓' : '', data: `data-ht="noem" data-kamer="${esc(km.id)}"` });
          }
          const ha = ix && t.indeling ? uitHa(t, etage) : null;
          if (ha && !isKap && !alsZone) {
            const knop = (x) => `<button type="button" class="ht-klein" data-ht="ix" data-actie="${x.actie}" data-waarde="${esc(x.waarde)}">${esc(x.naam)}</button>`;
            for (const [kop, rij2] of [['ht.kb.ook', ha.hier.filter((x) => !x.leeg)], ['ht.uitHa.leeg', ha.hier.filter((x) => x.leeg)], ['ht.uitHa.buiten', ha.buiten]]) if (rij2.length) s += `<h4>${esc(T(kop))}</h4><div class="ht-twee">${rij2.map(knop).join('')}</div>`;
          }
          if (alsZone) s += zoneDeel(t, id, r, ix);
          // Een zelf gemaakte zone zonder eigen vak (van vroeger, besluit 372): hier weer weg te halen.
          else if (ix && r.kamer && t.kamers[r.kamer]?.zelfZones && !etage.buiten && t.indeling) s += rij({ ik: 'kruis', titel: T('ht.zones.wegKop', { naam: (t.kamers[r.kamer].zones ?? []).at(-1) }), zin: T('ht.zones.wegZin'), data: `data-ht="ix" data-actie="zone-weg" data-waarde="${esc(r.kamer)}"` });
          // Buiten: een plek die nog niet bestaat, zoals de voortuin (Ricardo, 19 november 2026); kiezen zet hem in de indeling, met dit vak.
          if (etage.buiten && !isKap && ix?.nieuwBuiten?.length) for (const p of ix.nieuwBuiten.filter((x) => !ha?.hier.some((g) => g.naam.trim().toLowerCase() === x.naam.trim().toLowerCase()))) s += rij({ ik: p.icoon ?? 'tuin', titel: p.naam, zin: T('ht.buiten.komtErbij'), rechts: '+', data: `data-ht="ix" data-actie="vak-buiten" data-waarde="${esc(p.soort)}"` });
          // Een eigen naam is nooit een naam die al in Home Assistant staat (besluit 373): die kies je hierboven.
          const haNamen = new Set([...t.huis.kamers, ...(t.huis.kamersHa?.ook ?? [])].map((k) => k.naam.trim().toLowerCase()));
          const EIGEN = eigenNamen(!!etage.buiten, !!inDeel).filter(([, n]) => !haNamen.has(n.trim().toLowerCase()));
          const eigen = r.naam && !EIGEN.some(([, n]) => n === r.naam) ? r.naam : '';
          // Een trap: naar welke kant hij omhoog gaat.
          if (metOpeningenVan(t) && t.soortVan(r) === 'trap') {
            s += `<h4>${esc(T('ht.trap.omhoog'))}</h4><div class="ht-twee">${['n', 'z', 'w', 'o'].map((x) => `<button type="button" class="ht-klein${(r.omhoog ?? 'n') === x ? ' aan' : ''}" data-ht="trap" data-r="${x}">${esc(T(`ht.trap.${x}`))}</button>`).join('')}</div>`;
            // Wat eronder zit (punt C van Lent): een kast, of een kamer uit Home Assistant die nog geen plek heeft.
            const vrij = t.huis.kamers.filter((k) => k.etage === st.etage && !k.deelVan && (!waar[k.id] || r.onder === k.id)).slice(0, 6);
            const keus = [['', T('ht.od.dicht')], ['trapkast', T('ht.trap.trapkast')], ['meterkast', T('ht.eigen.meterkast')], ...vrij.map((k) => [k.id, k.naam])];
            s += `<h4>${esc(T('ht.kap.eronder'))}</h4><div class="ht-twee">${keus.map(([w, n]) => `<button type="button" class="ht-klein${(r.onder ?? '') === w ? ' aan' : ''}" data-ht="trap-onder" data-w="${esc(w)}" aria-pressed="${(r.onder ?? '') === w}">${esc(n)}</button>`).join('')}</div>`;
          }
          if (!isKap && !alsZone) s += `<h4>${esc(T('ht.geenKamerHA'))}</h4><div class="ht-twee">${EIGEN.map(([soort, n]) => `<button type="button" class="ht-klein${r.naam === n ? ' aan' : ''}" data-ht="noem" data-naam="${esc(n)}" data-soort="${soort}">${esc(n)}</button>`).join('')}</div>
            <input class="ht-naam" id="ht-naam" data-ht-naam value="${esc(eigen)}" placeholder="${esc(T('ht.eigenNaam'))}" maxlength="30" aria-label="${esc(T('ht.eigenNaam'))}">${inDeel ? `<p class="ht-voet">${esc(T('ht.deel.garageZin'))}</p>` : ''}`;
          // Een zone heeft geen eigen soort of naam in de app: dat hoort bij zijn kamer (besluit 373).
          if (ix && r.kamer && t.kamers[r.kamer] && !t.kamers[r.kamer].deelVan && !etage.buiten) s += kamerIndeling(t, r.kamer, ix);
          // Weghalen: het vak wordt weer deel van de ruimte waar het het meest aan grenst.
          const bw = t.buurVoor(id);
          const bwNaam = bw != null ? t.naamVan(v.ruimtes[bw]) : null;
          s += `<div class="ht-onder">${rij({ ik: 'kruis', kleur: 'var(--gloed)', titel: bw != null ? T('w.weghalen') : T('ht.naamWeghalen'), zin: bw != null ? T('ht.weerDeelVan', { naam: bwNaam ?? T('ht.vakErnaast') }) : T('ht.vakBlijft'), data: 'data-ht="weg"' })}</div>`;
        } else if (ix && st.wapen?.kamer && t.kamers[st.wapen.kamer] && !t.kamers[st.wapen.kamer].deelVan) {
          s = kamerBlad(t, st.wapen.kamer, ix, true);
        } else if (t.isLeeg()) {
          const lijst = t.indelingen();
          s = `<header><h3>${esc(etage.naam)}</h3><span>${esc(T('ht.kamers', { n: hier.length + eigenKamers(t, etage.id) }))}</span></header><h4>${esc(T('ht.begin.kop'))}</h4>
            <div class="ht-keus">${lijst.map((x, i) => `<button type="button" data-ht="indeling" data-i="${i}"><span>${t.plaatje(i, 116, 78)}</span><b>${esc(x.naam)}</b></button>`).join('')}</div>
            ${st.etage !== t.huis.etages[t.huis.etages.length - 1].id ? rij({ ik: 'etages', titel: T('ht.begin.beneden'), data: 'data-ht="beneden"' }) : ''}
            ${ix ? `<div class="ht-onder">${rij({ ik: 'kamers', titel: T('ht.kb.kop'), zin: T('ht.kb.kopZin'), rechts: '›', data: 'data-ht="blad" data-blad="kamers"' })}${rij({ ik: 'etages', titel: T('ht.etage.instellen'), rechts: '›', data: 'data-ht="blad" data-blad="etage"' })}</div>` : ''}`;
        } else {
          // Binnen staat een zone alleen in de lijst als hij een eigen vak heeft (besluit 373); anders hoort hij bij zijn kamer.
          const lijst = hier.filter((k) => etage.buiten || !k.deelVan || waar[k.id]);
          const zonder = lijst.filter((k) => !waar[k.id]);
          // De erfgrens kiezen (stap 7): alleen dat, zodat het blad op de wand past.
          if (etage.buiten && st.grensOpen && st.grens) return void (el.innerHTML = `<header><h3>${esc(T('ht.erf.grens'))}</h3></header>${grensDeel(t)}`);
          s = `<header><h3>${esc(etage.naam)}</h3><span>${esc(zonder.length ? T('ht.zonderPlek', { n: zonder.length }) : T('ht.allesPlek'))}</span></header>${etage.buiten ? grensDeel(t) : ''}`;
          for (const km of lijst) {
            const w = waar[km.id];
            const mm = w ? m[w.id] : null;
            s += rij({ ik: km.soort ?? 'kamer', titel: km.naam, zin: w ? '' : st.wapen?.kamer === km.id ? T('ht.tikVak') : T(km.nieuw ? 'ht.kb.nieuwPlek' : 'ht.nogGeenPlek'), mist: !w, aan: st.wapen?.kamer === km.id, rechts: mm ? `${nl(mm.n * CEL * CEL, 0)} m²` : '', data: `data-ht="kamer" data-kamer="${esc(km.id)}"` });
          }
          // Kamers die in Home Assistant al bestaan maar nog leeg zijn: in één tik klaar om te tekenen.
          const klaar = ix ? (t.huis.kamersHa?.ook ?? []).filter((g) => g.leeg && g.etage === etage.id) : [];
          if (klaar.length) {
            const namen = klaar.slice(0, 2).map((g) => g.naam).join(', ');
            s += rij({ ik: 'kamer', titel: klaar.length > 2 ? T('ht.kb.klaarMeer', { namen, n: klaar.length - 2 }) : namen, zin: T('ht.kb.klaarZin'), rechts: '+', data: `data-ht="ix" data-actie="kamers-toevoegen" data-waarde="${esc(klaar.map((g) => g.id).join('|'))}" data-klaar` });
          }
          for (const [id, r] of Object.entries(v.ruimtes)) if (r.naam) s += rij({ ik: r.soort ?? 'kamer', titel: r.naam, zin: T('ht.nietInHA'), rechts: `${nl(m[id].n * CEL * CEL, 0)} m²`, data: `data-ht="ruimte" data-id="${id}"`, kleur: 'var(--gedempt)' });
          // Buiten: wat er rond het huis is (voor Thuis) in plaats van de etage, en geen andere indeling.
          s += etage.buiten
            ? `<div class="ht-onder">${ix ? rij({ ik: 'kamers', titel: T('ht.kb.kop'), zin: T('ht.kb.kopZin'), rechts: '›', data: 'data-ht="blad" data-blad="kamers"' }) : ''}${ix ? rij({ ik: 'buiten', titel: T('ht.buiten.rond'), rechts: '›', data: 'data-ht="blad" data-blad="buiten"' }) : ''}${rij({ ik: 'dak', titel: T('ht.buiten.vanKaart'), zin: T('ht.buiten.vanKaartZin'), data: 'data-ht="van-kaart"' })}${(st.grens ? st.grens.bron === 'kadaster' : t.huis.erven?.nu === 'kadaster') ? erfVermelding() : ''}</div>`
            : `${metOpeningenVan(t) ? rij({ ik: 'deur', titel: T('ht.opening.uitleg'), zin: T('ht.opening.uitlegZin', { n: (v.openingen ?? []).filter((o) => t.openingMuur(o)).length }), data: 'disabled' }) : ''}<div class="ht-onder">${ix ? rij({ ik: 'kamers', titel: T('ht.kb.kop'), zin: T('ht.kb.kopZin'), rechts: '›', data: 'data-ht="blad" data-blad="kamers"' }) : ''}${ix ? rij({ ik: 'etages', titel: T('ht.etage.instellen'), rechts: '›', data: 'data-ht="blad" data-blad="etage"' }) : ''}${rij({ ik: 'kamers', titel: T('ht.andereIndeling'), data: 'data-ht="leeg"' })}</div>`;
        }
      } else if (st.stand === 'huis') {
        const b = t.huis.bronnen?.[st.bron];
        const n = Object.values(v.ruimtes).filter((r) => t.naamVan(r)).length;
        s = `<header><h3>${esc(T('jehuis.kop'))}</h3><span>${esc(st.dicht ? T('ht.huis.dicht') : T('ht.huis.open', { etage: etage.kort ?? etage.naam }))}</span></header>
          <p class="ht-zin">${esc(T('ht.huis.zin'))}</p>
          ${rij({ ik: 'thuis', titel: T('ht.vorm.kop'), zin: b?.naam ?? T('ht.huis.zelf'), data: 'disabled' })}
          ${rij({ ik: 'etages', titel: T('ht.hoogte'), zin: b?.hoogte ?? '', rechts: b?.gemeten ? T('ht.gemeten') : T('ht.geschat'), data: 'disabled' })}
          ${rij({ ik: 'kamers', titel: T('ht.huis.binnen'), zin: T('ht.huis.ruimtes', { n }), data: 'disabled' })}
          <h4>${esc(T('ht.huis.kijken'))}</h4>
          <div class="ht-twee twee"><button type="button" class="ht-klein${st.dicht ? '' : ' aan'}" data-ht="dicht" data-d="0">${esc(T('buiten.deurOpen'))}</button><button type="button" class="ht-klein${st.dicht ? ' aan' : ''}" data-ht="dicht" data-d="1">${esc(T('buiten.deurDicht'))}</button></div>
`;
      } else {
        const punten = t.apparaatPunten();
        const kies = st.kies?.soort === 'apparaat' ? t.st.apparaten.find((a) => a.id === st.kies.id) : null;
        const los = t.st.apparaten.filter((a) => !a.kamer);
        if (st.wapen?.apparaat || (kies && st.wapen?.lijst)) {
          const a = t.st.apparaten.find((x) => x.id === (st.wapen.apparaat ?? kies.id));
          s = `<header><h3>${esc(a.naam)}</h3><span>${esc(T('ht.app.waar'))}</span></header><p class="ht-zin">${esc(T('ht.uitleg.appWapen'))}</p>`;
          for (const e of t.huis.etages) {
            const ks = t.huis.kamers.filter((k) => k.etage === e.id && waar[k.id] && !t.vast?.includes(k.id));
            if (!ks.length) continue;
            s += `<h4>${esc(e.naam)}</h4><div class="ht-twee">${ks.map((k) => `<button type="button" class="ht-klein${a.ha === k.id ? ' tip' : ''}${a.kamer === k.id && !a.vliering ? ' aan' : ''}" data-ht="app-kamer" data-app="${esc(a.id)}" data-kamer="${esc(k.id)}">${esc(k.naam)}</button>`).join('')}</div>`;
          }
          // Buiten (besluit 269 en 317): de voordeur en wat er rond het huis is; een plek zonder ruimte komt erbij.
          // Een ruimte buiten met delen (de tuin met het terras en de border) onder zijn eigen kopje (18 november 2026).
          const groepen = [];
          // Wat al in de tekening van buiten staat, staat daar al bij de etage Buiten.
          for (const p of (ix?.plekken ?? []).filter((x) => !waar[x.waarde])) {
            const g = p.groep ?? T('ht.buiten.kop');
            const x = groepen.find(([y]) => y === g) ?? groepen[groepen.push([g, []]) - 1];
            x[1].push(p);
          }
          s += groepen.map(([g, ps]) => `<h4>${esc(g)}</h4><div class="ht-twee">${ps.map((p) => `<button type="button" class="ht-klein" data-ht="ix" data-actie="app-buiten" data-waarde="${esc(`${a.id}|${p.waarde}`)}">${esc(p.naam)}</button>`).join('')}</div>`).join('');
          // Op de vliering (besluit 362): geen kamer, wel een plek, zoals voor een omvormer.
          if (ix && t.huis.onderDak?.soort === 'vliering') s += `<h4>${esc(T('jehuis.dak'))}</h4><div class="ht-twee"><button type="button" class="ht-klein${a.vliering ? ' aan' : ''}" data-ht="ix" data-actie="app-vliering" data-waarde="${esc(a.id)}">${esc(T('ht.od.vliering'))}</button></div>`;
          if (a.ha) s += `<p class="ht-voet">${esc(T('ht.app.inHA', { naam: t.kamers[a.ha]?.naam ?? a.ha }))}</p>`;
          // Verbergen kan ook hier (18 november 2026): eerst alleen bij een apparaat dat al een kamer had.
          if (ix) s += `<div class="ht-onder">${rij({ ik: 'verborgen', titel: T('toev.verbergen'), zin: T('ht.app.verbergenZin'), data: `data-ht="ix" data-actie="verberg" data-waarde="${esc(a.id)}"` })}</div>`;
        } else if (kies && (kies.groep || (kies.leden?.length && st.apparaten.some((x) => x.groep === kies.id)))) {
          // Een groep of een lamp van een groep (besluit 373 en 403).
          s = lampgroepBlad(t, kies, punten, ix);
        } else if (kies) {
          const p = punten.find((x) => x.a.id === kies.id);
          // Een losse lamp heeft ook een soort (besluit 376), voor de tekening en Thuis.
          const lampKnop = (w) => `<button type="button" class="ht-klein${kies.lamp === w ? ' aan' : ''}" data-ht="lamp-soort" data-w="${w}" aria-pressed="${kies.lamp === w}">${esc(T(`ht.lamp.${w}`))}</button>`;
          const lampSoort = kies.soort === 'licht' ? `<h4>${esc(T('ht.lamp.soort'))}</h4><div class="ht-twee twee">${LAMP_SOORTEN.map(lampKnop).join('')}</div>` : '';
          // Een raam- of deursensor (besluit 403): op welke deur of welk raam hij zit, en wat SunArc daarmee doet.
          const opDeur = kies.soort === 'opening' && kies.raam && kies.plek?.etage === st.etage ? (v.openingen ?? []).find((o) => o.id === kies.raam) : null;
          const deurNaam = opDeur ? T(`ht.opening.${opDeur.soort}`) : '';
          const naarBuiten = opDeur ? ['raam', 'voordeur', 'achterdeur'].includes(opDeur.soort) || t.openingMuur(opDeur) === 2 : true;
          const sensorDeel = kies.soort !== 'opening' || !t.metOpeningen
            ? ''
            : `<h4>${esc(T('ht.sensor.zitOp'))}</h4>
              ${rij({ ik: 'deur', kleur: opDeur ? '#f7b548' : undefined, titel: opDeur ? deurNaam : T('ht.sensor.nogGeen'), zin: opDeur ? (t.kamers[kies.kamer]?.naam ?? '') : T('ht.sensor.sleep'), data: 'disabled' })}
              <p class="ht-zin">${esc(T(opDeur && !naarBuiten ? 'apparaten.sn.doetBinnen' : 'apparaten.sn.doetLeren'))}</p>
              ${opDeur ? `<div class="ht-onder">${rij({ ik: 'kruis', titel: T('ht.sensor.los'), zin: T('ht.sensor.losZin'), data: `data-ht="app-vrij" data-app="${esc(kies.id)}"` })}</div>` : ''}`;
          s = `<header><h3>${esc(kies.naam)}</h3><span>${esc(opDeur ? deurNaam : (t.kamers[kies.kamer]?.naam ?? T('ht.app.geenKamer')))}</span></header>
            ${lampSoort}
            ${sensorDeel}
            ${rij({ ik: t.kamers[kies.kamer]?.soort ?? 'kamer', titel: T('w.kamer'), zin: t.kamers[kies.kamer]?.naam ?? T('ht.app.nietGekozen'), rechts: '›', data: `data-ht="app-waar" data-app="${esc(kies.id)}"` })}
            ${rij({ ik: 'standaard', titel: T('ht.app.plek'), zin: kies.vliering ? T('ht.od.op') : p ? [t.zoneVan(p), t.plekNaam(p)].filter(Boolean).join(' · ') : T('ht.app.andereEtage'), rechts: p?.zelf ? T('ht.app.laatKiezen') : '', data: p?.zelf ? `data-ht="app-vrij" data-app="${esc(kies.id)}"` : 'disabled' })}
            ${rij({ ik: 'apparaat', titel: T('ht.app.openen'), rechts: '›', data: t.naar && kies.kamer ? `data-ht="openen" data-app="${esc(kies.id)}"` : 'disabled' })}
            ${bijBlad(kies)}
            ${ix ? `<div class="ht-onder">${rij({ ik: 'verborgen', titel: T('toev.verbergen'), zin: T('ht.app.verbergenZin'), data: `data-ht="ix" data-actie="verberg" data-waarde="${esc(kies.id)}"` })}</div>` : ''}`;
        } else if (st.zoom != null && v.ruimtes[st.zoom]) {
          const lijst = punten.filter((p) => p.ruimte === st.zoom);
          s = `<header><h3>${esc(t.naamVan(v.ruimtes[st.zoom]) ?? T('ht.vakZonderNaamKop'))}</h3><span>${esc(T('ht.apparaten', { n: lijst.length }))}</span></header>`;
          s += lijst.map((p) => rij({ ik: APP_ICOON[p.a.soort] ?? p.a.soort, kleur: APP_KLEUR[p.a.soort], titel: p.a.naam, zin: [t.zoneVan(p), t.plekNaam(p)].filter(Boolean).join(' · '), data: `data-ht="app" data-app="${esc(p.a.id)}"` })).join('') || `<p class="ht-zin">${esc(T('ht.app.leeg'))}</p>`;
          // Een radiator erbij (besluit 333), alleen binnen.
          const kamerZoom = v.ruimtes[st.zoom].kamer;
          if (kamerZoom && !etage.buiten) s += rij({ ik: 'verwarming', kleur: APP_KLEUR.radiator, titel: T('ht.app.radiatorErbij'), zin: T('ht.app.radiatorErbijZin'), data: `data-ht="radiator-erbij" data-kamer="${esc(kamerZoom)}"` });
          s += `<div class="ht-onder">${rij({ ik: 'terug', titel: T('ht.app.heleEtage'), zin: '', data: 'data-ht="uit"' })}</div>`;
        } else {
          s = `<header><h3>${esc(etage.naam)}</h3><span>${esc(T('ht.apparaten', { n: punten.length }))}</span></header>`;
          for (const km of hier.filter((x) => waar[x.id])) {
            const n = punten.filter((p) => p.ruimte === waar[km.id].id).length;
            s += rij({ ik: km.soort, titel: km.naam, zin: `${(km.zones ?? []).length > 1 && v.zones?.[km.id] ? `${T('ht.zones.aantal', { n: km.zones.length })} · ` : ''}${T('ht.apparaten', { n })}`, rechts: '›', data: `data-ht="zoom" data-id="${waar[km.id].id}"` });
          }
          // Een zone zonder eigen vak hoort bij het vak van zijn kamer (besluit 373), dat mist dus niet.
          const zonderVak = hier.filter((x) => (etage.buiten ? !waar[x.id] : !x.deelVan && !metVak(waar, x.id)));
          if (zonderVak.length) s += `<p class="ht-zin mist">${esc(T('ht.app.zonderVak', { namen: zonderVak.map((x) => x.naam).join(', ') }))}</p>${rij({ ik: 'kamers', titel: T('ht.app.naarKamers'), zin: '', rechts: '›', data: 'data-ht="naar-kamers"' })}`;
          s += `<div class="ht-onder">${los.length ? '' : `<p class="ht-voet">${esc(T('ht.app.allesKamer'))}</p>`}${t.huis.verborgen ? rij({ ik: 'verborgen', titel: T('toev.verborgen'), zin: T('ht.apparaten', { n: t.huis.verborgen }), rechts: '›', data: t.naar ? 'data-ht="verborgen"' : 'disabled' }) : ''}</div>`;
        }
      }
      el.innerHTML = s;
    };
    /** De klok voor de diepte van het afdak of de uitbouw: bewaren na even niets. */
    let afdakKlok = null;
    /** Een nieuwe diepte (0,4 tot 8 m, op de centimeter); na `ms` zonder nieuwe tik bewaart de dienst hem. */
    const afdakDiepZet = (n, ms) => {
      const st = t.st;
      st.afdakDiep = Math.round(Math.max(0.4, Math.min(8, n)) * 100) / 100;
      t.afdakZie();
      teken();
      clearTimeout(afdakKlok);
      afdakKlok = setTimeout(() => {
        st.gebouwBezig = true;
        teken();
        Promise.resolve(t.gebouw({ afdak: null, diep: st.afdakDiep })).finally(() => {
          st.gebouwBezig = false;
          teken();
        });
      }, ms);
    };
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ht]');
      if (!b || b.disabled) return;
      const d = b.dataset;
      const st = t.st;
      if (d.ht === 'noem') t.noem(st.kies.id, d.kamer ? { kamer: d.kamer } : { naam: d.naam, ...(d.soort ? { soort: d.soort } : {}) });
      else if (d.ht === 'noem-zone') t.noem(st.kies.id, { kamer: d.kamer, open: true });
      else if (d.ht === 'als-zone') {
        // Kamer of Zone: alleen de keus in het blad; de naam van het vak verandert pas als je iets kiest.
        st.alsZone = { id: st.kies.id, zone: d.w === 'zone' };
        t.ververs();
      }
      else if (d.ht === 'straat-opnieuw' && t.kijk) t.kijk({ alleen: 'osm' });
      else if (d.ht === 'kies-weg') t.kies(null);
      else if (d.ht === 'grens-open' || d.ht === 'grens-dicht') {
        // De erfgrens kiezen (stap 7): een ander blad in hetzelfde blad, de tekening blijft staan.
        st.grensOpen = d.ht === 'grens-open';
        teken();
      } else if (d.ht === 'grens-kies') {
        st.grensOpen = false;
        if (!t.kiesGrens(d.waarde)) teken();
      } else if (d.ht === 'grens-stap') {
        const r = global.erfGrens.randen(st.grens.punten)[Number(d.i)];
        if (!(r && t.grensRandLengte(r.i, Math.round((r.lengte + Number(d.d)) * 10) / 10))) teken();
      } else if (d.ht === 'grens-om') t.grensEromheen();
      else if (d.ht === 'grens-weg') t.haalBuitenWeg();
      else if (d.ht === 'bron') {
        // Stap 1: eerst de vraag; pas Wissel kiest de bron.
        st.zeker = d.bron === st.bron ? null : `bron:${d.bron}`;
        teken();
      } else if (d.ht === 'bron-ja') {
        st.zeker = null;
        t.kiesBron(d.bron);
      }
      else if (d.ht === 'wn-open' || d.ht === 'wn-dicht') {
        st.wnOpen = d.ht === 'wn-open';
        t.ververs();
      } else if (d.ht === 'woning') void t.indeling?.doe?.('woning', d.woning);
      else if (d.ht === 'buur') void t.indeling?.doe?.('buur', d.buur);
      else if (d.ht === 'garage') void t.indeling?.doe?.('garage', d.garage);
      else if (d.ht === 'flat') void t.indeling?.doe?.('flat', { wat: d.flat, d: Number(d.stap) });
      else if (d.ht === 'kijk') t.kijk?.();
      else if (d.ht === 'gebouw-terug') t.kies(null);
      else if (d.ht === 'straat-open' || d.ht === 'straat-dicht') {
        st.straatOpen = d.ht === 'straat-open';
        t.ververs();
      } else if (d.ht === 'straat-kies' && t.straat && !st.gebouwBezig) {
        st.gebouwBezig = true;
        teken();
        Promise.resolve(t.straat(d.kant)).finally(() => {
          st.gebouwBezig = false;
          teken();
        });
      }
      else if (d.ht === 'muur-heel' && st.kies?.run?.heel) {
        // De hele lijn langs alle kamers, zoals voor punt 7.
        const { heel, ...run } = st.kies.run;
        st.kies = { soort: 'muur', run: { ...run, van: heel.van, tot: heel.tot } };
        teken();
      } else if (d.ht === 'afdak-klopt') {
        t.afdakZie();
        t.kies(null);
      } else if (d.ht === 'afdak-diep' && t.afdakVak() && t.gebouw) {
        // Per tik 10 cm; na even niets bewaart de dienst het (en laadt de pagina opnieuw).
        const a = t.afdakVak().a;
        afdakDiepZet(a.diep + Number(d.d) * 0.1, 2000);
      } else if (d.ht === 'afdak-soort' && t.gebouw && !st.gebouwBezig) {
        t.afdakZie();
        st.gebouwBezig = true;
        teken();
        Promise.resolve(t.gebouw({ afdak: d.w })).finally(() => {
          st.gebouwBezig = false;
          teken();
        });
      } else if (['blok-kaart', 'afdak-nee'].includes(d.ht) && t.gebouw && !st.gebouwBezig) {
        // De maat van de kaart terug, en het afdak dat er niet is; de pagina bewaart en laadt opnieuw.
        const k = st.kies;
        const wat = d.ht === 'blok-kaart' ? { maat: k.id, kaart: true } : { afdak: 'nee' };
        st.gebouwBezig = true;
        teken();
        Promise.resolve(t.gebouw(wat)).finally(() => {
          st.gebouwBezig = false;
          teken();
        });
      }
      else if (d.ht === 'opening-plaats') t.plaatsOpening(d.soort);
      else if (d.ht === 'opening-breed') t.openingBreed(Number(d.d));
      else if (d.ht === 'opening-zet') t.openingZet(d.wat, d.w);
      else if (d.ht === 'opening-weg') t.openingWeg();
      else if (d.ht === 'radiator-erbij') t.radiatorErbij(d.kamer);
      else if (d.ht === 'trap') t.zetTrap(st.kies.id, d.r);
      else if (d.ht === 'trap-onder') t.zetTrapOnder(st.kies.id, d.w ?? '');
      else if ((d.ht === 'gebouw-dak' || d.ht === 'gebouw-nok') && t.gebouw && !st.gebouwBezig) {
        st.gebouwBezig = true;
        teken();
        const ook = d.ook ? { ook: d.ook.split(',') } : {};
        Promise.resolve(t.gebouw(d.ht === 'gebouw-nok' ? { dak: d.id, nok: true, ...ook } : { dak: d.id, dakvorm: d.dakvorm, ...ook })).finally(() => {
          st.gebouwBezig = false;
          teken();
        });
      }
      else if (d.ht === 'naar-buiten' && t.erfEtage()) t.zetEtage(t.erfEtage());
      else if (d.ht === 'naar-binnen' || d.ht === 'naar-vorm') {
        const binnen = t.huis.beneden ?? t.huis.etages.filter((e) => !e.buiten).at(-1)?.id;
        t.st.kies = null;
        t.zetEtage(binnen);
        if (d.ht === 'naar-vorm') t.zetStand('vorm');
      }
      else if (d.ht === 'gebouw-hoort' && t.gebouw && !st.gebouwBezig && st.kies?.id) {
        // Binnen of buiten: de dienst bewaart het bij het gebouw; de pagina tekent daarna opnieuw.
        st.gebouwBezig = true;
        teken();
        Promise.resolve(t.gebouw({ hoort: st.kies.id, bij: d.bij })).finally(() => {
          st.gebouwBezig = false;
          teken();
        });
      }
      else if (d.ht === 'gebouw-vleugel' && t.gebouw && !st.gebouwBezig && st.kies?.id) {
        // Hoogte: de dienst bewaart het bij het gebouw; de pagina tekent daarna opnieuw, ook de etages erboven.
        st.gebouwBezig = true;
        teken();
        Promise.resolve(t.gebouw({ vleugel: st.kies.id, aan: d.aan === '1', ...(d.ook ? { ook: d.ook.split(',') } : {}) })).finally(() => {
          st.gebouwBezig = false;
          teken();
        });
      }
      else if (d.ht === 'deel-erbij' && t.gebouw) t.deelErbij(d.los === '1');
      else if (d.ht === 'erf-huis' && st.kies?.soort === 'ruimte') t.erfNaarHuis(st.kies.id);
      else if (d.ht === 'naar-dak' && d.id) t.naarDak(d.id);
      else if (d.ht === 'naar-kamers' && d.id) t.naarKamers(d.id);
      else if (d.ht === 'kies-deel') t.kies({ soort: 'blok', id: d.id });
      else if ((d.ht === 'deel-soort' || d.ht === 'erf-soort') && t.gebouw && !st.gebouwBezig && b.getAttribute('aria-pressed') !== 'true') {
        // Gewoon, glas of open (bij Dak), of wat een gebouw op het erf is: een andere soort, die de dienst bewaart.
        const ids = d.ht === 'deel-soort' ? d.ids.split(',') : [st.kies?.blok ?? st.kies?.id];
        const wordt = d.w === 'gewoon' ? 'uitbouw' : d.w;
        st.gebouwBezig = true;
        teken();
        Promise.resolve(t.gebouw({ anders: ids, wordt, bij: d.ht === 'deel-soort' ? 'binnen' : 'buiten' })).finally(() => {
          st.gebouwBezig = false;
          teken();
        });
      }
      else if (d.ht === 'gebouw-weg-vraag' || d.ht === 'panelen-niet') {
        st.panelenVraag = d.ht === 'gebouw-weg-vraag' ? (st.kies?.blok ?? st.kies?.id ?? null) : null;
        teken();
      }
      else if (d.ht === 'gebouw-weg' && t.gebouw && !st.gebouwBezig) {
        st.gebouwBezig = true;
        st.panelenVraag = null;
        teken();
        const wat = { weg: st.kies.blok ?? st.kies.id, ...(d.panelen ? { panelen: d.panelen } : {}) };
        t.blokWeg(wat.weg);
        Promise.resolve(t.gebouw(wat)).finally(() => {
          st.gebouwBezig = false;
          teken();
        });
      }
      else if (d.ht === 'weg') t.haalWeg(st.kies.id);
      else if (d.ht === 'dicht') {
        st.dicht = d.d === '1';
        t.teken();
        teken();
      } else if (d.ht === 'hoort') t.voegSamen(Number(d.bij), st.kies.id);
      else if (d.ht === 'muur-weg') t.muurWeg();
      else if (d.ht === 'grens') t.grensOpen(d.w === 'open');
      else if (d.ht === 'muur-stap') t.muurZet(st.kies.run.op + Number(d.d));
      else if (d.ht === 'indeling') t.kiesIndeling(Number(d.i));
      else if (d.ht === 'beneden') t.zoalsBeneden();
      else if (d.ht === 'leeg') t.leeg();
      else if (d.ht === 'van-kaart') t.vanKaart();
      else if (d.ht === 'kapel-erbij') t.kapelErbij();
      else if (d.ht === 'kapel-keus') t.kapelKeus(d.wat, d.waarde);
      else if (d.ht === 'kapel-zet') t.kapelZet();
      else if (d.ht === 'kapel-niet') t.kapelNiet();
      else if (d.ht === 'kapel-anders') t.kapelAnders(Number(d.i), d.wat, Number(d.d ?? 0));
      else if (d.ht === 'kapel-weg') t.kapelWeg(Number(d.i));
      else if (d.ht === 'kamer') {
        const w = t.kamerPlek()[d.kamer];
        if (w) t.kies({ soort: 'ruimte', id: w.id });
        else t.wapen(st.wapen?.kamer === d.kamer ? null : { kamer: d.kamer });
      } else if (d.ht === 'ruimte') t.kies({ soort: 'ruimte', id: Number(d.id) });
      else if (d.ht === 'zoom') t.zoom(Number(d.id));
      else if (d.ht === 'uit') t.zoom(null);
      else if (d.ht === 'app') t.kies({ soort: 'apparaat', id: d.app });
      else if (d.ht === 'app-waar') {
        st.wapen = { lijst: true };
        teken();
      } else if (d.ht === 'app-kamer') t.zetApparaat(d.app, d.kamer, null);
      else if (d.ht === 'lamp-soort') t.zetLamp(st.kies.id, d.w);
      else if (d.ht === 'lamp-apart') t.zetApart(st.kies.id, d.w === 'apart');
      else if (d.ht === 'app-vrij') t.zetApparaat(d.app, st.apparaten.find((a) => a.id === d.app).kamer, null);
      else if (d.ht === 'openen') t.naar('apparaat', st.apparaten.find((a) => a.id === d.app));
      else if (d.ht === 'verborgen') {
        if (t.indeling) t.toonBlad('verborgen');
        else t.naar('verborgen');
      } else if (d.ht === 'kamer-zeker') {
        st.zeker = d.kamer || null;
        teken();
      } else if (d.ht === 'blad') {
        st.zeker = null;
        t.toonBlad(d.blad || null);
      }
      else if (d.ht === 'ix' && t.indeling) Promise.resolve(t.indeling.doe(d.actie, d.waarde)).finally(() => teken());
      else if (d.ht === 'naar-kamers') t.zetStand('kamers');
      else if (d.ht === 'naar-apparaten') t.zetStand('apparaten');
      else if (d.ht === 'anders') {
        st.anders = Number(d.id);
        teken();
      }
      else if (d.ht === 'naar-dak') {
        st.blad = null;
        t.zetStand('dak');
      } else if (d.ht === 'naar-app') {
        t.zetStand('apparaten');
        t.kies({ soort: 'apparaat', id: d.app });
      }
    });
    el.addEventListener('change', (e) => {
      const ixVeld = e.target.closest('[data-ht-ix]');
      if (ixVeld && t.indeling) {
        const w = ixVeld.value.trim().replace(/\s+/g, ' ');
        ixVeld.blur();
        const waarde = ixVeld.dataset.kamer ? { kamer: ixVeld.dataset.kamer, w } : w;
        Promise.resolve(t.indeling.doe(ixVeld.dataset.htIx, waarde)).finally(() => teken());
        return;
      }
      const naam = e.target.closest('[data-ht-naam]');
      if (naam) {
        const tekst = naam.value.trim().replace(/\s+/g, ' ');
        naam.blur();
        // De soort uit de naam (een badkamer is geen berging); wat de dienst niet als soort kent, leest het tekenen weer uit de naam.
        const soort = soortUitNaam(tekst);
        // Een naam die in Home Assistant al een kamer of een gebied is: dan is dit die kamer.
        const etage = t.huis.etages.find((x) => x.id === t.st.etage);
        const ha = tekst && t.st.kies?.soort === 'ruimte' && t.indeling?.gegevens() ? uitHa(t, etage).naam(tekst) : null;
        if (ha) void t.indeling.doe(ha.actie, ha.waarde);
        else if (tekst && t.st.kies?.soort === 'ruimte') t.noem(t.st.kies.id, { naam: tekst, ...(BEWAAR_SOORTEN.includes(soort) ? { soort } : {}) });
        return teken();
      }
      // De diepte van een uitbouw of afdak, getypt: tot op de centimeter (punt 9 van Lent).
      const af = e.target.closest('[data-ht-afdak]');
      if (af) {
        const n = Number(af.value.replace(',', '.'));
        af.blur();
        if (Number.isFinite(n) && t.afdakVak() && t.gebouw) afdakDiepZet(n, 0);
        else teken();
        return;
      }
      const gr = e.target.closest('[data-ht-grens]');
      if (gr) {
        const n = Number(gr.value.replace(',', '.'));
        gr.blur();
        if (!(Number.isFinite(n) && t.grensRandLengte(Number(gr.dataset.htGrens), n))) teken();
        return;
      }
      const inp = e.target.closest('[data-ht-maat]');
      if (!inp) return;
      const n = Number(inp.value.replace(',', '.'));
      const nul = Number(inp.dataset.nul);
      inp.blur();
      if (Number.isFinite(n)) t.muurZet(nul + Math.round(n / CEL));
      teken();
    });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.matches('[data-ht-maat], [data-ht-naam], input[data-ht-ix], [data-ht-grens], [data-ht-afdak]')) e.target.blur();
    });
    t.op(teken);
    teken();
  }

  /** De etages als het huis opzij: tik een laag aan. */
  function stapel(el, t) {
    const teken = () => {
      const waar = t.kamerPlek();
      const erf = t.huis.etages.find((e) => e.buiten);
      /*
       * Stap 4 (besluit 369, vaste regel uit het rapport over Je huis): de balk toont alleen wat bij de tab hoort. Bij
       * Erf geen balk; Buiten alleen bij Apparaten; de vliering alleen bij Dak. Een tik verandert nooit van tab.
       */
      const tab = t.st.stand === 'kamers' && erf && t.st.etage === erf.id ? 'erf' : t.st.stand;
      el.hidden = tab === 'erf';
      if (tab === 'erf') {
        el.innerHTML = '';
        return;
      }
      const zonderBuiten = erf ? t.huis.kamers.filter((k) => k.etage === erf.id && !t.vast?.includes(k.id) && !waar[k.id]).length : 0;
      const binnen = t.huis.etages.filter((e) => !e.buiten);
      // Een appartement (20 november 2026): de woning in het gebouw, met de verdiepingen erboven en eronder grijs.
      const wd = global.woningDeel;
      const flat = wd && t.huis.woning?.soort === 'appartement' ? wd.flatVan(t.huis.woning) : null;
      const vloeren = (van, tot) => {
        const n = [];
        for (let i = van; i >= tot; i--) n.push(i);
        const rij = (x) => `<span class="ht-vloer">${esc(typeof x === 'number' ? wd.vloer(x) : x)}</span>`;
        return n.length <= 3 ? n.map(rij).join('') : rij(n[0]) + rij(T('wn.gebouwNog', { n: n.length - 2 })) + rij(n.at(-1));
      };
      const boven = flat ? flat.verdieping + binnen.length : 0;
      el.innerHTML = `<div class="ht-dak${flat ? ' plat' : ''}" aria-hidden="true"></div>${flat ? vloeren(boven + flat.erboven - 1, boven) : ''}${!flat && tab === 'dak' && t.huis.onderDak?.soort === 'vliering' ? `<div class="ht-laag vliering"><b>${esc(T('ht.od.vliering'))}</b><small>${esc(T('ht.od.geenKamer'))}</small></div>` : ''}${binnen
        .map((e, i) => {
          // Een zone zonder eigen vak hoort bij het vak van zijn kamer (besluit 373): die telt niet mee.
          const zonder = t.huis.kamers.filter((k) => k.etage === e.id && !k.deelVan && !metVak(waar, k.id)).length;
          const zin = t.st.stand === 'vorm' ? T('ht.stapel.hoog', { maat: nl(e.hoogte ?? 2.8) }) : zonder && t.st.stand === 'kamers' ? T('ht.zonderPlek', { n: zonder }) : T('ht.kamers', { n: t.huis.kamers.filter((k) => k.etage === e.id && !k.deelVan).length + eigenKamers(t, e.id) });
          return `<button type="button" class="ht-laag${e.id === t.st.etage ? ' aan' : ''}" data-etage="${esc(e.id)}" aria-pressed="${e.id === t.st.etage}"><b>${esc(e.kort ?? e.naam)}</b><small>${esc(flat ? `${wd.vloer(boven - 1 - i)} · ${zin}` : zin)}</small>${zonder && t.st.stand === 'kamers' ? '<i></i>' : ''}</button>`;
        })
        .join('')}${flat ? vloeren(flat.verdieping - 1, 0) : ''}<div class="ht-grond" aria-hidden="true"></div>${erf && tab !== 'apparaten' ? '' : erf
        // Buiten als eigen tekening: een etage zoals de andere, bij Apparaten (stap 4: bij Kamers is het de tab Erf).
        ? `<button type="button" class="ht-laag buiten${t.st.etage === erf.id ? ' aan' : ''}" data-etage="${esc(erf.id)}" aria-pressed="${t.st.etage === erf.id}"><b>${esc(flat ? T('wn.balkon') : (erf.kort ?? erf.naam))}</b><small>${esc(zonderBuiten && t.st.stand === 'kamers' ? T('ht.zonderPlek', { n: zonderBuiten }) : T(flat ? 'wn.balkonZin' : 'ht.stapel.buitenZin'))}</small>${zonderBuiten && t.st.stand === 'kamers' ? '<i></i>' : ''}</button>`
        : `<button type="button" class="ht-laag buiten${t.st.blad?.naam === 'buiten' ? ' aan' : ''}" ${t.indeling ? 'data-buiten-blad' : 'disabled'}><b>${esc(T(flat ? 'wn.balkon' : 'ht.buiten.kop'))}</b><small>${esc(T(flat ? 'wn.balkonZin' : 'ht.stapel.buitenZin'))}</small></button>`}`;
    };
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-etage]');
      // De etage die al gekozen is, nog eens aantikken: zijn blad (naam, dak, volgorde); buiten wat er rond het huis is.
      if (b && t.indeling && b.dataset.etage === t.st.etage && !t.st.blad) t.toonBlad(t.huis.etages.find((x) => x.id === b.dataset.etage)?.buiten ? 'buiten' : 'etage');
      else if (b) {
        t.st.blad = null;
        t.zetEtage(b.dataset.etage);
      }
      if (e.target.closest('[data-buiten-blad]')) t.toonBlad('buiten');
    });
    t.op(teken);
    teken();
  }

  /**
   * De strook onder de tekening bij Apparaten: wat nog geen kamer heeft. Sleep
   * een apparaat de tekening in, of tik het aan en dan de kamer.
   */
  function strook(el, t) {
    let sleep = null;
    const teken = () => {
      // Onder de vinger blijft de strook staan: opnieuw tekenen zou het gesleepte apparaat weghalen.
      if (sleep) return;
      const los = t.st.apparaten.filter((a) => !a.kamer);
      el.hidden = t.st.stand !== 'apparaten' || !los.length;
      el.innerHTML = `<div class="ht-n"><b>${los.length}</b><span>${esc(T('ht.strook.zonder'))}</span></div>${los.map((a) => `<button type="button" class="ht-los${t.st.wapen?.apparaat === a.id ? ' aan' : ''}" data-los="${esc(a.id)}" style="color: ${APP_KLEUR[a.soort] ?? '#eef3f7'}"><span class="ik">${ik(APP_ICOON[a.soort] ?? a.soort)}</span><span class="t"><b>${esc(a.naam)}</b><small>${esc(a.ha ? T('ht.strook.ha', { naam: t.kamers[a.ha]?.naam ?? a.ha }) : T(a.soort === 'opening' && t.metOpeningen ? 'ht.strook.sleepDeur' : 'ht.strook.sleep'))}</small></span></button>`).join('')}`;
    };
    el.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-los]');
      if (!b || e.button > 0 || sleep) return;
      // De strook zelf houdt de vinger vast, niet de knop: die mag opnieuw getekend worden.
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // Zonder vasthouden werkt het binnen de strook nog steeds.
      }
      sleep = { b, id: b.dataset.los, x: e.clientX, y: e.clientY, kaart: null, vinger: e.pointerType !== 'mouse' };
    });
    el.addEventListener('pointermove', (e) => {
      if (!sleep) return;
      if (!sleep.kaart) {
        if (Math.hypot(e.clientX - sleep.x, e.clientY - sleep.y) < 10) return;
        sleep.kaart = sleep.b.cloneNode(true);
        sleep.kaart.classList.add('zweeft');
        document.body.append(sleep.kaart);
        sleep.b.classList.add('weg');
      }
      // Boven de vinger, zodat je ziet waar het neerkomt.
      const y = e.clientY - (sleep.vinger ? 46 : 0);
      sleep.kaart.style.transform = `translate(${e.clientX}px, ${y}px) translate(-50%, -50%)`;
      sleep.px = e.clientX;
      sleep.py = y;
      t.zweef(e.clientX, y, t.st.apparaten.find((a) => a.id === sleep.id)?.soort === 'opening');
    });
    const klaar = (e, afgebroken) => {
      if (!sleep) return;
      const s = sleep;
      sleep = null;
      s.kaart?.remove();
      s.b.classList.remove('weg');
      t.zweef(null);
      if (afgebroken) return teken();
      if (!s.kaart) {
        // Getikt: dan de kamer kiezen, in de tekening of in het blad.
        t.wapen(t.st.wapen?.apparaat === s.id ? null : { apparaat: s.id });
        return;
      }
      // Een raam- of deursensor klikt vast op de deur of het raam waar hij losgelaten wordt (besluit 403).
      const deur = t.metOpeningen && t.st.apparaten.find((a) => a.id === s.id)?.soort === 'opening' ? t.deurOp(s.px, s.py) : null;
      if (deur) return t.zetOpDeur(s.id, deur);
      const w = t.plekOp(s.px, s.py);
      if (w) t.zetApparaat(s.id, w.kamer, w.plek);
      else teken();
    };
    el.addEventListener('pointerup', (e) => klaar(e, false));
    el.addEventListener('pointercancel', (e) => klaar(e, true));
    t.op(teken);
    teken();
  }

  /** De zin onder de tekening: wat je hier kunt, of wat er nu gebeurt. */
  function uitleg(t) {
    const st = t.st;
    const a = t.bezig();
    if (a?.type === 'muur') return a.gelijk ? T('ht.uitleg.opLijn') : T('ht.uitleg.muurLos');
    if (['verplaats', 'vak', 'apparaat', 'opening'].includes(a?.type)) return T('ht.uitleg.openingLos');
    if (st.stand === 'huis') return T('ht.uitleg.huis');
    if (st.stand === 'vorm' && t.huis.kijk?.bezig) return T('ht.zoek.zin');
    if (st.stand === 'vorm' && st.kies?.soort === 'blok' && t.gebouw) return T('ht.uitleg.deel');
    if (st.stand === 'vorm' && st.kies?.soort === 'nieuw') return T('ht.uitleg.nieuwDeel');
    if (st.stand === 'vorm') return T('ht.uitleg.vorm');
    if (metDoorsnede(t)) return T(`ht.od.uitleg.${t.huis.onderDak.soort}`);
    if (st.stand === 'dak') return T(a?.type === 'kapel' || st.kies?.soort === 'kapel' ? 'ht.uitleg.dakKapel' : st.kies?.soort === 'blok' ? 'ht.uitleg.dakDeel' : 'ht.uitleg.dak');
    if (st.stand === 'kamers') {
      if (st.wapen?.kamer) return T('ht.uitleg.wapen', { naam: t.kamers[st.wapen.kamer].naam.toLowerCase() });
      if (st.kies?.soort === 'ruimte' && !st.kies.los && t.verplaatsbaar(st.kies.id)) return T('ht.uitleg.greep');
      if (st.kies?.soort === 'opening') return T('ht.uitleg.opening');
      if (st.kies?.soort === 'muur' && st.kies.run?.soort === 2) return T('ht.uitleg.buitenmuur');
      if (st.kies?.soort === 'muur') return T('ht.uitleg.muur');
      // Buiten (19 november 2026): de oprit, de tuin en hun delen; het huis aantikken is naar binnen.
      if (t.huis.etages.find((e) => e.id === st.etage)?.buiten) return T('ht.uitleg.buiten');
      return T('ht.uitleg.kamers');
    }
    if (st.wapen?.apparaat) return T('ht.uitleg.appWapen');
    if (st.zoom != null) return T('ht.uitleg.appZoom');
    if (t.huis.etages.find((e) => e.id === st.etage)?.buiten) return T('ht.uitleg.appBuiten');
    return T('ht.uitleg.apparaten');
  }

  global.htBlad = { metDoorsnede, dakDoorsnede, bijBlad, uitHa, erfNamen, STRAAT_KANTEN, straatPlaatje, straatRij, straatBlad, weetDeel, rij, vermelding, dakDeel, doorsnede, kantNaam, etageNaam, dakBlad, metOpeningenVan, indelingBlad, kamerIndeling, paneel, stapel, strook, uitleg };
})(typeof window !== 'undefined' ? window : globalThis);
