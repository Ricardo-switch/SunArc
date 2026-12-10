/*
 * Gordijnen, rolluiken, rolgordijnen, en ramen en deuren (schets, 10 december 2026, kwaliteitsronde 3 blok 7e), voor
 * Wand-Zonwering en Tel-Zonwering. De tekening is de bediening, zoals bij de screen (besluit 121): je sleept het doek.
 *
 * Wat anders is dan nu:
 * - **Elke soort zijn eigen tekening.** Nu heet alles wat Home Assistant een `cover.` noemt een scherm, met het doek van
 *   een screen. Straks: een gordijn (`curtain`) hangt aan een rail en schuift opzij; een rolluik (`shutter`) rolt buiten
 *   het glas omlaag, met lamellen; een rolgordijn of plissé (`shade`, `blind`) zakt binnen het raam. Een screen en een
 *   zonnescherm blijven zoals ze zijn.
 * - **Een gordijn bedien je horizontaal**: sleep de rand van het doek opzij. Een dubbel gordijn (standaard) gaat met
 *   beide helften tegelijk; een enkel gordijn zet je bij Apparaten op "naar links" of "naar rechts".
 * - **Ramen en deuren** (`binary_sensor.` met klasse door, window, opening, garage_door): in het blad van de kamer en
 *   op Thuis, met hoe lang al open. Het huis doet er niets mee, behalve dat het thermisch model de minuten met een open
 *   raam of deur niet meetelt (keuze Ricardo: tonen en leren).
 * - **Het plaatje springt niet terug.** Wat je kiest, blijft staan tot Home Assistant de nieuwe stand meldt (hooguit
 *   2 minuten), ook op Apparaten. Nu vergeet Apparaten het na 8 tellen en springt het doek terug naar open.
 *
 * Alle doeken: 0 is open, 1 is dicht. Home Assistant zegt het andersom (100 is open).
 *
 * Hash: (geen) de drie nieuwe soorten naast elkaar · #enkel een enkel gordijn en waar je dat kiest · #ramen ramen en
 * deuren in de kamer en op Thuis.
 */
(function (global) {
  'use strict';

  let nr = 0;
  const RAAM = { x: 56, y: 46, b: 188, h: 214 };

  /** Het raam zelf: lucht, kozijn, middenstijl, en zon als die op de gevel staat. */
  function raam(id, zon) {
    return `<defs>
        <linearGradient id="lucht-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5d8fc0"/><stop offset="1" stop-color="#9cc1e0"/></linearGradient>
        <linearGradient id="straal-${id}" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F7B548" stop-opacity="0.55"/><stop offset="1" stop-color="#F7B548" stop-opacity="0"/></linearGradient>
        <linearGradient id="stof-${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7c6a55"/><stop offset="0.35" stop-color="#b59d7f"/><stop offset="0.6" stop-color="#cdb594"/><stop offset="1" stop-color="#8a7660"/></linearGradient>
        <pattern id="lamel-${id}" width="10" height="9" patternUnits="userSpaceOnUse"><rect width="10" height="9" fill="#55606e"/><rect width="10" height="2.4" y="0" fill="#6b7787"/><rect width="10" height="1" y="8" fill="#3a434f"/></pattern>
        <pattern id="plisse-${id}" width="12" height="8" patternUnits="userSpaceOnUse"><rect width="12" height="8" fill="#e7dfd0"/><path d="M0 0 L12 4 L0 8" fill="none" stroke="#c9bea9" stroke-width="1"/></pattern>
      </defs>
      <rect x="0" y="0" width="300" height="290" rx="16" fill="#26313f"/>
      ${zon ? `<polygon points="300,0 300,120 120,290 40,290" fill="url(#straal-${id})" opacity="0.6"/><circle cx="282" cy="22" r="14" fill="#FFD27A"/>` : ''}
      <rect x="${RAAM.x}" y="${RAAM.y}" width="${RAAM.b}" height="${RAAM.h}" rx="4" fill="url(#lucht-${id})" stroke="#6b7a8c" stroke-width="6"/>
      <line x1="150" y1="46" x2="150" y2="260" stroke="#6b7a8c" stroke-width="5"/>
      <rect x="64" y="160" width="76" height="92" fill="#ffffff" opacity="0.12"/>`;
  }

  /** Een greep om te slepen, liggend (pijlen opzij) of staand (pijlen op en neer). */
  function greep(x, y, liggend) {
    return liggend
      ? `<g data-greep transform="translate(${x} ${y})"><rect x="-9" y="-26" width="18" height="52" rx="9" fill="#EEF3F7"/><path d="M-3 -8 v16 M3 -8 v16" stroke="#0b1424" stroke-width="2" stroke-linecap="round"/></g>`
      : `<g data-greep transform="translate(${x} ${y})"><rect x="-24" y="-8.5" width="48" height="17" rx="8.5" fill="#EEF3F7"/><line x1="-12" y1="0" x2="12" y2="0" stroke="#0b1424" stroke-width="2" stroke-linecap="round"/></g>`;
  }

  /** Plooien in een baan stof: vaste aantallen, dus samengeschoven liggen ze dichter op elkaar. */
  function baan(id, x, b) {
    const n = 7;
    let s = `<rect x="${x}" y="34" width="${b}" height="240" fill="url(#stof-${id})"/>`;
    for (let i = 1; i < n; i++) {
      const px = x + (b * i) / n;
      s += `<line x1="${px}" y1="34" x2="${px}" y2="274" stroke="#5e4f3f" stroke-opacity="${0.25 + 0.35 * (1 - b / 110)}" stroke-width="${1.2 + 2 * (1 - b / 110)}"/>`;
    }
    // De zoom onderaan, een golfje.
    s += `<path d="M${x} 274 ${Array.from({ length: n }, () => `q ${b / n / 2} 5 ${b / n} 0`).join(' ')}" fill="none" stroke="#6b5a47" stroke-width="2"/>`;
    return s;
  }

  /**
   * Een gordijn aan een rail. `dicht` 0 tot 1; `soort`: 'dubbel', 'links' (gaat naar links open, schuift naar rechts
   * dicht) of 'rechts'. Samengeschoven blijft er 22 pixels stof over aan de kant.
   */
  function gordijn(dicht, soort, zon) {
    const id = ++nr;
    const MIN = 22;
    const rail = `<rect x="30" y="26" width="240" height="6" rx="3" fill="#8b96a3"/><circle cx="30" cy="29" r="6" fill="#8b96a3"/><circle cx="270" cy="29" r="6" fill="#8b96a3"/>`;
    let stof = '';
    let gx;
    let tweede = '';
    if (soort === 'dubbel') {
      const b = MIN + (110 - MIN) * dicht;
      stof = baan(id, 40, b) + baan(id, 260 - b, b);
      gx = 40 + b;
      // Bij dubbel een greep aan elke helft: welke je ook pakt, beide gaan mee.
      tweede = greep(260 - b, 160, true);
    } else {
      const b = MIN + (220 - MIN) * dicht;
      const x = soort === 'links' ? 40 : 260 - b;
      stof = baan(id, x, b);
      gx = soort === 'links' ? 40 + b : 260 - b;
    }
    // Zon door een open kier: een streep licht op de vloer.
    const licht = zon && dicht < 0.95 ? `<rect x="${soort === 'dubbel' ? 150 - (1 - dicht) * 80 : 70}" y="262" width="${(1 - dicht) * 160}" height="18" rx="6" fill="#FFD27A" opacity="0.18"/>` : '';
    return { svg: `${raam(id, zon)}${licht}${rail}${stof}${greep(gx, 160, true)}${tweede}`, id };
  }

  /** Een rolluik buiten het glas: de kast boven, de lamellen naar beneden, kiertjes licht als hij bijna dicht is. */
  function rolluik(dicht, zon) {
    const id = ++nr;
    const h = Math.round(RAAM.h * dicht);
    const kiertjes = dicht > 0.9 ? Array.from({ length: 18 }, (_, i) => `<rect x="${62 + (i % 9) * 20}" y="${52 + Math.floor(i / 9) * 100 + (i % 3) * 30}" width="10" height="1.4" fill="#FFD27A" opacity="0.5"/>`).join('') : '';
    return {
      svg: `${raam(id, zon)}<rect x="44" y="22" width="212" height="24" rx="4" fill="#4a5768"/><rect x="44" y="40" width="212" height="6" fill="#3c4757"/>
        <rect data-doek x="50" y="46" width="200" height="${h}" fill="url(#lamel-${id})"/>${kiertjes}
        <rect x="47" y="${42 + h}" width="206" height="8" rx="3" fill="#7d8a99"/>
        <line x1="270" y1="46" x2="270" y2="260" stroke="#ffffff" stroke-opacity="0.15" stroke-width="4" stroke-linecap="round"/>
        <line x1="270" y1="46" x2="270" y2="${46 + h}" stroke="#EEF3F7" stroke-width="4" stroke-linecap="round" ${h ? '' : 'style="display: none"'}/>
        ${greep(150, 46 + h, false)}`,
      id,
    };
  }

  /** Een rolgordijn of plissé binnen het raam: licht doek waar de zon zacht doorheen schijnt. */
  function rolgordijn(dicht, zon) {
    const id = ++nr;
    const h = Math.round((RAAM.h - 8) * dicht);
    return {
      svg: `${raam(id, zon)}<rect x="62" y="50" width="176" height="7" rx="3" fill="#d6d0c4"/>
        <rect data-doek x="63" y="57" width="174" height="${h}" fill="url(#plisse-${id})" opacity="0.9"/>
        ${zon && h > 20 ? `<rect x="63" y="57" width="174" height="${h}" fill="#FFD27A" opacity="0.16"/>` : ''}
        <rect x="61" y="${54 + h}" width="178" height="6" rx="3" fill="#bfb6a6"/>
        <line x1="270" y1="46" x2="270" y2="260" stroke="#ffffff" stroke-opacity="0.15" stroke-width="4" stroke-linecap="round"/>
        <line x1="270" y1="46" x2="270" y2="${57 + h}" stroke="#EEF3F7" stroke-width="4" stroke-linecap="round" ${h ? '' : 'style="display: none"'}/>
        ${greep(150, 57 + h, false)}`,
      id,
    };
  }

  /** De tekst van de stand. */
  const woord = (dicht) => (dicht <= 0.02 ? 'Open' : dicht >= 0.98 ? 'Dicht' : `${Math.round(dicht * 100)}% dicht`);

  /*
   * Een blad om te bedienen: kop, tekening, Open/Half/stand/Dicht en een regel. `teken(dicht)` geeft de svg; slepen
   * werkt met de vinger en de muis, horizontaal bij een gordijn.
   */
  function blad(el, o) {
    let dicht = o.dicht;
    const tekenNu = () => {
      const { svg } = o.teken(dicht);
      const nu = Math.round(dicht * 100);
      const keuzes = [['0', 'Open'], ['50', 'Half'], ...(nu !== 0 && nu !== 50 && nu !== 100 ? [[String(nu), `${nu}%`]] : []), ['100', 'Dicht']];
      el.innerHTML = `<div class="kop"><div><h2>${o.naam}</h2><span class="klein" data-standwoord>${woord(dicht)}${o.onder ? ` · ${o.onder}` : ''}</span></div>${o.pil ?? ''}</div>
        <div class="beeld"><svg viewBox="0 0 300 290" width="300" height="290" role="img" aria-label="${o.naam}, ${woord(dicht)}" style="touch-action: none; cursor: ${o.liggend ? 'ew-resize' : 'ns-resize'}" data-sleep>${svg}</svg></div>
        <div class="keuze" style="grid-template-columns: repeat(${keuzes.length}, 1fr)" role="group" aria-label="Stand">${keuzes.map(([v, tekst]) => `<button type="button" data-zet="${v}" aria-pressed="${Number(v) === nu}">${tekst}</button>`).join('')}</div>
        ${o.extra ?? ''}
        <div class="regel"><span class="bol" style="width: 18px; height: 18px; margin-top: 1px; flex: none"></span><span>${o.regel}</span></div>`;
    };
    tekenNu();
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-zet]');
      if (!b) return;
      dicht = Number(b.dataset.zet) / 100;
      tekenNu();
    });
    el.addEventListener('pointerdown', (e) => {
      const svg = e.target.closest('[data-sleep]');
      if (!svg) return;
      e.preventDefault();
      svg.setPointerCapture(e.pointerId);
      const zet = (ev) => {
        const r = svg.getBoundingClientRect();
        const x = ((ev.clientX - r.left) / r.width) * 300;
        const y = ((ev.clientY - r.top) / r.height) * 290;
        dicht = Math.round(Math.max(0, Math.min(1, o.vanPunt(x, y))) * 20) / 20;
        const nieuw = o.teken(dicht).svg;
        svg.innerHTML = nieuw;
        el.querySelector('[data-standwoord]').textContent = `${woord(dicht)}${o.onder ? ` · ${o.onder}` : ''}`;
      };
      zet(e);
      const beweeg = (ev) => zet(ev);
      svg.addEventListener('pointermove', beweeg);
      svg.addEventListener('pointerup', () => { svg.removeEventListener('pointermove', beweeg); tekenNu(); }, { once: true });
    });
  }

  /** Van een punt in de tekening naar hoe ver dicht, per soort. */
  const VAN = {
    // Dubbel: de rand van de linkerhelft staat op 40 + b, met b van 22 (open) tot 110 (dicht); rechts gespiegeld.
    dubbel: (x) => ((x < 150 ? x : 300 - x) - 40 - 22) / (110 - 22),
    links: (x) => (x - 40 - 22) / (220 - 22),
    rechts: (x) => (260 - 22 - x) / (220 - 22),
    rolluik: (_x, y) => (y - 46) / 214,
    rolgordijn: (_x, y) => (y - 57) / 206,
  };

  /* ------------------------------------------------------------ ramen en deuren */

  /** Een deur in de gevel die openstaat (of dicht), met hoe lang al. */
  function deur(open, minuten) {
    const id = ++nr;
    return `<svg viewBox="0 0 300 290" width="300" height="290" role="img" aria-label="Voordeur ${open ? `open, ${minuten} minuten` : 'dicht'}">
      <defs><linearGradient id="binnen-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD9A0" stop-opacity="0.9"/><stop offset="1" stop-color="#F7B548" stop-opacity="0.5"/></linearGradient></defs>
      <rect x="0" y="0" width="300" height="290" rx="16" fill="#26313f"/>
      <rect x="0" y="0" width="300" height="250" rx="16" fill="#2d3a4b"/>
      <g stroke="#3a4859" stroke-width="2">${Array.from({ length: 12 }, (_, i) => `<line x1="0" y1="${20 + i * 20}" x2="300" y2="${20 + i * 20}"/>`).join('')}</g>
      <rect x="0" y="250" width="300" height="40" fill="#1f2a37"/>
      <rect x="96" y="54" width="108" height="196" rx="3" fill="${open ? `url(#binnen-${id})` : '#1a2230'}" stroke="#6b7a8c" stroke-width="6"/>
      ${open ? `<polygon points="99,57 99,247 60,262 60,44" fill="#5b6a7c" stroke="#7d8a99" stroke-width="2"/><circle cx="70" cy="155" r="3.5" fill="#EEF3F7"/><polygon points="99,247 201,247 260,286 40,286" fill="#FFD27A" opacity="0.18"/>` : `<rect x="99" y="57" width="102" height="190" fill="#5b6a7c"/><circle cx="190" cy="155" r="3.5" fill="#EEF3F7"/>`}
      <rect x="112" y="72" width="22" height="34" rx="2" fill="#9cc1e0" opacity="${open ? 0 : 0.5}"/>
      ${open ? `<g transform="translate(150 30)"><rect x="-48" y="-14" width="96" height="28" rx="14" fill="#FF7A4D"/><text x="0" y="5" text-anchor="middle" font-family="Figtree" font-weight="700" font-size="14" fill="#0b1424">${minuten} min open</text></g>` : ''}
    </svg>`;
  }

  /** Nieuwe pictogrammen (voorstel, in de stijl van kit/iconen.js): raam, gordijn, rolluik, rolgordijn. */
  const PAD = {
    raam: '<rect x="5" y="3.5" width="14" height="17" rx="1.6"/><path d="M12 3.5v17M5 12h14"/>',
    gordijn: '<path d="M3 4h18"/><path d="M5 4c0 6 1.5 12 3.5 16H5M19 4c0 6-1.5 12-3.5 16H19"/><path d="M7.5 4c.3 5 1 10 2.5 16M16.5 4c-.3 5-1 10-2.5 16"/>',
    rolluik: '<rect x="4" y="3" width="16" height="4" rx="1"/><path d="M5 7v10h14V7M5 10.5h14M5 14h14"/>',
    rolgordijn: '<rect x="5" y="3.5" width="14" height="17" rx="1.6"/><path d="M7 6h10v8H7z" fill="currentColor" fill-opacity="0.25"/><path d="M7 14h10"/>',
  };
  const ik = (naam) => (PAD[naam] ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PAD[naam]}</svg>` : global.iconen?.svg?.(naam) ?? '');

  global.zonweringSchets = { gordijn, rolluik, rolgordijn, blad, VAN, deur, woord, ik };
})(window);
