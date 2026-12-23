/*
 * Schets (23 december 2026, vraag van Ricardo): verwarmen in een ruimte buiten,
 * zoals een tuinhuis. Vier delen:
 *   - nu aan, met een eigen eindtijd in plaats van het dagdeel van het huis;
 *   - klaar om: de dienst begint zelf op tijd;
 *   - een melding een kwartier voor het eind, met Nog een uur;
 *   - het tuinhuis als lint op Vandaag, en wanneer dat mag.
 * Draait op de echte pagina's van het voorbeeldhuis: `gegevens` geeft het
 * voorbeeldhuis een tuinhuis met een meter en een kachel, `vandaagJs` zijn de
 * regels in vandaag.js die ervoor veranderen. De getallen zijn nagemaakt.
 */
'use strict';
(() => {
  const UUR = 3_600_000;
  const KWARTIER = UUR / 4;
  const ID = 'tuinhuis';
  const LINT = `kamer:${ID}`;
  const plan = { klaar: 20, eind: 23, doel: 19, begin: 18 + 1 / 3 };

  /** Buiten koud, en binnen alleen warm als de kachels aan staan. `u` is het uur na middernacht van vandaag. */
  const koud = (u) => 6.2 + 1.1 * Math.max(0, Math.sin(((u - 8) / 11) * Math.PI)) * (u % 24 > 8 && u % 24 < 19 ? 1 : 0);
  function warmte(u, metPlan) {
    if (!metPlan || u <= plan.begin) return koud(u);
    if (u <= plan.klaar) {
      const f = (u - plan.begin) / (plan.klaar - plan.begin);
      return 6.2 + (plan.doel - 6.2) * (1 - (1 - f) ** 1.5);
    }
    if (u <= plan.eind) return plan.doel + 0.15 * Math.sin((u - plan.klaar) * 5);
    return 5.4 + (plan.doel - 5.4) * Math.exp(-(u - plan.eind) / 2.6);
  }
  const rond = (c) => Math.round(c * 10) / 10;

  /** De antwoorden van de dienst, met het tuinhuis erbij. */
  function gegevens(pad, d) {
    if (pad.startsWith('api/vandaag')) {
      const gisteren = pad.includes('gisteren');
      const n = d.zones?.[0]?.kwartieren.length ?? 0;
      d.zones?.push({ zoneId: LINT, naam: 'Tuinhuis', goed: null, kwartieren: Array.from({ length: n }, (_, i) => rond(koud(i / 4) + (gisteren ? 0.4 : 0))) });
    } else if (pad.startsWith('api/vooruit') && d.zones) {
      const nul = new Date(d.vanMs).setHours(0, 0, 0, 0);
      const u = (i) => (d.vanMs + i * KWARTIER - nul) / UUR;
      const n = d.zones[0]?.reeks.length ?? 61;
      d.zones.push({
        id: LINT, naam: 'Tuinhuis',
        reeks: Array.from({ length: n }, (_, i) => rond(warmte(u(i), true))),
        kaal: Array.from({ length: n }, (_, i) => rond(warmte(u(i), false))),
        aan: [{ vanMs: nul + plan.begin * UUR, totMs: nul + plan.eind * UUR, soort: 'verwarmt' }],
        verwarmt: { id: 'climate.tuinhuis', naam: 'Kachels', perUur: 7.5 },
        doel: Array.from({ length: n }, (_, i) => (u(i) >= plan.klaar && u(i) < plan.eind ? plan.doel : null)),
      });
    } else if (pad.startsWith('api/thermisch') && d.zones) {
      d.zones.push({ id: LINT, naam: 'Tuinhuis', verborgen: null, k: 0.26, tauUur: 3.9, rustUren: 60, zonPerKw: null, zonKwartieren: 0, zeker: { afkoelen: 2, zon: 0 }, apparaten: [{ id: 'climate.tuinhuis', naam: 'Kachels', stand: 'verwarmt', perUur: 7.5, kwartieren: 40, zeker: 2 }], openKwartieren: 0 });
    } else if (pad === 'api/huis') {
      const buiten = d.etages?.find((e) => e.ruimtes.some((r) => r.buiten));
      buiten?.ruimtes.push({ ...buiten.ruimtes[0], id: ID, naam: 'Tuinhuis', temperatuurC: 6.2, vochtPct: 78, buiten: { soort: 'tuinhuis', auto: false, tuinhuis: false }, apparaten: [], zones: [] });
    }
    return d;
  }

  /** Wat er in vandaag.js verandert: buiten onderaan, een eigen zin, en ijs dat bij kou donkerder wordt. */
  const vandaagJs = [
    ["const STOPS = [[16.8,", 'const STOPS = [[5, [70, 122, 200]], [12, [84, 160, 226]], [16.8,'],
    ['function etageVan(zoneId) {', `function etageVan(zoneId) {\n  if (zoneId === '${LINT}') return 999;`],
    ['function karakter(z, lijst) {', `function karakter(z, lijst) {\n  if (z.id === '${LINT}') return 'Klaar om 20:00, 19°';`],
    ['function uitleg(z, v) {', `function uitleg(z, v) {\n  if (z.id === '${LINT}') return 'De kachels gaan om 18:20 aan en om 23:00 uit. Daarna koelt het snel af: rond middernacht is het nog 15°.';`],
    // Wat klaarstaat, gebeurt echt: geen "zou".
    ["        kop: t(a.soort === 'verwarmt' ?", `        kop: z.id === '${LINT}' ? 'De kachels gaan aan' : t(a.soort === 'verwarmt' ?`],
    ["        zin: a.soort === 'verwarmt' && doel != null ?", `        zin: z.id === '${LINT}' ? 'Voor 19° in het tuinhuis om 20:00.' : a.soort === 'verwarmt' && doel != null ?`],
    // Tussen binnen en buiten een streep met het woord Buiten; zonder ruimte buiten is er niets.
    ['hoogtes(lijst.length, ONDER - top - 4, smal)', `hoogtes(lijst.length, ONDER - top - 4 - (lijst.some((z) => z.id === '${LINT}') ? 30 : 0), smal)`],
    ['    const open = z.id === kamer;\n    const h = open ? hOpen : hDicht;', `    if (z.id === '${LINT}') {
      s += \`<text x="\${smal ? 10 : 6}" y="\${(top + 17).toFixed(1)}" class="sub-licht b">Buiten</text><line x1="\${smal ? 62 : X0}" x2="\${smal ? W - 10 : X1}" y1="\${(top + 13).toFixed(1)}" y2="\${(top + 13).toFixed(1)}" stroke="#fff" stroke-opacity="0.22"/>\`;
      top += 30;
    }
    const open = z.id === kamer;
    const h = open ? hOpen : hDicht;`],
    // Van 6 tot 19 graden is te veel voor een streep per graad.
    ['for (let c = Math.ceil(lo); c <= Math.floor(hi); c++) if (', 'for (let c = Math.ceil(lo); c <= Math.floor(hi); c++) if ((hi - lo < 9 || c % 5 === 0) && '],
    // Naast het huis, op de grond: klein en met een plat dak.
    ['  return `<defs><radialGradient id="hz">', `  const th = lijst.find((k) => k.id === '${LINT}');
  if (th) {
    const T = th.T(tNu);
    const aan = kamer === '${LINT}';
    s += \`<g class="kamerknop" data-kamer="${LINT}" role="button" tabindex="0" aria-label="Tuinhuis"><path d="M416 334 H508" stroke="#EEF3F7" stroke-opacity="0.55" stroke-width="2" stroke-linecap="round"/><path d="M422 338 H502 V398 H422 Z" fill="\${kleur(T, aan ? 0.55 : 0.36)}" stroke="\${aan ? '#fff' : kleur(T, 0.7)}" stroke-width="\${aan ? 2.5 : 1.2}" stroke-linejoin="round"/><text x="462" y="376" text-anchor="middle" class="huis-graad" style="font-size: 24px">\${nl(T)}°</text></g>\`;
  }
  return \`<defs><radialGradient id="hz">`],
  ];

  /** Bij Instellingen, Klimaat: onder Andere kamers een kopje Buiten. */
  const comfortJs = [
    ["    ...anderDeel,\n    { kop: t('w.hetHeleHuis') },", "    ...anderDeel,\n    { kop: 'Buiten' },\n    { id: 'buiten-tuinhuis', titel: 'Tuinhuis', zin: 'met de hand, haard en heater', stand: 'goed' },\n    { kop: t('w.hetHeleHuis') },"],
  ];

  if (typeof window === 'undefined') {
    module.exports = { vandaagJs, comfortJs };
    return;
  }

  const echt = window.fetch.bind(window);
  window.fetch = async (wat, opties) => {
    const a = await echt(wat, opties);
    const pad = new URL(typeof wat === 'string' ? wat : (wat.url ?? String(wat)), location.href).href.split('/').slice(3).join('/');
    if (!a.ok || !/^api\/(vandaag|vooruit|thermisch|huis)(\?|$)/.test(pad)) return a;
    return new Response(JSON.stringify(gegevens(pad, await a.json())), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  const seg = (naam, keuzes) => `<div class="keuze hand-seg" role="group" aria-label="${naam}">${keuzes.map(([w, aan]) => `<button type="button" aria-pressed="${!!aan}">${w}</button>`).join('')}</div>`;

  function wijzer(doel, nu) {
    const hoek = (c) => (-225 + ((c - 5) / 20) * 270) * (Math.PI / 180);
    const punt = (c, r) => [105 + r * Math.cos(hoek(c)), 100 + r * Math.sin(hoek(c))].map((x) => x.toFixed(1));
    let s = '';
    for (let c = 5; c <= 25.01; c += 20 / 28) {
      const [[x1, y1], [x2, y2]] = [punt(c, 78), punt(c, 88)];
      const tussen = c >= nu && c <= doel;
      s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${tussen ? '#ff9a6b' : 'rgba(255,255,255,0.18)'}" stroke-width="${tussen ? 3 : 2}" stroke-linecap="round"/>`;
    }
    const [dx, dy] = punt(doel, 66);
    return `<svg class="hand-wijzer" viewBox="0 0 210 190" role="img" aria-label="Doel ${doel} graden">${s}<circle cx="${dx}" cy="${dy}" r="6" fill="#ff9a6b"/>
      <text x="105" y="112" text-anchor="middle" font-family="Bricolage Grotesque" font-weight="600" font-size="50" fill="currentColor">${doel}°</text>
      <text x="105" y="136" text-anchor="middle" font-family="Figtree" font-size="13" fill="#8494a5">nu ${String(nu).replace('.', ',')}°</text></svg>`;
  }

  /** De weg naar warm: beginnen, klaar, uit. */
  const verloop = () => `<svg class="th-verloop" viewBox="0 0 330 92" aria-hidden="true">
      <defs><linearGradient id="th-g" x1="0" x2="1"><stop offset="0" stop-color="#4a92d6"/><stop offset=".22" stop-color="#8f86ff"/><stop offset=".36" stop-color="#f7b548"/><stop offset=".78" stop-color="#f7b548"/><stop offset="1" stop-color="#8f86ff"/></linearGradient></defs>
      <path d="M6 66C40 60 60 26 104 20H262C276 32 296 46 324 52V72H6Z" fill="url(#th-g)" opacity=".28"/><path d="M6 66C40 60 60 26 104 20H262C276 32 296 46 324 52" fill="none" stroke="url(#th-g)" stroke-width="3" stroke-linecap="round"/>
      ${[[6, 66, '18:20', 'begint', 'start'], [104, 20, '20:00', '19°', 'middle'], [262, 20, '23:00', 'uit', 'middle']].map(([x, y, k, w, a]) => `<circle cx="${x}" cy="${y}" r="4.5" fill="#fff"/><text x="${a === 'start' ? 0 : x}" y="88" text-anchor="${a}"><tspan class="k">${k}</tspan> ${w}</text>`).join('')}</svg>`;

  const delen = {
    /** Nu aan: hoe lang kies je zelf, het dagdeel van het huis doet er niet toe. */
    nu: () => ({
      naam: 'Tuinhuis', zin: 'Nu 6,2° · 78% vocht · uit',
      html: `${seg('Wanneer', [['Nu aan', true], ['Klaar om']])}
        <div class="hand-knoprij"><button type="button">−</button>${wijzer(19, 6.2)}<button type="button">+</button></div>
        <div class="hand-vraag"><span>Welke kachel</span>${seg('Welke kachel', [['Haard'], ['Heater'], ['Beide', true]])}</div>
        ${window.tijdschuif.html('th-nu', { ...window.tijdschuif.hoeLang(15), schaal: [[15, 0], [60, 20], [360, 100]], merken: [1, 2, 3, 4, 5, 6].map((u) => ({ v: u * 60, boven: `${u} uur`, onder: `${18 + u === 24 ? '00' : 18 + u}:00` })), vraag: 'Hoe lang', g: [300], op: () => {} })}
        <div class="hand-hoe">Over ongeveer 1 uur 40 min is het 19°. Een kwartier voor het eind krijg je een melding.</div>
        <div class="hand-onder"><button type="button" class="hand-zet">Zet aan tot 23:00</button></div>`,
    }),
    /** Klaar om: de dienst rekent terug wanneer de kachels aan moeten. */
    klaar: () => ({
      naam: 'Tuinhuis', zin: 'Nu 6,2° · 78% vocht · uit',
      html: `${seg('Wanneer', [['Nu aan'], ['Klaar om', true]])}
        ${seg('Dag', [['Vandaag', true], ['Morgen'], ['Andere dag']])}
        <div class="th-doel"><span>Hoe warm</span><button type="button">−</button><b>19°</b><button type="button">+</button></div>
        ${window.tijdschuif.vanTot('th-klaar', { van: '20:00', tot: '23:00', begin: 720, kleur: 'aan', namen: ['Klaar om', 'Uit om'], op: () => {} })}
        ${verloop()}
        <div class="hand-hoe">Beide kachels, ongeveer 9 kWh. Zorg dat er niets voor de kachels staat: ze gaan aan als er nog niemand is.</div>
        <div class="hand-onder"><button type="button" class="hand-zet">Klaar om 20:00</button></div>`,
    }),
    /** Wanneer een ruimte buiten op Vandaag mag, en wat de bewoner kiest. */
    keuze: () => ({
      naam: 'Tuinhuis', zin: 'Buiten · dichte ruimte',
      html: `<div class="hand-vraag"><span>Op Vandaag</span></div>
        <div class="th-keuzes">${[['Als er iets gebeurt', 'Op dagen dat het aan is, aan was of klaarstaat', true], ['Altijd', 'Ook als het er koud is'], ['Nooit', 'Alleen in de tuin op Thuis']].map(([a, b, aan]) => `<button type="button" aria-pressed="${!!aan}"><i></i><span><b>${a}</b><small>${b}</small></span></button>`).join('')}</div>
        <div class="hand-vraag"><span>Dit kan omdat</span></div>
        <ul class="th-ja">${[['Het een dichte ruimte is', 'tuinhuis, schuur of garage'], ['Er een eigen meter hangt', 'Sensor tuinhuis, 6,2°'], ['Er iets staat dat verwarmt of koelt', 'Haard en heater']].map(([a, b]) => `<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><span><b>${a}</b><small>${b}</small></span></li>`).join('')}</ul>
        <div class="hand-hoe">Het tuinhuis telt niet mee als kamer van je huis. De regeling en de cv letten er niet op.</div>`,
    }),
  };

  window.tuinhuisSchets = {
    blad: (welk) => window.hand.openVrij(`th-${welk}`, delen[welk]),
    /** De ruimte buiten in het rechtervak van Klimaat (wand), of als eigen pagina (telefoon). */
    klimaat(vak) {
      vak.innerHTML = `<div class="th-klimaat"><div class="th-kop"><h2>Tuinhuis</h2><span>nu <b>6,2°</b></span></div>${delen.keuze().html}</div>`;
    },
    /** Een kwartier voor het eind: over de pagina, boven aan het scherm. */
    melding() {
      const m = document.createElement('div');
      m.className = 'th-melding';
      m.innerHTML = '<header><img src="kit/merk.svg" alt=""><b>SunArc</b><span>nu</span></header><strong>Het tuinhuis gaat om 23:00 uit</strong><p>Het is er 19°. Daarna koelt het in een uur af naar 15°.</p><div><button type="button">Nog een uur</button><button type="button">Nu uit</button></div>';
      document.body.append(m);
    },
    stijl() {
      const s = document.createElement('style');
      s.textContent = `
        [data-huis] { overflow: visible; }
        .th-doel { display: grid; grid-template-columns: 1fr 48px 74px 48px; align-items: center; gap: 6px; }
        .th-doel span { font-size: 14px; font-weight: 600; color: var(--zacht); }
        .th-doel b { text-align: center; font-family: var(--kop); font-size: 34px; font-weight: 600; }
        .th-doel button { height: 48px; border: 0; border-radius: 15px; background: rgba(255,255,255,.08); color: inherit; font-size: 22px; }
        .th-klimaat { display: grid; gap: 14px; align-content: start; }
        .th-kop { display: flex; justify-content: space-between; align-items: baseline; }
        .th-kop h2 { margin: 0; font-family: var(--kop); font-size: 22px; font-weight: 600; }
        .th-kop span { color: var(--zacht); } .th-kop b { color: var(--tekst); font-size: 20px; }
        .th-verloop { width: 100%; display: block; overflow: visible; }
        .th-verloop text { font: 500 12.5px Figtree, sans-serif; fill: var(--zacht); }
        .th-verloop .k { font-weight: 700; fill: var(--tekst); }
        .th-keuzes { display: grid; gap: 8px; }
        .th-keuzes button { display: flex; gap: 12px; align-items: center; text-align: left; padding: 12px 14px; border-radius: 16px; border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.04); color: inherit; font: inherit; }
        .th-keuzes button[aria-pressed='true'] { border-color: var(--zon); background: rgba(247,181,72,.1); }
        .th-keuzes i { width: 20px; height: 20px; flex: none; border-radius: 50%; border: 2px solid rgba(255,255,255,.35); box-sizing: border-box; }
        .th-keuzes [aria-pressed='true'] i { border: 6px solid var(--zon); }
        .th-keuzes b, .th-ja b { display: block; font-size: 15px; font-weight: 600; }
        .th-keuzes small, .th-ja small { display: block; font-size: 13px; color: var(--gedempt); }
        .th-ja { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
        .th-ja li { display: flex; gap: 12px; align-items: flex-start; }
        .th-ja svg { width: 20px; height: 20px; flex: none; color: var(--mint); }
        .th-melding { position: fixed; z-index: 90; left: 10px; right: 10px; top: 12px; padding: 14px 16px; border-radius: 24px; background: #1c2536; box-shadow: 0 18px 50px rgba(0,0,0,.55); color: var(--tekst); font-family: Figtree, sans-serif; }
        .th-melding header { display: flex; gap: 8px; align-items: center; font-size: 13px; color: var(--zacht); margin-bottom: 8px; }
        .th-melding header img { width: 18px; height: 18px; }
        .th-melding header b { font-weight: 600; }
        .th-melding strong { font-size: 16px; font-weight: 700; }
        .th-melding p { margin: 3px 0 12px; font-size: 14px; color: var(--zacht); }
        .th-melding div { display: flex; gap: 8px; }
        .th-melding button { flex: 1; height: 42px; border: 0; border-radius: 14px; background: rgba(255,255,255,.1); color: inherit; font: 600 14.5px Figtree, sans-serif; }
        .th-melding button:first-child { background: var(--zon); color: #1a1206; }`;
      document.head.append(s);
    },
  };
})();
