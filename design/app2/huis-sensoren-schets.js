/*
 * Je huis › Apparaten: een deur- of raamsensor naar zijn deur of raam slepen,
 * en een lampgroep als één lamp of elke lamp apart (schets, 16 december 2026).
 * Voor Wand-Huis-Sensoren en Tel-Huis-Sensoren.
 *
 * Aanleiding: de Sensor voordeur van Ricardo (SONOFF Contact sensor, klasse
 * door) heeft in Home Assistant geen gebied, dus SunArc zet hem nergens: hij
 * staat niet in een kamer, niet op Thuis en het leren weet niet dat de deur
 * openstond. En de Plafonnière hal (3 spots) staat bij Apparaten als één lamp
 * om uit te klappen, maar hier altijd als drie losse lampen.
 *
 * Het huis is de begane grond van Ricardo (dezelfde maten en deuren als
 * Wand-Huis-Deuren), met de apparaten die er echt staan.
 *
 *   (zonder)   twee sensoren nog zonder plek in de strook
 *   #slepen    de deursensor onderweg: elke deur en elk raam licht op
 *   #gekoppeld de sensor zit op de voordeur, het blad zegt wat hij doet
 *   #open      dezelfde, met de voordeur open (7 minuten)
 *   #samen     de Plafonnière hal aangetikt: als één lamp, met het getal 3
 *   #groep     dezelfde groep, door de bewoner op elke lamp apart gezet
 *
 * Keuzes van Ricardo (16 december 2026): een lampgroep staat altijd eerst
 * als één lamp, de bewoner maakt er zelf losse lampen van; het getal laat
 * zien dat het een groep is. Een open binnendeur staat op Thuis, maar alleen
 * een deur naar buiten, een pui of een raam telt mee bij het leren.
 */
(function (global) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // Een contactsensor: het lijf en de magneet ernaast.
  const CONTACT = '<rect x="4.5" y="5" width="8" height="14" rx="2"/><rect x="14.5" y="7.5" width="5" height="9" rx="1.6"/><path d="M8.5 9v2"/>';
  const binnen = (n) => (n === 'contact' ? CONTACT : global.iconen.binnen(n));
  const ik = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${binnen(n)}</svg>`;
  const WIJS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M12 10.5V9a1.5 1.5 0 0 1 3 0v2"/><path d="M15 11a1.5 1.5 0 0 1 3 0v3.5c0 3.6-2.2 6-5.6 6-2.4 0-3.7-.9-5-2.9L5 14.3c-.6-1 .6-2.2 1.6-1.4L9 15"/></svg>';
  const stand = (location.hash.slice(1) || 'zonder').split('/')[0];
  const opDeur = stand === 'gekoppeld' || stand === 'open';
  // Een lampgroep staat eerst als één lamp (keuze 16 december); alleen bij #groep apart.
  const samen = stand !== 'groep';

  // De begane grond in meters: u naar rechts, v naar achteren (de straat bij v = 0).
  const B = 5.6;
  const D = 9.9;
  const KAMERS = [
    { naam: 'Woonkamer', u: 0, v: 0, b: B, d: D, tint: '120 190 255', kop: [B / 2, 2.6] },
    { naam: 'Hal', u: 0, v: 4.6, b: 3.6, d: 1.7, tint: '200 210 220', kop: [1.5, 4.95] },
    { naam: 'Trap', u: 0, v: 3.0, b: 1.3, d: 1.6, tint: '200 210 220' },
    { naam: 'Toilet', u: 1.3, v: 3.0, b: 2.3, d: 1.6, tint: '140 200 230' },
  ];
  const OPENINGEN = [
    { id: 'voordeur', naam: 'Voordeur', soort: 'voordeur', as: 'u', op: 0, van: 5.0, tot: 6.0, scharnier: 1, kant: 1 },
    { id: 'hal', naam: 'Deur hal', soort: 'deur', as: 'u', op: 3.6, van: 5.1, tot: 5.9, scharnier: 0, kant: 1 },
    { id: 'toilet', naam: 'Deur toilet', soort: 'deur', as: 'v', op: 4.6, van: 2.4, tot: 3.1, scharnier: 1, kant: -1 },
    { id: 'pui', naam: 'Schuifpui', soort: 'schuifpui', as: 'v', op: D, van: 0.8, tot: 4.0, schuift: 0 },
    { id: 'raam1', naam: 'Raam links', soort: 'raam', as: 'v', op: 0, van: 0.5, tot: 2.5 },
    { id: 'raam2', naam: 'Raam rechts', soort: 'raam', as: 'v', op: 0, van: 3.1, tot: 5.1 },
  ];
  const KLEUR = { raam: '#a9e6ff', voordeur: '#f7b548', deur: '#dfe6ec', schuifpui: '#a9e6ff' };
  const APP = { licht: '#f7b548', airco: '#6fd3ff', thermostaat: '#ff9a6b', screen: '#6fd3ff', rook: '#ff9a6b', contact: '#9cc0e4', beweging: '#a99cff' };

  // De apparaten die er echt staan, op hun plek (u, v).
  const SPOTS = [
    { naam: 'Spot 1 hal', u: 1.3, v: 5.75 },
    { naam: 'Spot 2 hal', u: 2.05, v: 5.75 },
    { naam: 'Spot hal 3', u: 2.8, v: 5.75 },
  ];
  const APPARATEN = [
    { soort: 'licht', naam: 'Plafonnière', u: 4.2, v: 1.6 },
    { soort: 'licht', naam: 'Plafonnière keuken', u: 2.8, v: 8.4 },
    { soort: 'licht', naam: 'Sfeerverlichting', u: 0.8, v: 7.4 },
    { soort: 'airco', naam: 'Airco woonkamer', u: 5.25, v: 7.2 },
    { soort: 'thermostaat', naam: 'Beneden', u: 3.95, v: 4.2 },
    { soort: 'screen', naam: 'Screen klein', u: 1.5, v: 0.32 },
    { soort: 'screen', naam: 'Screen groot', u: 4.1, v: 0.32 },
    { soort: 'rook', naam: 'Rookmelder entree', u: 2.55, v: 4.95 },
    // In Home Assistant zonder gebied, maar in Je huis al in de hal gezet.
    { soort: 'beweging', naam: 'Bewegingssensor entree', u: 3.25, v: 4.95 },
  ];

  /* ---------------------------------------------------------- de plattegrond */

  function plattegrond(svg, wand) {
    const r = svg.getBoundingClientRect();
    const W = r.width || 600;
    const H = r.height || 500;
    const k = Math.min((W - 140) / B, (H - 70) / D);
    const x0 = (W - B * k) / 2 + (wand ? 20 : 14);
    const y0 = (H - D * k) / 2 + 2;
    const X = (u) => x0 + u * k;
    const Y = (v) => y0 + (D - v) * k;
    const P = (o, langs, uit) => (o.as === 'u' ? [X(o.op + uit), Y(langs)] : [X(langs), Y(o.op + uit)]);
    const R = wand ? 13 : 10.5;
    const fs = wand ? 13 : 10.5;
    let s = '';
    for (const q of KAMERS) s += `<rect x="${X(q.u)}" y="${Y(q.v + q.d)}" width="${q.b * k}" height="${q.d * k}" fill="rgb(${q.tint} / ${q.naam === 'Woonkamer' ? 0.14 : 0.22})"/>`;
    const muur = (a, b, c, d2) => `<line x1="${X(a)}" y1="${Y(b)}" x2="${X(c)}" y2="${Y(d2)}" stroke="#c9d3dc" stroke-width="3" stroke-linecap="square"/>`;
    s += muur(0, 3.0, 3.6, 3.0) + muur(0, 4.6, 3.6, 4.6) + muur(0, 6.3, 3.6, 6.3) + muur(3.6, 3.0, 3.6, 6.3) + muur(1.3, 3.0, 1.3, 4.6);
    s += `<rect x="${X(0)}" y="${Y(D)}" width="${B * k}" height="${D * k}" fill="none" stroke="#eef3f7" stroke-width="5"/>`;
    s += `<line x1="${X(B)}" y1="${Y(0)}" x2="${X(B)}" y2="${Y(D)}" stroke="#ffb07a" stroke-width="6"/><line x1="${X(B)}" y1="${Y(0)}" x2="${X(B)}" y2="${Y(D)}" stroke="#0b1424" stroke-width="6" stroke-dasharray="3 4"/>`;
    for (let i = 1; i < 6; i++) s += `<line x1="${X(0.1)}" y1="${Y(3.0 + i * 0.27)}" x2="${X(1.2)}" y2="${Y(3.0 + i * 0.27)}" stroke="rgb(255 255 255 / 0.25)" stroke-width="1.2"/>`;

    // Bij het slepen: elke deur en elk raam licht op, de dichtstbijzijnde het sterkst.
    if (stand === 'slepen') {
      for (const o of OPENINGEN) {
        const doel = o.id === 'voordeur';
        const [ax, ay] = P(o, o.van - 0.15, 0);
        const [bx, by] = P(o, o.tot + 0.15, 0);
        const dik = doel ? 22 : 16;
        s += `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="rgb(111 211 255 / ${doel ? 0.5 : 0.18})" stroke-width="${dik}" stroke-linecap="round"/>`;
        if (doel) s += `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="#6fd3ff" stroke-width="${dik}" stroke-linecap="round" fill="none" opacity="0.9" stroke-dasharray="0" style="mix-blend-mode: screen" stroke-opacity="0.25"/>`;
      }
    }

    for (const o of OPENINGEN) {
      const breed = o.tot - o.van;
      const kleur = KLEUR[o.soort];
      s += `<line x1="${P(o, o.van, 0)[0]}" y1="${P(o, o.van, 0)[1]}" x2="${P(o, o.tot, 0)[0]}" y2="${P(o, o.tot, 0)[1]}" stroke="#1a2740" stroke-width="${o.op === 0 || o.op === D || o.op === B ? 7 : 5}"/>`;
      if (o.soort === 'raam') {
        for (const e of [-0.06, 0.06]) s += `<line x1="${P(o, o.van, e)[0]}" y1="${P(o, o.van, e)[1]}" x2="${P(o, o.tot, e)[0]}" y2="${P(o, o.tot, e)[1]}" stroke="${kleur}" stroke-width="1.8"/>`;
      } else if (o.soort === 'schuifpui') {
        const mid = (o.van + o.tot) / 2;
        s += `<line x1="${P(o, o.van, -0.07)[0]}" y1="${P(o, o.van, -0.07)[1]}" x2="${P(o, mid + 0.15, -0.07)[0]}" y2="${P(o, mid + 0.15, -0.07)[1]}" stroke="${kleur}" stroke-width="2.4"/>`;
        s += `<line x1="${P(o, mid - 0.15, 0.07)[0]}" y1="${P(o, mid - 0.15, 0.07)[1]}" x2="${P(o, o.tot, 0.07)[0]}" y2="${P(o, o.tot, 0.07)[1]}" stroke="${kleur}" stroke-width="2.4"/>`;
      } else {
        const open = stand === 'open' && o.id === 'voordeur';
        const scharnier = o.scharnier ? o.tot : o.van;
        const [hx, hy] = P(o, scharnier, 0);
        // Open: het blad staat ver open en het vlak waar hij draait is oranje.
        const hoek = open ? 1 : 1;
        const [lx, ly] = P(o, scharnier, o.kant * breed * hoek);
        const [sx, sy] = P(o, o.scharnier ? scharnier - breed : scharnier + breed, 0);
        const veeg = ((o.as === 'u') === (o.kant > 0)) !== !!o.scharnier ? 1 : 0;
        if (open) s += `<path d="M${hx} ${hy}L${sx} ${sy}A${breed * k} ${breed * k} 0 0 ${veeg} ${lx} ${ly}Z" fill="rgb(255 122 77 / 0.22)"/>`;
        const blad = open ? '#ff7a4d' : opDeur && o.id === 'voordeur' ? '#f7b548' : kleur;
        s += `<line x1="${hx}" y1="${hy}" x2="${lx}" y2="${ly}" stroke="${blad}" stroke-width="${open ? 3.4 : 2}" stroke-linecap="round"/>`;
        s += `<path d="M${sx} ${sy}A${breed * k} ${breed * k} 0 0 ${veeg} ${lx} ${ly}" fill="none" stroke="${open ? '#ff7a4d' : kleur}" stroke-width="${open ? 1.8 : 1.3}" ${open ? '' : 'stroke-dasharray="3 3"'} opacity="0.85"/>`;
      }
    }

    // De namen van de kamers.
    for (const q of KAMERS) {
      const [cu, cv] = q.kop ?? [q.u + q.b / 2, q.v + q.d / 2];
      s += `<text x="${X(cu)}" y="${Y(cv) + 4}" text-anchor="middle" font-family="Figtree, sans-serif" font-size="${fs}" font-weight="700" fill="rgb(255 255 255 / 0.75)">${q.naam}</text>`;
    }
    s += `<text x="${X(B / 2)}" y="${Y(D) - 12}" text-anchor="middle" font-family="Figtree, sans-serif" font-size="11" font-weight="700" fill="rgb(255 255 255 / 0.45)">TUIN</text>`;
    s += `<text x="${X(0) - 10}" y="${Y(8.2) + 4}" text-anchor="end" font-family="Figtree, sans-serif" font-size="11" font-weight="700" fill="rgb(255 255 255 / 0.45)">GARAGE</text>`;

    // De apparaten: een rondje met het icoon, zoals in de tekenmotor.
    const knop = (x, y, soort, extra = {}) => {
      const c = APP[soort];
      const r0 = extra.r ?? R;
      let t = '';
      if (extra.gekozen) t += `<circle cx="${x}" cy="${y}" r="${r0 + 5}" fill="none" stroke="#6fd3ff" stroke-width="2.4"/>`;
      t += `<circle cx="${x}" cy="${y}" r="${r0}" fill="#0b1424" stroke="${c}" stroke-opacity="0.55" stroke-width="1.4"/>`;
      const g = r0 * 1.05;
      t += `<svg x="${x - g / 2}" y="${y - g / 2}" width="${g}" height="${g}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${binnen(soort === 'licht' ? 'licht' : soort)}</svg>`;
      if (extra.n) t += `<circle cx="${x + r0 * 0.78}" cy="${y - r0 * 0.78}" r="${wand ? 8 : 7}" fill="#f7b548"/><text x="${x + r0 * 0.78}" y="${y - r0 * 0.78 + (wand ? 3.6 : 3.2)}" text-anchor="middle" font-family="Figtree, sans-serif" font-size="${wand ? 10.5 : 9}" font-weight="800" fill="#0b1424">${extra.n}</text>`;
      return t;
    };
    for (const a of APPARATEN) s += knop(X(a.u), Y(a.v), a.soort);
    if (samen) s += knop(X(2.05), Y(5.75), 'licht', { n: 3, gekozen: stand === 'samen', r: R + 2 });
    else SPOTS.forEach((p, i) => (s += knop(X(p.u), Y(p.v), 'licht', { gekozen: stand === 'groep' && i === 0 })));
    // Een stippellijn tussen de spots van één groep, zodat je ziet dat ze bij elkaar horen.
    if (stand === 'groep') s += `<rect x="${X(SPOTS[0].u) - R - 3}" y="${Y(5.75) - R - 3}" width="${X(SPOTS[2].u) - X(SPOTS[0].u) + 2 * R + 6}" height="${2 * R + 6}" rx="${R + 3}" fill="none" stroke="#f7b548" stroke-width="1.4" stroke-dasharray="4 3" opacity="0.8"/>`;

    // De deursensor op de voordeur: aan de kant van het slot, met een lijntje naar de deur.
    const vd = OPENINGEN[0];
    if (opDeur) {
      const [dx, dy] = P(vd, vd.van + 0.05, 0);
      const [sx, sy] = [dx - (wand ? 26 : 20), dy];
      s += `<line x1="${sx}" y1="${sy}" x2="${dx}" y2="${dy}" stroke="${stand === 'open' ? '#ff7a4d' : '#9cc0e4'}" stroke-width="1.6"/>`;
      s += `<circle cx="${dx}" cy="${dy}" r="3.4" fill="${stand === 'open' ? '#ff7a4d' : '#9cc0e4'}"/>`;
      s += knop(sx, sy, 'contact', { gekozen: true });
      if (stand === 'open') {
        const tekst = 'Open · 7 min';
        const bw = wand ? 98 : 82;
        const bh = wand ? 26 : 22;
        // Op de telefoon boven de sensor: links is geen ruimte.
        const bx = wand ? sx - R - 8 - bw : sx - bw / 2 + 8;
        const by = wand ? sy - bh / 2 : sy - R - 10 - bh;
        s += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="${bh / 2}" fill="#ff7a4d"/><text x="${bx + bw / 2}" y="${by + bh / 2 + (wand ? 4.5 : 4)}" text-anchor="middle" font-family="Figtree, sans-serif" font-size="${wand ? 12.5 : 11}" font-weight="800" fill="#0b1424">${tekst}</text>`;
      }
    }

    // Onderweg: de sensor onder de vinger, net naast de voordeur, met de naam van het doel.
    if (stand === 'slepen') {
      const [dx, dy] = P(vd, (vd.van + vd.tot) / 2, 0);
      const gx = dx - (wand ? 46 : 34);
      const gy = dy - (wand ? 30 : 22);
      s += `<line x1="${gx}" y1="${gy}" x2="${dx}" y2="${dy}" stroke="#6fd3ff" stroke-width="1.6" stroke-dasharray="3 3"/>`;
      s += `<circle cx="${gx}" cy="${gy}" r="${R + 9}" fill="rgb(111 211 255 / 0.16)"/>`;
      s += knop(gx, gy, 'contact', { r: R + 3 });
      const bw = wand ? 86 : 72;
      const bh = wand ? 26 : 22;
      const bx = gx - bw / 2;
      const by = gy - R - 16 - bh;
      s += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="${bh / 2}" fill="#6fd3ff"/><text x="${gx}" y="${by + bh / 2 + (wand ? 4.5 : 4)}" text-anchor="middle" font-family="Figtree, sans-serif" font-size="${wand ? 12.5 : 11}" font-weight="800" fill="#0b1424">Voordeur</text>`;
      // De vinger.
      s += `<g transform="translate(${gx + 4} ${gy + 6}) scale(${wand ? 1.6 : 1.3})" fill="#eef3f7" stroke="#0b1424" stroke-width="1.1" stroke-linejoin="round"><path d="M4 9V3.5a1.5 1.5 0 0 1 3 0V8.5l0-1.2a1.5 1.5 0 0 1 3 0v1.5a1.4 1.4 0 0 1 2.8 0v1a1.4 1.4 0 0 1 2.8 0v3.4c0 3.2-2 5.4-5.2 5.4-2.2 0-3.4-.8-4.6-2.6L3.2 12.6c-.6-1 .5-2 1.4-1.3L6 12.6"/></g>`;
    }
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = s;
  }

  /* ---------------------------------------------------------- de strook */

  function strook() {
    const kaart = (soort, naam, zin, aan) => `<button type="button" class="ht-los${aan ? ' aan' : ''}" style="color: ${APP[soort]}"><span class="ik">${ik(soort)}</span><span class="t"><b>${esc(naam)}</b><small>${esc(zin)}</small></span></button>`;
    const los = [];
    if (!opDeur) los.push(kaart('contact', 'Sensor voordeur', stand === 'slepen' ? 'laat los op een deur of raam' : 'sleep naar een deur of raam', stand === 'slepen'));
    return los.length ? `<div class="ht-n"><b>${los.length}</b><span>nog zonder plek</span></div>${los.join('')}` : '';
  }

  /* ---------------------------------------------------------- het blad */

  const rij = (o) => `<button type="button" class="ht-rij${o.aan ? ' aan' : ''}${o.mist ? ' mist' : ''}"${o.uit ? ' disabled' : ''}>${o.ik ? `<span class="ik"${o.kleur ? ` style="color: ${o.kleur}"` : ''}>${ik(o.ik)}</span>` : ''}<span class="t"><b>${esc(o.titel)}</b>${o.zin ? `<small>${esc(o.zin)}</small>` : ''}</span>${o.rechts ? `<em>${esc(o.rechts)}</em>` : ''}</button>`;
  const meet = (lijst) => `<div class="sn-meet">${lijst.map(([naam, waarde, kleur]) => `<div><span>${esc(naam)}</span><b${kleur ? ` style="color: ${kleur}"` : ''}>${esc(waarde)}</b></div>`).join('')}</div>`;
  const doet = (lijst) => `<div class="sn-doet">${lijst.map(([icoon, kop, zin, nu]) => `<div class="${nu ? 'nu' : ''}"><span class="ik">${ik(icoon)}</span><p><b>${esc(kop)}</b> ${esc(zin)}</p></div>`).join('')}</div>`;

  // Hoe het eruitziet, de groep als één lamp of elke lamp apart, van boven.
  const MINI_SAMEN = '<svg viewBox="0 0 64 34" aria-hidden="true"><rect x="5" y="4" width="54" height="26" rx="3" fill="rgb(200 210 220 / 0.14)"/><circle cx="32" cy="17" r="9" fill="#0b1424" stroke="#f7b548" stroke-width="1.6"/><circle cx="29" cy="15" r="1.6" fill="#f7b548"/><circle cx="35" cy="15" r="1.6" fill="#f7b548"/><circle cx="32" cy="20" r="1.6" fill="#f7b548"/></svg>';
  const MINI_APART = '<svg viewBox="0 0 64 34" aria-hidden="true"><rect x="5" y="4" width="54" height="26" rx="3" fill="rgb(200 210 220 / 0.14)"/><rect x="11" y="9" width="42" height="16" rx="8" fill="none" stroke="#f7b548" stroke-width="1" stroke-dasharray="3 2"/><circle cx="19" cy="17" r="5.5" fill="#0b1424" stroke="#f7b548" stroke-width="1.5"/><circle cx="32" cy="17" r="5.5" fill="#0b1424" stroke="#f7b548" stroke-width="1.5"/><circle cx="45" cy="17" r="5.5" fill="#0b1424" stroke="#f7b548" stroke-width="1.5"/></svg>';
  const plaatsing = (isSamen) => `<div class="dr-soorten twee">
      <button type="button" class="dr-soort${isSamen ? ' aan' : ''}" aria-pressed="${isSamen}">${MINI_SAMEN}<b>Als één lamp</b><small>op één plek</small></button>
      <button type="button" class="dr-soort${isSamen ? '' : ' aan'}" aria-pressed="${!isSamen}">${MINI_APART}<b>Elke lamp apart</b><small>elk een eigen plek</small></button>
    </div>`;

  function blad() {
    if (stand === 'slepen') {
      return `<header><h3>Sensor voordeur</h3><span>Deursensor</span></header>
        <p class="ht-zin">Laat hem los op de deur of het raam waar hij zit. Of kies hier.</p>
        <h4>Deuren</h4><div class="ht-twee">${OPENINGEN.filter((o) => o.soort !== 'raam' && o.soort !== 'schuifpui').map((o) => `<button type="button" class="ht-klein${o.id === 'voordeur' ? ' tip' : ''}">${esc(o.naam)}</button>`).join('')}</div>
        <h4>Ramen en de pui</h4><div class="ht-twee">${OPENINGEN.filter((o) => o.soort === 'raam' || o.soort === 'schuifpui').map((o) => `<button type="button" class="ht-klein">${esc(o.naam)}</button>`).join('')}</div>
        <h4>Andere etage</h4><div class="ht-twee"><button type="button" class="ht-klein">1e</button><button type="button" class="ht-klein">Zolder</button></div>
        <p class="ht-voet">Op een deur naar buiten, een pui of een raam telt hij ook mee bij het leren. Op een binnendeur zegt Thuis alleen of hij openstaat.</p>
        <p class="ht-voet">In Home Assistant heeft hij geen gebied. De kamer volgt uit de deur: de voordeur hoort bij de hal.</p>`;
    }
    if (opDeur) {
      const open = stand === 'open';
      return `<header><h3>Sensor voordeur</h3><span>Op de voordeur</span></header>
        <div class="sn-stand${open ? ' open' : ''}"><i></i><b>${open ? 'Open' : 'Dicht'}</b><span>${open ? 'sinds 14:31 · 7 min' : 'sinds 14:02'}</span></div>
        <h4>Wat hij meet</h4>
        ${meet([['Open of dicht', open ? 'Open' : 'Dicht', open ? '#ff9a6b' : ''], ['Batterij', '100%'], ['Losgehaald', 'Nee']])}
        <h4>Zit op</h4>
        ${rij({ ik: 'deur', kleur: '#f7b548', titel: 'Voordeur', zin: 'Hal · begane grond', rechts: '›' })}
        <h4>Wat SunArc ermee doet</h4>
        ${doet([
          ['thuis', 'Thuis', open ? 'zegt nu "Voordeur open · 7 min" boven het huis.' : 'zegt het boven het huis als hij openstaat.', open],
          ['tedoen', 'Te doen', 'zet hem bovenaan na een half uur open.'],
          ['grafiek', 'Leren', 'een kwartier met de voordeur open telt niet mee. Zo denkt SunArc niet dat je huis slecht isoleert.'],
        ])}
        <div class="ht-onder">${rij({ ik: 'kruis', titel: 'Losmaken van de voordeur', zin: 'Hij gaat terug naar de strook' })}</div>
        <p class="ht-voet">SONOFF Contact sensor</p>`;
    }
    if (stand === 'groep' || stand === 'samen') {
      const samen = stand === 'samen';
      const lampen = SPOTS.map((p) => rij({ ik: 'licht', kleur: '#f7b548', titel: p.naam, zin: samen ? 'Plafondspot' : 'Plafondspot · Hal', rechts: samen ? '' : '›', uit: samen })).join('');
      const soort = (w, naam) => `<button type="button" class="ht-klein${w === 'plafonniere' ? ' aan' : ''}">${naam}</button>`;
      return `<header><h3>Plafonnière hal</h3><span>Lampgroep met 3 lampen</span></header>
        <h4>In de tekening</h4>
        ${plaatsing(samen)}
        ${samen ? `<h4>Wat voor lamp</h4><div class="ht-twee twee">${soort('plafonniere', 'Plafonnière')}${soort('spot', 'Plafondspot')}${soort('staand', 'Staande lamp')}${soort('wand', 'Wandlamp')}</div>
        ${rij({ ik: 'hal', titel: 'Kamer', zin: 'Hal', rechts: '›' })}` : ''}
        <h4>${samen ? 'Erin' : 'Lampen'}</h4>
        ${lampen}
        <p class="ht-voet">${samen ? 'Eén lamp in de tekening en op Thuis. ' : 'Elke lamp een eigen plek, in de tekening en op Thuis. '}Aan en uit gaat altijd met de hele groep, zoals in Home Assistant.</p>`;
    }
    return `<header><h3>Begane grond</h3><span>10 apparaten</span></header>
      ${rij({ ik: 'woonkamer', titel: 'Woonkamer', zin: '7 apparaten', rechts: '›' })}
      ${rij({ ik: 'hal', titel: 'Hal', zin: '3 apparaten', rechts: '›' })}
      ${rij({ ik: 'trap', titel: 'Trap', zin: 'geen apparaten', rechts: '›' })}
      ${rij({ ik: 'toilet', titel: 'Toilet', zin: 'geen apparaten', rechts: '›' })}
      ${rij({ ik: 'deur', titel: 'Deuren en ramen', zin: 'Nog geen sensor', rechts: '›' })}
      <div class="ht-onder"><p class="ht-voet">De Sensor voordeur heeft in Home Assistant geen gebied. Sleep hem naar zijn deur.</p></div>`;
  }

  const UITLEG = {
    zonder: 'Sleep een apparaat naar zijn plek. Een deur- of raamsensor sleep je naar zijn deur of raam.',
    slepen: 'Laat los op een deur of raam. Wat oplicht, kan.',
    gekoppeld: 'De sensor zit op de voordeur. Sleep hem naar een andere deur of een raam om te wisselen.',
    open: 'Staat de voordeur open, dan kleurt hij oranje, hier en op Thuis.',
    groep: 'Elke spot staat nu apart. Sleep ze naar waar ze hangen; aan en uit blijft de hele groep.',
    samen: 'Een lampgroep staat als één lamp, het getal zegt hoeveel lampen erin zitten. Apart zetten kan in het blad.',
  };

  function start(tel) {
    const svg = $('tekening');
    const teken = () => plattegrond(svg, !tel);
    teken();
    addEventListener('resize', teken);
    $('blad').innerHTML = blad();
    $('uitleg').innerHTML = `${WIJS}<span>${esc(UITLEG[stand] ?? UITLEG.zonder)}</span>`;
    const st = $('strook');
    st.innerHTML = strook();
    st.hidden = !st.innerHTML;
    document.querySelectorAll('[data-stand]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.stand === 'apparaten')));
  }

  global.sensorHuisSchets = { start };
})(window);
