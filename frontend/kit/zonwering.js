/*
 * De tekening van een gordijn, rolluik of rolgordijn (besluit 394, schets Wand-Zonwering), voor het blad van de kamer
 * en de kaart bij Apparaten. Elke soort zijn eigen tekening, zoals de screen er een had (besluit 121):
 *
 * - een gordijn hangt aan een rail en schuift opzij: dubbel (beide helften tegelijk, met een greep aan elke helft), of
 *   het hele doek naar links of naar rechts;
 * - een rolluik rolt buiten het glas omlaag, met lamellen; bijna dicht valt er licht door de kiertjes;
 * - een rolgordijn of plissé zakt binnen het raam;
 * - een screen zakt buiten het glas tussen twee geleiders, van fijn gaas waar je doorheen kijkt.
 *
 * Alle doeken: 0 is open, 1 is dicht. Home Assistant zegt het andersom (100 is open). De tekening is 300 bij 290; de
 * pagina zet hem in een `<svg viewBox="0 0 300 290">`. `vanPunt` geeft bij een punt in de tekening hoe ver dicht.
 */
(function (global) {
  'use strict';
  if (global.zonwering) return;

  let nr = 0;
  const RAAM = { x: 56, y: 46, b: 188, h: 214 };
  /** De soorten met een eigen tekening; een zonnescherm tekent de pagina zelf. */
  const EIGEN = new Set(['screen', 'gordijn', 'rolluik', 'rolgordijn']);

  /** Het raam zelf: lucht, kozijn, middenstijl, en zon als die op de gevel staat. */
  function raam(id, zon) {
    return `<defs>
        <linearGradient id="zw-lucht-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5d8fc0"/><stop offset="1" stop-color="#9cc1e0"/></linearGradient>
        <linearGradient id="zw-straal-${id}" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F7B548" stop-opacity="0.55"/><stop offset="1" stop-color="#F7B548" stop-opacity="0"/></linearGradient>
        <linearGradient id="zw-stof-${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7c6a55"/><stop offset="0.35" stop-color="#b59d7f"/><stop offset="0.6" stop-color="#cdb594"/><stop offset="1" stop-color="#8a7660"/></linearGradient>
        <pattern id="zw-lamel-${id}" width="10" height="9" patternUnits="userSpaceOnUse"><rect width="10" height="9" fill="#55606e"/><rect width="10" height="2.4" y="0" fill="#6b7787"/><rect width="10" height="1" y="8" fill="#3a434f"/></pattern>
        <pattern id="zw-gaas-${id}" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#34414f"/><rect width="1.2" height="1.2" fill="#5c6c7e"/></pattern>
        <pattern id="zw-plisse-${id}" width="12" height="8" patternUnits="userSpaceOnUse"><rect width="12" height="8" fill="#e7dfd0"/><path d="M0 0 L12 4 L0 8" fill="none" stroke="#c9bea9" stroke-width="1"/></pattern>
      </defs>
      <rect x="0" y="0" width="300" height="290" rx="16" fill="#26313f"/>
      ${zon ? `<polygon points="300,0 300,120 120,290 40,290" fill="url(#zw-straal-${id})" opacity="0.6"/><circle cx="282" cy="22" r="14" fill="#FFD27A"/>` : ''}
      <rect x="${RAAM.x}" y="${RAAM.y}" width="${RAAM.b}" height="${RAAM.h}" rx="4" fill="url(#zw-lucht-${id})" stroke="#6b7a8c" stroke-width="6"/>
      <line x1="150" y1="46" x2="150" y2="260" stroke="#6b7a8c" stroke-width="5"/>
      <rect x="64" y="160" width="76" height="92" fill="#ffffff" opacity="0.12"/>`;
  }

  /** Een greep om te slepen, liggend (bij een gordijn) of staand. Zonder bedienen geen greep. */
  function greep(x, y, liggend, met) {
    if (!met) return '';
    return liggend
      ? `<g data-greep transform="translate(${x} ${y})"><rect x="-9" y="-26" width="18" height="52" rx="9" fill="#EEF3F7"/><path d="M-3 -8 v16 M3 -8 v16" stroke="#0b1424" stroke-width="2" stroke-linecap="round"/></g>`
      : `<g data-greep transform="translate(${x} ${y})"><rect x="-24" y="-8.5" width="48" height="17" rx="8.5" fill="#EEF3F7"/><line x1="-12" y1="0" x2="12" y2="0" stroke="#0b1424" stroke-width="2" stroke-linecap="round"/></g>`;
  }

  /** Plooien in een baan stof: vaste aantallen, dus samengeschoven liggen ze dichter op elkaar. */
  function baan(id, x, b) {
    const n = 7;
    let s = `<rect x="${x.toFixed(1)}" y="34" width="${b.toFixed(1)}" height="240" fill="url(#zw-stof-${id})"/>`;
    for (let i = 1; i < n; i++) {
      const px = (x + (b * i) / n).toFixed(1);
      s += `<line x1="${px}" y1="34" x2="${px}" y2="274" stroke="#5e4f3f" stroke-opacity="${(0.25 + 0.35 * (1 - b / 110)).toFixed(2)}" stroke-width="${(1.2 + 2 * (1 - b / 110)).toFixed(2)}"/>`;
    }
    s += `<path d="M${x.toFixed(1)} 274 ${Array.from({ length: n }, () => `q ${(b / n / 2).toFixed(1)} 5 ${(b / n).toFixed(1)} 0`).join(' ')}" fill="none" stroke="#6b5a47" stroke-width="2"/>`;
    return s;
  }

  /** De stand rechts in het raam, zoals bij de screen: een lijn tot het doek en het getal. */
  function standLijn(tot, tekst) {
    return `<line x1="270" y1="46" x2="270" y2="260" stroke="#ffffff" stroke-opacity="0.15" stroke-width="4" stroke-linecap="round"/>
      <line data-standlijn x1="270" y1="46" x2="270" y2="${tot}" stroke="#EEF3F7" stroke-width="4" stroke-linecap="round" ${tot > 47 ? '' : 'style="display: none"'}/>
      ${tekst ? `<text data-standtekst x="262" y="${Math.min(250, tot + 26)}" text-anchor="end" font-family="Bricolage Grotesque" font-weight="600" font-size="20" fill="#EEF3F7">${tekst}</text>` : ''}`;
  }

  /** Een gordijn aan een rail; samengeschoven blijft er 22 pixels stof over aan de kant. */
  function gordijn(dicht, opent, zon, met, tekst) {
    const id = ++nr;
    const MIN = 22;
    const rail = `<rect x="30" y="26" width="240" height="6" rx="3" fill="#8b96a3"/><circle cx="30" cy="29" r="6" fill="#8b96a3"/><circle cx="270" cy="29" r="6" fill="#8b96a3"/>`;
    let stof;
    let grepen;
    if (opent === 'links' || opent === 'rechts') {
      const b = MIN + (220 - MIN) * dicht;
      const x = opent === 'links' ? 40 : 260 - b;
      stof = baan(id, x, b);
      grepen = greep(opent === 'links' ? 40 + b : 260 - b, 160, true, met);
    } else {
      const b = MIN + (110 - MIN) * dicht;
      stof = baan(id, 40, b) + baan(id, 260 - b, b);
      // Een greep aan elke helft: welke je ook pakt, beide gaan mee.
      grepen = greep(40 + b, 160, true, met) + greep(260 - b, 160, true, met);
    }
    // Zon door een open kier: een streep licht op de vloer.
    const licht = zon && dicht < 0.95 ? `<rect x="${(opent === 'links' || opent === 'rechts' ? 70 : 150 - (1 - dicht) * 80).toFixed(1)}" y="262" width="${((1 - dicht) * 160).toFixed(1)}" height="18" rx="6" fill="#FFD27A" opacity="0.18"/>` : '';
    const label = tekst ? `<g transform="translate(150 290)"><text y="-6" text-anchor="middle" font-family="Bricolage Grotesque" font-weight="600" font-size="16" fill="#EEF3F7">${tekst}</text></g>` : '';
    return `${raam(id, zon)}${licht}${rail}${stof}${grepen}${label}`;
  }

  /** Een rolluik buiten het glas: de kast boven, de lamellen naar beneden, kiertjes licht als hij bijna dicht is. */
  function rolluik(dicht, zon, met, tekst) {
    const id = ++nr;
    const h = Math.round(RAAM.h * dicht);
    const kiertjes = dicht > 0.9 ? Array.from({ length: 18 }, (_, i) => `<rect x="${62 + (i % 9) * 20}" y="${52 + Math.floor(i / 9) * 100 + (i % 3) * 30}" width="10" height="1.4" fill="#FFD27A" opacity="0.5"/>`).join('') : '';
    return `${raam(id, zon)}<rect x="44" y="22" width="212" height="24" rx="4" fill="#4a5768"/><rect x="44" y="40" width="212" height="6" fill="#3c4757"/>
      <rect data-doek x="50" y="46" width="200" height="${h}" fill="url(#zw-lamel-${id})"/>${kiertjes}
      <rect x="47" y="${42 + h}" width="206" height="8" rx="3" fill="#7d8a99"/>
      ${standLijn(46 + h, tekst)}
      ${greep(150, 46 + h, false, met)}`;
  }

  /** Een screen buiten het glas: de kast boven, twee geleiders opzij, gaas waar de lucht doorheen schemert. */
  function screen(dicht, zon, met, tekst) {
    const id = ++nr;
    const h = Math.round(RAAM.h * dicht);
    return `${raam(id, zon)}<rect x="46" y="26" width="208" height="20" rx="5" fill="#4a5768"/>
      <rect x="47" y="44" width="5" height="218" rx="2" fill="#5b6a7c"/><rect x="248" y="44" width="5" height="218" rx="2" fill="#5b6a7c"/>
      <rect data-doek x="52" y="46" width="196" height="${h}" fill="url(#zw-gaas-${id})" opacity="0.88"/>
      <rect x="48" y="${42 + h}" width="204" height="9" rx="4" fill="#5b6a7c"/>
      ${standLijn(46 + h, tekst)}
      ${greep(150, 46 + h, false, met)}`;
  }

  /** Een rolgordijn of plissé binnen het raam: licht doek waar de zon zacht doorheen schijnt. */
  function rolgordijn(dicht, zon, met, tekst) {
    const id = ++nr;
    const h = Math.round((RAAM.h - 8) * dicht);
    return `${raam(id, zon)}<rect x="62" y="50" width="176" height="7" rx="3" fill="#d6d0c4"/>
      <rect data-doek x="63" y="57" width="174" height="${h}" fill="url(#zw-plisse-${id})" opacity="0.9"/>
      ${zon && h > 20 ? `<rect x="63" y="57" width="174" height="${h}" fill="#FFD27A" opacity="0.16"/>` : ''}
      <rect x="61" y="${54 + h}" width="178" height="6" rx="3" fill="#bfb6a6"/>
      ${standLijn(57 + h, tekst)}
      ${greep(150, 57 + h, false, met)}`;
  }

  /**
   * De tekening (de binnenkant van een svg van 300 bij 290) voor een soort, of null als de pagina hem zelf tekent.
   * `o.zon` zon op de gevel, `o.bedienen` met greep, `o.tekst` de stand in de tekening.
   */
  function tekening(soort, opent, dicht, o = {}) {
    const d = Math.max(0, Math.min(1, dicht ?? 0));
    if (soort === 'gordijn') return gordijn(d, opent, !!o.zon, !!o.bedienen, o.tekst ?? '');
    if (soort === 'rolluik') return rolluik(d, !!o.zon, !!o.bedienen, o.tekst ?? '');
    if (soort === 'rolgordijn') return rolgordijn(d, !!o.zon, !!o.bedienen, o.tekst ?? '');
    if (soort === 'screen') return screen(d, !!o.zon, !!o.bedienen, o.tekst ?? '');
    return null;
  }

  /** Van een punt in de tekening (300 bij 290) naar hoe ver dicht, 0 tot 1 in stappen van 5%. */
  function vanPunt(soort, opent, x, y) {
    let v;
    if (soort === 'gordijn') {
      // Dubbel: de rand van de linkerhelft staat op 40 + b, met b van 22 (open) tot 110 (dicht); rechts gespiegeld.
      if (opent === 'links') v = (x - 40 - 22) / (220 - 22);
      else if (opent === 'rechts') v = (260 - 22 - x) / (220 - 22);
      else v = ((x < 150 ? x : 300 - x) - 40 - 22) / (110 - 22);
    } else if (soort === 'rolgordijn') v = (y - 57) / 206;
    else v = (y - 46) / 214;
    return Math.round(Math.max(0, Math.min(1, v)) * 20) / 20;
  }

  global.zonwering = { tekening, vanPunt, eigen: (soort) => EIGEN.has(soort), liggend: (soort) => soort === 'gordijn' };
})(window);
