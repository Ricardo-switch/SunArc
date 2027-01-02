/*
 * Schets Klimaat op volgorde (2 januari 2027). De klacht: voorverwarmen staat bij Dagdelen en de rest bij de kamer,
 * de dagdelen staan onder de kamers, er kunnen alleen hele uren, en op de balk zitten 06:00 en 07:00 tegen elkaar.
 * Nu: Dagdelen zegt alleen wanneer. Hoe warm staat per kamer, in de volgorde van de dag. #dagdelen of #kamer.
 */
window.klimaatVolgorde = (() => {
  const KLEUR = { voor: 'rgb(255 122 77 / 0.9)', dag: 'rgb(247 181 72 / 0.8)', nacht: 'rgb(143 134 255 / 0.75)' };
  // De ochtend krijgt de helft van de balk: daar zit voorverwarmen en overdag dicht op elkaar.
  const SCHAAL = [[0, 0], [300, 13], [570, 63], [1200, 79], [1440, 100]];
  const klok = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const gr = (c) => `${String(c).replace('.', ',')}°`;
  const d = { voor: 390, dag: 450, nacht: 1350 };
  const k = { voor: { w: 19.5 }, dag: { w: 20, k: 24 }, nacht: { w: 16, k: null }, wie: 'cv' };
  const KAMERS = [['Woonkamer', () => [k.voor.w, k.dag.w, k.nacht.w]], ['Slaapkamer', () => [null, 18, 16]]];
  let soort; let plek;
  const pct = (v) => { for (let i = 1; i < SCHAAL.length; i++) { const [a, pa] = SCHAAL[i - 1], [b, pb] = SCHAAL[i]; if (v <= b) return pa + ((v - a) / (b - a)) * (pb - pa); } return 100; };

  function dagdelen() {
    const schuif = tijdschuif.html('dagdelen', {
      schaal: SCHAAL, stap: () => 30, afstand: 30, hoogst: 1410,
      merken: [0, 360, 480, 720, 1440].map((v) => ({ v, onder: klok(v === 1440 ? 0 : v) })),
      vlakken: ([a, b, c]) => [{ van: 0, tot: a, kleur: KLEUR.nacht }, { van: a, tot: b, kleur: KLEUR.voor }, { van: b, tot: c, kleur: KLEUR.dag }, { van: c, tot: 1440, kleur: KLEUR.nacht }],
      zegt: (_, v) => klok(v), g: [d.voor, d.dag, d.nacht], vraag: 'Wanneer begint',
      tijden: ['voorverwarmen', 'overdag', 'nacht'],
      op: ([a, b, c]) => Object.assign(d, { voor: a, dag: b, nacht: c }),
    });
    return `<h2 class="kop-2">Dagdelen</h2><p class="uit">Voor het hele huis: wanneer elk dagdeel begint.</p>${schuif}
      <h3 style="font-size:16px;margin-top:6px">Hoe warm per kamer</h3>
      <div class="kv-tabel"><div class="kv-tr kopje"><em></em><span>${soort === 'tel' ? 'voor' : 'voorverw.'}</span><span>overdag</span><span>nacht</span><i></i></div>
      ${KAMERS.map(([n, w]) => `<div class="kv-tr" data-kamer role="button" tabindex="0"><b>${n}</b>${w().map((c) => (c == null ? '<span class="niets">niet</span>' : `<span>${gr(c)}</span>`)).join('')}<i>›</i></div>`).join('')}</div>`;
  }

  /** De dag als trap: hoe warm het wordt, met dezelfde ruime ochtend als de balk. */
  function trap() {
    const B = soort === 'tel' ? 308 : 390, H = 118, y = (c) => 92 - ((c - 14) / 12) * 74, x = (v) => 4 + (pct(v) / 100) * (B - 8);
    const vak = [[0, d.voor, k.nacht.w, KLEUR.nacht], [d.voor, d.dag, k.voor.w, KLEUR.voor], [d.dag, d.nacht, k.dag.w, KLEUR.dag], [d.nacht, 1440, k.nacht.w, KLEUR.nacht]];
    const vlak = vak.filter((v) => v[2] != null).map(([a, b, c, kl]) => `<rect x="${x(a)}" y="${y(c)}" width="${x(b) - x(a)}" height="${96 - y(c)}" fill="${kl}" opacity=".38"/><path d="M${x(a)} ${y(c)}H${x(b)}" stroke="${kl}" stroke-width="3" stroke-linecap="round"/>`).join('');
    const tekst = vak.slice(0, 3).filter((v) => v[2] != null).map(([a, b, c]) => `<text class="graad" x="${(x(a) + x(b)) / 2}" y="${y(c) - 7}" text-anchor="middle">${gr(c)}</text>`).join('');
    const koel = k.dag.k != null ? `<path d="M${x(d.dag)} ${y(k.dag.k)}H${x(d.nacht)}" stroke="#6ec6ff" stroke-width="2" stroke-dasharray="5 4"/><text x="${x(d.nacht) - 4}" y="${y(k.dag.k) - 6}" text-anchor="end">koelen boven ${gr(k.dag.k)}</text>` : '';
    const uur = [d.voor, d.dag, d.nacht].map((v) => `<text x="${x(v)}" y="112" text-anchor="middle">${klok(v)}</text>`).join('');
    return `<svg class="kv-dag" viewBox="0 0 ${B} ${H}" role="img" aria-label="Hoe warm door de dag heen">${vlak}${koel}${tekst}${uur}</svg>`;
  }

  const stel = (deel, s, c) => c == null
    ? `<span class="kv-een niets"><button type="button" data-aan="${deel}:${s}">${s === 'w' ? 'Verwarmen' : 'Koelen'} uit</button></span>`
    : `<span class="kv-een ${s}"><button type="button" data-stap="${deel}:${s}:-0.5" aria-label="lager">−</button><button type="button" data-uit="${deel}:${s}" aria-label="uitzetten"><b>${gr(c)}</b><small>${s === 'w' ? 'verwarmen' : 'koelen'}</small></button><button type="button" data-stap="${deel}:${s}:0.5" aria-label="hoger">+</button></span>`;
  function rij(deel, naam, tijd) {
    const x = k[deel];
    const koel = deel === 'voor' ? '' : stel(deel, 'k', x.k);
    const wie = deel === 'voor' ? `<div class="kv-wie"><span>Voorverwarmen met</span><span class="kv-seg" role="group">${[['cv', 'Alleen de cv'], ['samen', 'Cv en airco']].map(([w, n]) => `<button type="button" data-wie="${w}" aria-pressed="${k.wie === w}">${n}</button>`).join('')}</span></div>` : '';
    return `<div class="kv-rij"><i class="kl" style="background:${KLEUR[deel]}"></i><div class="kv-naam"><b>${naam}</b><small>${tijd}</small></div><div class="kv-stel">${stel(deel, 'w', x.w)}${koel}</div>${wie}</div>`;
  }
  function kamer() {
    return `<div class="kv-kop"><h2 class="kop-2">Woonkamer</h2><span class="nu">nu <b>20,7°</b></span></div>
      ${trap()}
      <div class="kv-tabel">${rij('voor', 'Voorverwarmen', `${klok(d.voor)} tot ${klok(d.dag)}`)}${rij('dag', 'Overdag', `${klok(d.dag)} tot ${klok(d.nacht)}`)}${rij('nacht', "'s Nachts", `${klok(d.nacht)} tot ${klok(d.voor)}`)}</div>
      <div class="kv-extra"><span><b>Extra warm</b><small>op vaste tijden, zoals rond het douchen</small></span><button type="button" class="knop knop-klein">Tijd erbij</button></div>`;
  }

  const opKamer = () => location.hash === '#kamer';
  function teken() { plek.className = `kv kv-${soort}`; plek.innerHTML = opKamer() ? kamer() : dagdelen(); window.opWissel?.(opKamer()); }
  document.addEventListener('click', (e) => {
    const s = e.target.closest('[data-stap]'), a = e.target.closest('[data-aan]'), w = e.target.closest('[data-wie]'), u = e.target.closest('[data-uit]');
    if (s) { const [deel, so, x] = s.dataset.stap.split(':'); k[deel][so] += Number(x); teken(); }
    else if (a) { const [deel, so] = a.dataset.aan.split(':'); k[deel][so] = so === 'w' ? 18 : 24; teken(); }
    else if (u) { const [deel, so] = u.dataset.uit.split(':'); k[deel][so] = null; teken(); }
    else if (w) { k.wie = w.dataset.wie; teken(); }
    else if (e.target.closest('[data-kamer]')) location.hash = 'kamer';
    else if (e.target.closest('[data-dagdelen]')) location.hash = 'dagdelen';
  });
  addEventListener('hashchange', teken);
  return { teken: (el, s) => { plek = el; soort = s; teken(); } };
})();
