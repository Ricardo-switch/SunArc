/*
 * Je huis › Vorm: wat voor huis het is (schets, 20 november 2026, stap 4
 * punt 3, ronde 1). Tot nu toe vroeg alleen Inrichten het soort woning, met
 * vijf tegels; Je huis kende het niet. Nu staat het bovenaan het blad van
 * Vorm, met een voorstel uit de kaart: hoeveel muren tegen een buurhuis
 * staan, ziet SunArc aan de gebouwen eromheen (dezelfde gebouwen als de
 * erfgrens, besluit 331 en 0.208.4).
 *
 * Ricardo's huis van boven, de straat onderaan (oost): het hoofdhuis 5,6 m
 * breed en 9,9 m diep, rechts tegen de andere helft (twee-onder-een-kap),
 * links de garage 2,9 × 7,0 m die tegen het huis van de buren aan die kant
 * staat. Een muur tegen de buren staat gestreept in oranje: daar komt geen
 * raam, en later telt hij als warme muur (er verdwijnt minder warmte).
 *
 *   (zonder)      voorstel uit de kaart: twee-onder-een-kap, met Klopt dit?
 *   #gekozen      na Ja: de vijf soorten, de muur rechts gestreept
 *   #appartement  een appartement: op welke verdieping, het balkon, geen eigen dak
 *   #hoogte       (ronde 2, 28 november 2026) een hoekhuis waarvan de garage
 *                 in hetzelfde gebouw op de kaart zit: de omtrek raakt aan
 *                 twee kanten de buren, maar de 3D-kaart kent de hoogte van
 *                 elk dak. Alleen hoog tegen hoog telt als muur tegen de
 *                 buren; de lage garage tegen die van de buren niet. Het blad
 *                 laat het vooraanzicht zien, en de voorkant komt van de
 *                 straat van het adres als die nog niet vaststond.
 *   #tuin         hetzelfde met het erf erbij (voortuin, oprit, terras, tuin, schuur).
 */
(function (global) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const ik = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${global.iconen.binnen(n)}</svg>`;
  const WIJS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M12 10.5V9a1.5 1.5 0 0 1 3 0v2"/><path d="M15 11a1.5 1.5 0 0 1 3 0v3.5c0 3.6-2.2 6-5.6 6-2.4 0-3.7-.9-5-2.9L5 14.3c-.6-1 .6-2.2 1.6-1.4L9 15"/></svg>';
  const stand = (location.hash.slice(1) || 'zonder').split('/')[0];
  const flat = stand === 'appartement';
  const hoog = stand === 'hoogte' || stand === 'tuin' || stand === 'schatting';
  const OR = '#ffb07a';

  /* ---------------------------------------------------------- de vijf soorten */

  /** Een klein huisje per soort, van voren: het eigen huis licht, de buren grijs. */
  function mini(soort) {
    const huis = (x, w, eigen) => `<path d="M${x} 34V18l${w / 2} -10l${w / 2} 10v16z" fill="${eigen ? 'rgb(111 211 255 / 0.35)' : 'rgb(255 255 255 / 0.1)'}" stroke="${eigen ? '#6fd3ff' : 'rgb(255 255 255 / 0.35)'}" stroke-width="1.6" stroke-linejoin="round"/>`;
    let s = '';
    if (soort === 'vrijstaand') s = huis(18, 28, true);
    if (soort === 'tweekap') s = huis(12, 20, true) + huis(32, 20, false);
    if (soort === 'hoek') s = huis(4, 18, true) + huis(22, 18, false) + huis(40, 18, false);
    if (soort === 'rij') s = huis(4, 18, false) + huis(22, 18, true) + huis(40, 18, false);
    if (soort === 'appartement') {
      s = '<rect x="14" y="4" width="36" height="30" rx="2" fill="rgb(255 255 255 / 0.1)" stroke="rgb(255 255 255 / 0.35)" stroke-width="1.6"/>';
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) s += `<rect x="${19 + c * 10}" y="${8 + r * 8.5}" width="6" height="5" rx="1" fill="${r === 1 && c === 1 ? '#6fd3ff' : 'rgb(255 255 255 / 0.25)'}"/>`;
    }
    return `<svg viewBox="0 0 64 38" width="64" height="38" aria-hidden="true">${s}<line x1="2" x2="62" y1="35" y2="35" stroke="rgb(110 231 183 / 0.5)" stroke-width="1.5"/></svg>`;
  }
  const SOORTEN = [
    ['vrijstaand', 'Vrijstaand', 'geen buren tegen'],
    ['tweekap', 'Twee-onder-een-kap', 'één muur tegen'],
    ['hoek', 'Hoekhuis', 'één muur tegen'],
    ['rij', 'Tussenwoning', 'twee muren tegen'],
    ['appartement', 'Appartement', 'in een gebouw'],
  ];
  const nu = flat ? 'appartement' : hoog ? 'hoek' : 'tweekap';
  const tegels = () => `<div class="wn-soorten">${SOORTEN.map(([id, naam, zin]) => `<button type="button" class="wn-soort${id === nu ? ' aan' : ''}" aria-pressed="${id === nu}">${mini(id)}<b>${naam}</b><small>${zin}</small>${id === nu && (stand === 'zonder' || hoog) ? '<i>van de kaart</i>' : ''}</button>`).join('')}</div>`;

  /*
   * Het vooraanzicht uit de 3D-kaart (#hoogte): de rij zoals je hem vanaf de
   * straat ziet, elk dak op zijn echte hoogte. Links het huis ernaast, dan
   * jouw huis, rechts jouw garage en die van de buren. Huis en garage zijn op
   * de kaart één gebouw (de haak eronder); de muur tussen twee hoge daken is
   * gestreept, de lage garages tegen elkaar niet.
   */
  function aanzicht() {
    const M = 11; // pixels per meter
    const grond = 92;
    const delen = [
      { b: 5, nok: 7, goot: 4.8, naam: 'buren', buur: true },
      { b: 5.9, nok: 7, goot: 4.8, naam: 'Huis', eigen: true },
      { b: 3.1, nok: 3, goot: 3, naam: 'Garage', eigen: true },
      { b: 3, nok: 3, goot: 3, naam: '', buur: true },
      { b: 4.4, nok: 7, goot: 4.8, naam: 'buren', buur: true },
    ];
    const totaal = delen.reduce((s, d) => s + d.b, 0);
    const W = totaal * M + 16;
    let x = 8;
    let s = `<defs><pattern id="buur-a" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="rgb(255 176 122 / 0.15)"/><line x1="0" y1="0" x2="0" y2="6" stroke="${OR}" stroke-width="2.4"/></pattern></defs>`;
    const plekken = [];
    for (const d of delen) {
      const w = d.b * M;
      const yg = grond - d.goot * M;
      const yn = grond - d.nok * M;
      const vul = d.eigen ? (d.nok > 4 ? 'rgb(111 211 255 / 0.32)' : 'rgb(160 170 180 / 0.28)') : 'rgb(255 255 255 / 0.07)';
      const rand = d.eigen ? (d.nok > 4 ? '#6fd3ff' : '#c9d3dc') : 'rgb(255 255 255 / 0.3)';
      const vorm = d.nok > d.goot ? `M${x} ${grond}V${yg}L${x + w / 2} ${yn}L${x + w} ${yg}V${grond}Z` : `M${x} ${grond}V${yn}H${x + w}V${grond}Z`;
      s += `<path d="${vorm}" fill="${vul}" stroke="${rand}" stroke-width="1.5" stroke-linejoin="round"${d.buur ? ' stroke-dasharray="3 3"' : ''}/>`;
      s += `<text x="${x + w / 2}" y="${yn - 5}" text-anchor="middle" font-family="Figtree, sans-serif" font-size="10.5" font-weight="700" fill="${d.eigen ? '#eef3f7' : 'rgb(255 255 255 / 0.45)'}">${String(d.nok).replace('.', ',')} m</text>`;
      if (d.naam) s += `<text x="${x + w / 2}" y="${grond - 8}" text-anchor="middle" font-family="Figtree, sans-serif" font-size="${w < 40 ? 8.5 : 10}" font-weight="700" fill="${d.eigen ? '#eef3f7' : 'rgb(255 255 255 / 0.45)'}">${d.naam}</text>`;
      plekken.push({ x, w, d });
      x += w;
    }
    // De muur tussen het huis links ernaast en jouw huis: hoog tegen hoog, gestreept.
    s += `<rect x="${plekken[1].x - 3}" y="${grond - 4.8 * M}" width="6" height="${4.8 * M}" fill="url(#buur-a)" stroke="${OR}" stroke-width="1.2"/>`;
    // Garage tegen garage: een gewone dunne lijn.
    s += `<line x1="${plekken[3].x}" x2="${plekken[3].x}" y1="${grond}" y2="${grond - 3 * M}" stroke="rgb(255 255 255 / 0.45)" stroke-width="1.5"/>`;
    s += `<line x1="2" x2="${W - 2}" y1="${grond}" y2="${grond}" stroke="rgb(110 231 183 / 0.55)" stroke-width="1.5"/>`;
    // De haak: huis en garage zijn op de kaart één gebouw.
    const h0 = plekken[1].x + 1;
    const h1 = plekken[2].x + plekken[2].w - 1;
    s += `<path d="M${h0} ${grond + 6}v6H${h1}v-6" fill="none" stroke="#6fd3ff" stroke-width="1.3"/>`;
    s += `<text x="${(h0 + h1) / 2}" y="${grond + 24}" text-anchor="middle" font-family="Figtree, sans-serif" font-size="10.5" font-weight="600" fill="#a9e6ff">één gebouw op de kaart</text>`;
    return `<div class="wn-aanzicht"><svg viewBox="0 0 ${W} ${grond + 30}" width="100%" aria-label="Je huis en de buren van voren, met de hoogte van elk dak">${s}</svg></div>`;
  }

  /* ---------------------------------------------------------- de plattegrond */

  /*
   * #hoogte: het hoekhuis met de garage in hetzelfde gebouw, van boven met de
   * straat onderaan. Het hoge huis links (5,9 bij 6,6 m), rechts de lage garage
   * van 3,1 m (iets achter de voorgevel), achter over de hele breedte een laag
   * deel van 3 m. De omtrek van de kaart (blauwe stippellijn) raakt aan twee
   * kanten de buren: links staat huis tegen huis (gestreept, alleen zo diep
   * als het hoge huis), rechts alleen de garage tegen die van de buren.
   *
   * #tuin: hetzelfde met het erf erbij, zoals het kadaster het perceel kent:
   * even breed als het gebouw, 4 m voor (voortuin, oprit voor de garage) en
   * 14 m achter (terras, tuin, een schuurtje achterin links).
   */
  function plattegrondHoog(svg, wand) {
    const r = svg.getBoundingClientRect();
    const W = r.width || 600;
    const H = r.height || 500;
    // #schatting: hetzelfde erf zonder kadaster, zoals SunArc het nu schat (6 m voor, 12 m achter het huis).
    const schat = stand === 'schatting';
    const tuin = stand === 'tuin' || schat;
    const vraag = wand ? 84 : 0;
    const diep = 9.6;
    const breed = 9;
    const huis = { u: 0, v: 0, b: 5.9, d: 6.6 };
    const garage = { u: 5.9, v: 0.55, b: 3.1, d: 6.05 };
    const achter = { u: 0, v: 6.6, b: breed, d: 3 };
    const links = -3.2;
    const rechts = breed + 4.8;
    const vMin = schat ? -6 : tuin ? -4 : 0;
    // Beide erven op dezelfde schaal tot achter het schuurtje, om ze naast elkaar te leggen.
    const vMax = tuin ? 23.6 : diep;
    const erfAchter = schat ? diep + 12 : vMax;
    // Met de tuin is de tekening hoog en smal: dan mag hij bijna de hele hoogte gebruiken.
    const rand = tuin ? 56 : 120;
    const k = Math.min((W - 60) / (rechts - links), (H - rand - vraag) / (vMax - vMin + (tuin ? 0.4 : 1)));
    const x0 = (W - (rechts - links) * k) / 2 - links * k;
    const y0 = (H - (vMax - vMin) * k) / 2 + (tuin ? -6 : 10) + vraag / 2;
    const X = (u) => x0 + u * k;
    const Y = (v) => y0 + (vMax - v) * k;
    const rect = (q, a) => `<rect x="${X(q.u)}" y="${Y(q.v + q.d)}" width="${q.b * k}" height="${q.d * k}" ${a}/>`;
    const tekst = (x, y, t, kleur = 'rgb(255 255 255 / 0.75)', grootte = wand ? 13 : 11) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Figtree, sans-serif" font-size="${grootte}" font-weight="700" fill="${kleur}">${esc(t)}</text>`;
    const klein = wand ? 12 : 10;
    let s = `<defs><pattern id="buur" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="rgb(255 176 122 / 0.12)"/><line x1="0" y1="0" x2="0" y2="8" stroke="${OR}" stroke-width="3"/></pattern></defs>`;
    const buur = (q) => rect(q, 'fill="rgb(255 255 255 / 0.035)" stroke="rgb(255 255 255 / 0.18)" stroke-width="1.5" stroke-dasharray="4 5"');
    // Het erf: groen, met de erfgrens wit eromheen, en de delen zoals bij Buiten.
    if (tuin) {
      const erf = { u: 0, v: vMin, b: breed, d: erfAchter - vMin };
      s += rect(erf, 'fill="rgb(110 231 183 / 0.10)"');
      s += rect({ u: 0, v: diep, b: breed, d: 3.4 }, 'fill="rgb(110 231 183 / 0.07)"');
      s += `<line x1="${X(0)}" x2="${X(breed)}" y1="${Y(diep + 3.4)}" y2="${Y(diep + 3.4)}" stroke="#6ee7b7" stroke-width="2" stroke-dasharray="7 6"/>`;
      s += rect({ u: 5.9, v: vMin, b: 3.1, d: 0.55 - vMin }, 'fill="rgb(255 255 255 / 0.05)"');
      s += `<line x1="${X(5.9)}" x2="${X(5.9)}" y1="${Y(0)}" y2="${Y(vMin)}" stroke="rgb(255 255 255 / 0.3)" stroke-width="1.5"/>`;
      // Het schuurtje van de kaart: bij de schatting valt het half buiten het erf.
      s += rect({ u: 0, v: 19.8, b: 3.3, d: 3.8 }, schat ? 'fill="rgb(160 170 180 / 0.12)" stroke="#c9d3dc" stroke-width="2" stroke-dasharray="5 4"' : 'fill="rgb(160 170 180 / 0.2)" stroke="#c9d3dc" stroke-width="2.5"');
    }
    // De buren: links het huis ernaast, rechts hun garage en daarachter hun huis.
    s += buur({ u: links, v: 0, b: -links, d: diep });
    s += buur({ u: breed, v: 0.55, b: 3, d: diep - 0.55 });
    s += buur({ u: breed + 3, v: 0, b: rechts - breed - 3, d: diep });
    // Laag eerst, dan het hoge huis eroverheen.
    s += rect(achter, 'fill="rgb(160 170 180 / 0.14)" stroke="#c9d3dc" stroke-width="3"');
    s += rect(garage, 'fill="rgb(160 170 180 / 0.2)" stroke="#c9d3dc" stroke-width="4"');
    s += rect(huis, 'fill="rgb(120 190 255 / 0.16)" stroke="#eef3f7" stroke-width="6"');
    // De omtrek van de kaart: huis, garage en het lage deel samen, net erbuiten.
    const g = 0.35;
    const om = [[-g, -g], [5.9 + g, -g], [5.9 + g, 0.55 - g], [breed + g, 0.55 - g], [breed + g, diep + g], [-g, diep + g]];
    s += `<polygon points="${om.map(([u, v]) => `${X(u)},${Y(v)}`).join(' ')}" fill="none" stroke="#6fd3ff" stroke-width="1.5" stroke-dasharray="7 5" stroke-linejoin="round" opacity="0.75"/>`;
    if (tuin) s += rect({ u: 0, v: vMin, b: breed, d: erfAchter - vMin }, 'fill="none" stroke="#eef3f7" stroke-width="2.5" opacity="0.8"');
    // Links: huis tegen huis, alleen zo diep als het hoge huis; gestreept.
    s += `<rect x="${X(0) - 5}" y="${Y(huis.d)}" width="10" height="${huis.d * k}" fill="url(#buur)" stroke="${OR}" stroke-width="1.5"/>`;
    s += tekst(X(huis.b / 2), Y(huis.d / 2) - 4, 'Huis');
    s += tekst(X(huis.b / 2), Y(huis.d / 2) + 14, 'dak 7 m', 'rgb(255 255 255 / 0.5)', klein);
    s += tekst(X(garage.u + garage.b / 2), Y(garage.v + garage.d / 2) + (tuin && !wand ? 3 : -4), 'Garage', 'rgb(255 255 255 / 0.6)', tuin ? (wand ? klein : 9) : undefined);
    // Op de telefoon is de garage met de tuin erbij te smal voor twee regels; het vooraanzicht noemt de hoogte al.
    if (wand || !tuin) s += tekst(X(garage.u + garage.b / 2), Y(garage.v + garage.d / 2) + 12, 'dak 3 m', 'rgb(255 255 255 / 0.45)', tuin ? 10 : klein);
    s += tekst(X(achter.b / 2), Y(achter.v + achter.d / 2) + 4, tuin ? 'laag deel' : 'laag deel · dak 3 m', 'rgb(255 255 255 / 0.5)', klein);
    const buurMaat = tuin && !wand ? 9 : 11;
    s += tekst(X(links / 2), Y(diep / 2) + 4, 'buren', 'rgb(255 255 255 / 0.35)', buurMaat);
    // Met de tuin is het smal: rechts dan één naam voor de garage en het huis van de buren samen.
    if (!tuin) s += tekst(X(breed + 1.5), Y(diep / 2) + 4, 'garage', 'rgb(255 255 255 / 0.3)', 11);
    s += tekst(X(tuin ? (breed + rechts) / 2 : (breed + 3 + rechts) / 2), Y(diep / 2) + 4, 'buren', 'rgb(255 255 255 / 0.35)', buurMaat);
    if (tuin) {
      const groen = '#b6f0d6';
      s += tekst(X(2.95), Y(vMin / 2) - 2, 'Voortuin', groen, klein);
      s += tekst(X(2.95), Y(vMin / 2) + 13, schat ? '6 m' : '4 m', 'rgb(182 240 214 / 0.6)', 10);
      s += tekst(X(7.45), Y(vMin / 2 + 0.3) + 4, 'Oprit', groen, klein);
      s += tekst(X(breed / 2), Y(diep + 1.7) + 4, 'Terras', groen, klein);
      s += tekst(X(breed / 2) + 10, Y(16.2) - 2, 'Tuin', groen, klein);
      s += tekst(X(breed / 2) + 10, Y(16.2) + 13, schat ? '12 m diep' : '14 m diep', 'rgb(182 240 214 / 0.6)', 10);
      s += tekst(X(1.65), Y(schat ? 22.7 : 21.7) + 4, 'Schuur', 'rgb(255 255 255 / 0.6)', 10);
      if (schat && wand) s += `<text x="${X(breed) + 12}" y="${Y(erfAchter) + 4}" font-family="Figtree, sans-serif" font-size="11.5" font-weight="600" fill="rgb(255 255 255 / 0.55)">geschatte erfgrens</text>`;
    }
    if (wand) {
      const pil = (x, y, t, kleur, w) => `<g transform="translate(${x} ${y})"><rect x="${-w / 2}" y="-13" width="${w}" height="26" rx="9" fill="#0b1424" stroke="${kleur}" stroke-width="1.5"/><text y="5" text-anchor="middle" font-family="Figtree, sans-serif" font-size="12.5" font-weight="700" fill="${kleur}">${t}</text></g>`;
      if (tuin) {
        // Naast de tekening, op de hoogte van het huis: daar is ruimte.
        s += pil(X(links) - 72, Y(huis.d / 2), 'tegen de buren', OR, 116);
        s += pil(X(rechts) + 82, Y(garage.v + garage.d / 2), 'garage: telt niet', 'rgb(255 255 255 / 0.55)', 140);
      } else {
        s += pil(X(0), Y(0) + 26, 'tegen de buren', OR, 116);
        s += pil(X(breed), Y(0) + 26, 'garage tegen garage: telt niet', 'rgb(255 255 255 / 0.55)', 212);
        s += `<text x="${X(-g)}" y="${Y(diep + g) - 8}" font-family="Figtree, sans-serif" font-size="11.5" font-weight="600" fill="#a9e6ff">één gebouw op de kaart</text>`;
      }
    }
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = s;
  }

  function plattegrond(svg, wand) {
    if (hoog) return plattegrondHoog(svg, wand);
    const r = svg.getBoundingClientRect();
    const W = r.width || 600;
    const H = r.height || 500;
    const vraag = stand === 'zonder' && wand ? 84 : 0;
    // u naar rechts, v naar achteren; de straat onderaan. Het hoofdhuis van 0 tot 5,6, de garage links ervan.
    const huis = flat ? { u: 0, v: 0, b: 7.2, d: 11 } : { u: 0, v: 0, b: 5.6, d: 9.9 };
    const garage = flat ? null : { u: -2.9, v: 1.4, b: 2.9, d: 7.0 };
    const links = flat ? -2.6 : -2.9 - 1.6;
    const rechts = huis.b + 2.6;
    const k = Math.min((W - 60) / (rechts - links), (H - 110 - vraag) / (huis.d + 1));
    const x0 = (W - (rechts - links) * k) / 2 - links * k;
    const y0 = (H - huis.d * k) / 2 + 10 + vraag / 2;
    const X = (u) => x0 + u * k;
    const Y = (v) => y0 + (huis.d - v) * k;
    const rect = (q, a) => `<rect x="${X(q.u)}" y="${Y(q.v + q.d)}" width="${q.b * k}" height="${q.d * k}" ${a}/>`;
    let s = `<defs><pattern id="buur" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="rgb(255 176 122 / 0.12)"/><line x1="0" y1="0" x2="0" y2="8" stroke="${OR}" stroke-width="3"/></pattern></defs>`;
    // De buren: alleen een rand, zonder naam of kamers; zo ziet de bewoner waar ze tegenaan staan.
    const buur = (q) => rect(q, 'fill="rgb(255 255 255 / 0.035)" stroke="rgb(255 255 255 / 0.18)" stroke-width="1.5" stroke-dasharray="4 5"');
    if (flat) {
      s += buur({ u: -2.6, v: 0, b: 2.6, d: huis.d });
      s += buur({ u: huis.b, v: 0, b: 2.6, d: huis.d });
    } else {
      s += buur({ u: huis.b, v: 0, b: 2.6, d: huis.d });
      s += buur({ u: links, v: 1.4, b: 1.6, d: 7.0 });
    }
    // Het huis met de kamers van de begane grond zoals ze getekend zijn.
    s += rect(huis, 'fill="rgb(120 190 255 / 0.16)"');
    if (garage) s += rect(garage, 'fill="rgb(160 170 180 / 0.2)"');
    // De muur tegen de buren: gestreept oranje, dik.
    const muur = (u, v0, v1) => `<rect x="${X(u) - 5}" y="${Y(v1)}" width="10" height="${(v1 - v0) * k}" fill="url(#buur)" stroke="${OR}" stroke-width="1.5"/>`;
    s += rect(huis, 'fill="none" stroke="#eef3f7" stroke-width="6"');
    if (garage) s += rect(garage, 'fill="none" stroke="#c9d3dc" stroke-width="4"');
    s += muur(huis.u + huis.b, 0, huis.d);
    if (flat) s += muur(huis.u, 0, huis.d);
    // Een balkon aan de achterkant van het appartement.
    if (flat) s += `<rect x="${X(1.2)}" y="${Y(huis.d + 1.6)}" width="${4.8 * k}" height="${1.6 * k}" rx="3" fill="rgb(110 231 183 / 0.14)" stroke="#6ee7b7" stroke-width="2" stroke-dasharray="6 4"/><text x="${X(3.6)}" y="${Y(huis.d + 0.8) + 4}" text-anchor="middle" font-family="Figtree, sans-serif" font-size="12" font-weight="700" fill="#b6f0d6">Balkon</text>`;
    const tekst = (x, y, t, kleur = 'rgb(255 255 255 / 0.75)', grootte = wand ? 13 : 11) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Figtree, sans-serif" font-size="${grootte}" font-weight="700" fill="${kleur}">${esc(t)}</text>`;
    s += tekst(X(huis.u + huis.b / 2), Y(huis.d / 2) + 4, flat ? 'Jouw woning' : 'Huis');
    if (garage) s += tekst(X(garage.u + garage.b / 2), Y(garage.v + garage.d / 2) + 4, 'Garage', 'rgb(255 255 255 / 0.6)');
    // De buren benoemen, en de muur: zo weet de bewoner wat de strepen zijn.
    const buurNaam = (u, v) => tekst(X(u), Y(v), 'buren', 'rgb(255 255 255 / 0.35)', 11);
    s += buurNaam(huis.b + 1.3, huis.d / 2 - 0.6);
    if (flat) s += buurNaam(-1.3, huis.d / 2 - 0.6);
    else s += buurNaam(links + 0.8, 4.9);
    const pil = (x, y, t) => `<g transform="translate(${x} ${y})"><rect x="-58" y="-13" width="116" height="26" rx="9" fill="#0b1424" stroke="${OR}" stroke-width="1.5"/><text y="5" text-anchor="middle" font-family="Figtree, sans-serif" font-size="12.5" font-weight="700" fill="${OR}">${t}</text></g>`;
    if (wand) s += pil(X(huis.b), flat ? Y(0) + 22 : Y(huis.d) - 20, 'tegen de buren');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = s;
  }

  /* ---------------------------------------------------------- het blad */

  const rij = (o) => `<button type="button" class="ht-rij${o.aan ? ' aan' : ''}">${o.ik ? `<span class="ik">${ik(o.ik)}</span>` : ''}<span class="t"><b>${esc(o.titel)}</b>${o.zin ? `<small>${esc(o.zin)}</small>` : ''}</span>${o.rechts ? `<em>${esc(o.rechts)}</em>` : ''}</button>`;
  const stapper = (titel, waarde) => `<div class="dk-stap"><span>${titel}</span><button type="button" aria-label="Lager">−</button><b>${waarde}</b><button type="button" aria-label="Hoger">+</button></div>`;
  const kanten = (aan) => `<div class="ht-twee drie">${['Links', 'Rechts', 'Achter'].map((x) => `<button type="button" class="ht-klein${aan.includes(x) ? ' aan' : ''}" aria-pressed="${aan.includes(x)}">${x}</button>`).join('')}</div>`;

  function blad() {
    if (flat) {
      return `<header><h3>Wat voor huis</h3><span>appartement</span></header>
        ${tegels()}
        ${stapper('Op welke verdieping', '3e')}
        ${stapper('Verdiepingen erboven', '1')}
        <h4 class="ht-dakkop">Tegen de buren</h4>
        ${kanten(['Links', 'Rechts'])}
        ${rij({ ik: 'balkon', titel: 'Balkon', zin: 'aan de achterkant', rechts: 'Wijzig ›' })}
        <p class="ht-zin">Het dak is van het gebouw: Dak staat er dan niet. Zonnepanelen op het gebouw kun je bij Energie nog wel kiezen.</p>
        <p class="ht-voet">Een kaart van één woning in een gebouw is er niet: teken de vorm zelf, of begin met een rechthoek.</p>`;
    }
    if (hoog) {
      return `<header><h3>Wat voor huis</h3><span>hoekhuis</span></header>
        ${tegels()}
        <h4 class="ht-dakkop">Tegen de buren</h4>
        ${kanten(['Links'])}
        <h4 class="ht-dakkop">Wat de 3D-kaart ziet</h4>
        ${aanzicht()}
        <p class="ht-zin">Aan de hoogte van het dak ziet SunArc welk deel de garage is. Alleen een muur tussen twee huizen telt mee.</p>
        <p class="ht-voet">De voorkant ligt aan de straat van je adres. <u>Wijzig</u></p>`;
    }
    return `<header><h3>Wat voor huis</h3><span>twee-onder-een-kap</span></header>
      ${tegels()}
      <h4 class="ht-dakkop">Tegen de buren</h4>
      ${kanten(['Rechts'])}
      <p class="ht-zin">${stand === 'zonder' ? 'Volgens de kaart staat de rechtermuur tegen het huis ernaast.' : 'De rechtermuur staat tegen het huis ernaast.'} Daar komt geen raam, en er gaat minder warmte door weg.</p>
      <h4 class="ht-dakkop">Waar de vorm vandaan komt</h4>
      ${rij({ ik: 'buiten', titel: '3D-kaart', zin: 'het huis, de garage en de buren', rechts: 'Kies ›' })}
      <p class="ht-voet">De garage staat ook tegen een buurhuis. Die telt niet mee: hij is geen woning.</p>`;
  }

  const UITLEG = {
    zonder: 'De kaart ziet een twee-onder-een-kap. Klopt het niet, kies dan in het blad een ander soort.',
    gekozen: 'De muur tegen de buren staat gestreept. Tik op een muur of kies Links, Rechts of Achter om hem te wisselen.',
    appartement: 'Je woning in het gebouw. De muren tegen de buren staan gestreept, het balkon is je plek buiten.',
    hoogte: 'De garage is lager dan het huis, dus de kaart ziet een hoekhuis. Klopt het niet, kies dan in het blad een ander soort.',
    tuin: 'Het erf volgt het kadaster: even breed als je huis met de garage, de erfgrens aan beide kanten tegen de buren.',
    schatting: 'Zonder kadaster schat SunArc het erf: 6 m voor en 12 m achter het huis. Het schuurtje van de kaart valt er half buiten.',
  };

  function start(tel) {
    const svg = $('tekening');
    const teken = () => plattegrond(svg, !tel);
    teken();
    addEventListener('resize', teken);
    $('blad').innerHTML = blad();
    $('uitleg').innerHTML = `${WIJS}<span>${esc(UITLEG[stand] ?? UITLEG.zonder)}</span>`;
    const v = $('vraag');
    if (stand === 'zonder') {
      v.hidden = false;
      v.innerHTML = `<span class="hb-ik">${ik('thuis')}</span><span class="hb-tekst"><b>Een twee-onder-een-kap volgens de kaart</b><span>De rechtermuur staat tegen het huis ernaast. Klopt dit?</span></span><span class="hb-knoppen"><button type="button">Nee, kies zelf</button><button type="button" class="hb-hoofd">Ja</button></span>`;
    }
    if (hoog) {
      v.hidden = false;
      v.innerHTML = `<span class="hb-ik">${ik('thuis')}</span><span class="hb-tekst"><b>Een hoekhuis volgens de 3D-kaart</b><span>Links staat je huis tegen het huis ernaast. Rechts raakt alleen de garage de buren. Klopt dit?</span></span><span class="hb-knoppen"><button type="button">Nee, kies zelf</button><button type="button" class="hb-hoofd">Ja</button></span>`;
    }
    // Een appartement heeft geen eigen dak: de tab Dak staat er niet, en de etages zijn alleen jouw woning en het balkon.
    if (flat) {
      document.querySelector('[data-stand="dak"]')?.remove();
      const stapel = $('stapel');
      if (stapel) stapel.innerHTML = `<div class="wn-gebouw">${['4e', '3e', '2e', '1e', 'Begane grond'].map((x) => `<span class="${x === '3e' ? 'jij' : ''}">${x === '3e' ? '<b>Jouw woning</b><small>3e verdieping</small>' : x}</span>`).join('')}</div><button type="button" class="ht-laag buiten"><b>Balkon</b><small>buiten</small></button>`;
      const etages = document.querySelector('.tk-etages');
      if (etages) etages.innerHTML = '<button type="button" aria-pressed="true">Jouw woning</button><button type="button">Balkon</button>';
      if (etages) etages.style.gridTemplateColumns = '1fr 1fr';
      const seg = document.querySelector('.hm-seg');
      if (seg && tel) seg.style.gridTemplateColumns = 'repeat(4, 1fr)';
    }
    document.querySelectorAll('[data-stand]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.stand === 'vorm')));
  }

  global.woningSchets = { start };
})(window);
