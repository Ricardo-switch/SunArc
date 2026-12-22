/*
 * Energie bij een nieuw huis (schets, 22 december 2026, wens Ricardo): wat nog
 * komt blijft op zijn plek staan en zegt hoe lang nog. Drie soorten:
 * komt vanzelf (violet, een teller), vraagt iets van je (oranje, een knop), en
 * wat niet bij je huis hoort: dat staat er niet. Verzonnen cijfers.
 */
(function (global) {
  'use strict';
  const START = 8;
  const DAG = [3.1, 8.2, 7.6, 9.0, 8.4, 10.9, 11.3, 7.9, 4.2];
  const NACHT = [66, 58, 71, 62, 64, 60, 68];
  const STAND = {
    dag1: { knop: 'Dag 1', nachten: 1, dagen: [3.1, 6.4], gas: 5.2, amp: 11, zin: 'Je meter telt mee sinds gisteren' },
    dag4: { knop: 'Dag 4', nachten: 4, dagen: [...DAG.slice(0, 4), 4.9], gas: 14.6, amp: 14, zin: 'Je meter telt mee sinds 8 december' },
    week: { knop: 'Na een week', nachten: 7, dagen: DAG, gas: 31.2, amp: 17, zin: 'Je meter telt mee sinds 8 december' },
  };
  const nl = (n, d = 1) => n.toLocaleString('nl-NL', { minimumFractionDigits: d, maximumFractionDigits: d });
  const som = (l) => l.reduce((a, b) => a + b, 0);
  const s = { stand: 'dag1', prijzen: false, blik: 'periode' };
  const nu = () => STAND[s.stand];
  const nog = () => 7 - nu().nachten;
  const nachten = (n) => `${n} ${n === 1 ? 'nacht' : 'nachten'}`;
  const altijd = () => (nog() ? 0 : 23.2);

  const titel = () => `Je gebruikte ${nl(som(nu().dagen))} kWh stroom`;
  const kosten = () => som(nu().dagen) * 0.27 + nu().gas * 1.35;
  const cijfers = () => `
    <div class="en-cijfer"><span class="mini">Stroom</span><span class="getal">${nl(som(nu().dagen))}<small>kWh</small></span></div>
    <div class="en-cijfer"><span class="mini">Gas</span><span class="getal">${nl(nu().gas)}<small>m³</small></span></div>
    ${s.prijzen
    ? `<div class="en-cijfer"><span class="mini">Kosten</span><span class="getal">€ ${nl(kosten(), 0)}</span></div>`
    : '<button type="button" class="en-cijfer" data-prijzen><span class="mini">Kosten</span><span class="doe">Vul je prijzen in ›</span></button>'}`;

  function sluip() {
    const n = nu().nachten;
    const staven = NACHT.map((h, i) => (i < n ? `<i class="er" style="height: ${h}%"></i>` : '<i></i>')).join('');
    return `<section class="glas en-kaart"><div class="en-kop"><h2 class="kop-3">Sluipverbruik</h2>${nog() ? `<span class="en-nog">nog ${nachten(nog())}</span>` : '<span class="getal">118 W</span>'}</div>
      <p class="en-zin">${nog() ? 'Straks zie je hier wat je huis ’s nachts gebruikt.' : 'Zoveel gebruikt je huis in een gewone nacht.'}</p>
      <div class="en-nachten" role="img" aria-label="${n} van 7 nachten gemeten">${staven}</div></section>`;
  }
  const aansluiting = () => `<section class="glas en-kaart"><div class="en-kop"><h2 class="kop-3">Aansluiting</h2><span class="getal">${nu().amp} A</span></div>
      <p class="en-zin">Je hoogste moment tot nu toe, van 25 A.</p>
      ${nog() ? `<p class="en-zin"><span class="en-nog">nog ${nog()} ${nog() === 1 ? 'dag' : 'dagen'}</span>, dan zie je hoe laat het druk is.</p>` : '<p class="en-zin">Meestal druk tussen 17:00 en 19:00.</p>'}</section>`;

  function stroom() {
    const tot = som(nu().dagen);
    const a = altijd();
    const T = 24;
    const B = 356;
    const splits = nog() ? 262 : T + (B - T) * (1 - a / tot);
    const lint = (y0, y1, y2, y3, extra) => `<path d="M84 ${y0} C150 ${y0} 150 ${y2} 214 ${y2} L214 ${y3} C150 ${y3} 150 ${y1} 84 ${y1} Z" ${extra}/>`;
    const vol = nog()
      ? `${lint(T, splits, T, splits, 'fill="#9AAABB" opacity="0.34"')}<rect x="76" y="${T}" width="8" height="${splits - T}" rx="3" fill="#B8C4CF"/><rect x="214" y="${T}" width="8" height="${splits - T}" rx="3" fill="#B8C4CF"/>
         ${lint(splits + 22, splits + 74, splits + 34, splits + 86, 'fill="none" stroke="var(--violet)" stroke-opacity="0.55" stroke-width="1.3" stroke-dasharray="4 5"')}`
      : `${lint(T, splits, T, splits - 6, 'fill="#9AAABB" opacity="0.34"')}${lint(splits, B, splits + 12, B + 12, 'fill="#ff9f86" opacity="0.34"')}<rect x="76" y="${T}" width="8" height="${B - T}" rx="3" fill="#B8C4CF"/><rect x="214" y="${T}" width="8" height="${splits - 6 - T}" rx="3" fill="#B8C4CF"/><rect x="214" y="${splits + 12}" width="8" height="${B - splits}" rx="3" fill="#ff9f86"/>`;
    const my = (T + splits) / 2;
    const ay = nog() ? splits + 58 : (splits + B) / 2 + 12;
    return `<svg class="en-stroom" viewBox="0 0 340 380" role="img" aria-label="Waar je stroom heen ging">${vol}
      <text x="66" y="${my - 3}" text-anchor="end">Net</text><text class="z" x="66" y="${my + 14}" text-anchor="end">${nl(tot)}</text>
      <text x="230" y="${my - 3}">Rest van het huis</text><text class="z" x="230" y="${my + 14}">${nl(tot - a)} kWh</text>
      <text x="230" y="${ay - 3}">Altijd aan</text><text class="${nog() ? 'v' : 'z'}" x="230" y="${ay + 14}">${nog() ? `nog ${nachten(nog())}` : `${nl(a)} kWh`}</text></svg>`;
  }
  const gas = () => `<div class="en-gas"><svg viewBox="0 0 24 24" fill="none" stroke="#ff8a6b" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9z"/></svg><span>Gas naar de verwarming</span><b>${nl(nu().gas)} m³</b></div>`;

  const rij = (naam, kwh) => `<div class="en-rij"><div class="b"><b>${naam}</b><span>${nl(kwh)} kWh</span></div><div class="s"><i style="width: ${((kwh / som(nu().dagen)) * 100).toFixed(0)}%"></i></div></div>`;
  const apparaten = () => `<section class="glas en-kaart"><h2 class="kop-3">Per apparaat</h2>
      ${rij('Rest van het huis', som(nu().dagen) - altijd())}
      ${nog() ? `<div class="en-rij"><div class="b"><b>Altijd aan</b><span class="en-nog">nog ${nachten(nog())}</span></div><div class="s leeg"></div></div>` : rij('Altijd aan', altijd())}
      <div class="en-vraag"><span>Wat gebruikt je droger? Met een slimme stekker zie je het hier.</span><button type="button">Meter kiezen</button></div></section>`;

  function grafiek() {
    const knop = (id, tekst) => `<button type="button" data-blik="${id}" aria-pressed="${s.blik === id}">${tekst}</button>`;
    const max = Math.max(...nu().dagen);
    const staven = Array.from({ length: 31 }, (_, i) => {
      const w = nu().dagen[i + 1 - START];
      return w == null ? `<i class="${i + 1 < START ? 'voor' : 'komt'}"></i>` : `<i style="height: ${((w / max) * 100).toFixed(0)}%"></i>`;
    }).join('');
    const dagen = 14 - nu().dagen.length;
    const lijf = s.blik === 'periode'
      ? `<div class="en-staven">${staven}</div><div class="en-as"><span>1</span><span>16</span><span>31</span></div>`
      : `<div class="en-paren">${[52, 74, 61, 80].map((h, i) => `<span><i style="height: ${h}%"></i><i class="${i === 0 && !nog() ? 'er' : ''}" style="height: ${h * 0.86}%"></i></span>`).join('')}</div>
         <p class="en-zin"><span class="en-nog">nog ${dagen} dagen</span>, dan staat deze week hier naast de vorige.</p>`;
    return `<section class="glas en-kaart"><div class="en-kop" style="align-items: center"><h2 class="kop-3">Per dag</h2><div class="en-wissel">${knop('periode', 'Deze maand')}${knop('vergelijk', 'Vergelijken')}</div></div>${lijf}</section>`;
  }
  const schets = () => `<span class="en-schets">Schets: <span class="en-wissel">${Object.entries(STAND).map(([id, x]) => `<button type="button" data-stand="${id}" aria-pressed="${s.stand === id}">${x.knop}</button>`).join('')}</span></span>`;

  /** Vult elk vak met data-en="..." en luistert naar de knoppen. Standen: #dag1 #dag4 #week, met -prijzen of -vergelijk erachter. */
  function start() {
    const [stand, extra] = location.hash.slice(1).split('-');
    if (STAND[stand]) s.stand = stand;
    if (extra === 'prijzen') s.prijzen = true;
    if (extra === 'vergelijk') s.blik = 'vergelijk';
    const delen = { titel, zin: () => nu().zin, cijfers, sluip, aansluiting, stroom, gas, apparaten, grafiek, schets };
    const teken = () => document.querySelectorAll('[data-en]').forEach((el) => (el.innerHTML = delen[el.dataset.en]()));
    document.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.stand) s.stand = b.dataset.stand;
      else if (b.dataset.blik) s.blik = b.dataset.blik;
      else if ('prijzen' in b.dataset) s.prijzen = true;
      else return;
      teken();
    });
    teken();
  }
  global.energieNieuw = { start };
})(window);
