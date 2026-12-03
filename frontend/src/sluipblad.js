/*
 * Het blad Sluipverbruik op Thuis (ronde Energie, schets Wand-Energie-Ronde
 * #kaarten-sluip). Een tik op de kaart Sluipverbruik opent het, van dezelfde
 * bouw als het blad Aansluiting: vannacht tegen je gewone nacht, de laatste
 * nachten, vannacht als lijn van 22:00 tot 07:00 en hoe de app meet. Rechtsboven
 * gaat Hele pagina naar Sluipverbruik onder Energie.
 *
 * Zonder slimme meter gaat de kaart naar Energie › Meters, zoals eerst.
 */
(function (global) {
  'use strict';

  const { esc } = global.app;
  const t = (k, v) => global.t(k, v);
  const { getal } = global.taal;

  let r = null;
  let nacht = null;
  let open = false;
  let opMs = 0;

  async function laad() {
    if (Date.now() - opMs < 60_000) return;
    opMs = Date.now();
    const [a, b] = await Promise.all([
      fetch('api/sluipverbruik', { cache: 'no-store' }).then((x) => (x.ok ? x.json() : null)).catch(() => null),
      fetch('api/sluipverbruik/nacht', { cache: 'no-store' }).then((x) => (x.ok ? x.json() : null)).catch(() => null),
    ]);
    r = a;
    nacht = b;
    teken();
  }

  const W = (w) => getal(Math.round(w), 0);
  const ORANJE = '#ff7a4d';
  const BLAUW = 'rgba(111,211,255,0.55)';

  /** De laatste veertien nachten als staafjes; een opvallende nacht oranje. */
  function staafjes() {
    const laatste = r.nachten.slice(-14);
    const max = Math.max(100, ...laatste.map((n) => n.w)) * 1.1;
    return laatste.map((n) => `<i style="height: ${Math.max(4, (n.w / max) * 100).toFixed(0)}%; background: ${n.hoog ? ORANJE : BLAUW}"></i>`).join('');
  }

  /** Vannacht als lijn: het venster waarin de app meet, en je gewone nacht als stippellijn. */
  function lijn() {
    const w = nacht?.w ?? [];
    if (!w.some((x) => x != null)) return `<p class="fs-zin">${esc(t('sluip.blad.geenLijn'))}</p>`;
    const breed = 400;
    const hoog = 120;
    const stappen = w.length - 1;
    const max = Math.max(200, Math.ceil((Math.max(r.gewoonW, ...w.filter((x) => x != null)) + 60) / 100) * 100);
    const x = (i) => (i / stappen) * breed;
    const y = (v) => hoog - (v / max) * hoog;
    const stukken = [];
    let stuk = [];
    w.forEach((v, i) => {
      if (v == null) {
        if (stuk.length) stukken.push(stuk);
        stuk = [];
      } else stuk.push(`${x(i).toFixed(1)},${y(v).toFixed(1)}`);
    });
    if (stuk.length) stukken.push(stuk);
    const lijnen = stukken.map((s) => `<polyline points="${s.join(' ')}" fill="none" stroke="#ff9a6b" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`).join('');
    // 01:00 tot 05:00 is drie tot zeven uur na 22:00.
    const van = x(3 * 12);
    const tot = x(7 * 12);
    const uren = [22, 0, 2, 4, 6].map((u) => `<text x="${x(((u + 2) % 24) * 12).toFixed(1)}" y="${hoog + 16}" text-anchor="${u === 22 ? 'start' : 'middle'}" class="fs-as">${String(u).padStart(2, '0')}:00</text>`).join('');
    return `<svg class="fs-dag" viewBox="0 -18 ${breed} ${hoog + 38}" role="img" aria-label="${esc(t('sluip.blad.lijnLabel'))}">
      <rect x="${van.toFixed(1)}" y="0" width="${(tot - van).toFixed(1)}" height="${hoog}" fill="rgba(143,134,255,0.10)" rx="6"/>
      <text x="${((van + tot) / 2).toFixed(1)}" y="-5" text-anchor="middle" class="sb-hier">${esc(t('sluip.blad.hier'))}</text>
      <line x1="0" x2="${breed}" y1="${y(r.gewoonW).toFixed(1)}" y2="${y(r.gewoonW).toFixed(1)}" stroke="#6ee7b7" stroke-width="1.5" stroke-dasharray="4 5"/>
      <text x="${breed}" y="${(y(r.gewoonW) + 14).toFixed(1)}" text-anchor="end" class="sb-gewoon">${esc(t('sluip.blad.lijn', { w: W(r.gewoonW) }))}</text>
      ${lijnen}
      ${uren}
    </svg>`;
  }

  /** Alleen bij een opvallende nacht: anders zegt de regel erboven het al. */
  function zin() {
    if (!r.hoog) return '';
    return r.reeks?.nachten > 1 ? t('sluip.opRij', { n: r.reeks.nachten }) : t('sluip.staatIetsAan');
  }

  function bladHtml() {
    const sluit = `<button type="button" class="sluit" data-sluipblad-sluit aria-label="${esc(t('kz.sluit'))}">×</button>`;
    const knoppen = `<span class="bknoppen"><a class="naarpag" href="sluipverbruik.html">${esc(t('blad.helePagina'))} ›</a>${sluit}</span>`;
    const boven = r.hoog ? `<span style="color: #ff9a6b">${esc(t('thuis.sluip.boven', { boven: W(r.bovenW) }))}</span>` : `<span>${esc(t('thuis.sluip.gewoon', { gewoon: W(r.gewoonW) }))}</span>`;
    const jaar = r.perJaarEuro != null ? `± ${global.taal.valuta()} ${getal(r.perJaarEuro, 0)}` : '';
    return `<div class="hand-boven"><div><h2>${esc(t('w.sluipverbruik'))}</h2><p class="nu">${esc(t('sluip.blad.kop', { w: W(r.gewoonW) }))}</p></div>${knoppen}</div>
      <div class="sb-rij"><div class="sb-totaal"><b>${W(r.vannacht.w)} W</b>${boven}</div><div class="sb-staafjes" aria-hidden="true">${staafjes()}</div></div>
      ${r.hoog ? `<p class="fs-zin">${esc(zin())}</p>` : ''}
      <div class="fs-dagblok"><div class="fs-dagkop"><h3>${esc(t('sluip.vannacht'))}</h3><div class="fs-legenda"><span><i style="background: #ff9a6b"></i>${esc(t('sluip.blad.verbruik'))}</span><span><i style="background: #6ee7b7"></i>${esc(t('sluip.blad.gewoon'))}</span></div></div>${lijn()}</div>
      <div><h3 class="fs-h3">${esc(t('sluip.blad.laatste'))}</h3><div class="fs-pieken" style="grid-template-columns: repeat(3, minmax(0, 1fr))">
        <div class="fs-piek"><span>${esc(t('sluip.vannacht'))}</span><b>${W(r.vannacht.w)} W</b><small>${r.hoog ? `+${W(r.bovenW)} W` : ''}</small></div>
        <div class="fs-piek"><span>${esc(t('sluip.blad.gemiddeld'))}</span><b>${W(r.gemiddeldW)} W</b><small>${esc(t('sluip.blad.nachten30'))}</small></div>
        <div class="fs-piek"><span>${esc(t('sluip.blad.perJaar'))}</span><b>${getal(r.perJaarKwh, 0)} kWh</b><small>${esc(jaar)}</small></div>
      </div></div>
      <div class="fs-uitleg"><h3>${esc(t('sluip.zoMeet'))}</h3><p>${esc(t('sluip.blad.zoMeet'))}</p></div>`;
  }

  function teken() {
    let laag = document.querySelector('[data-sluipblad]');
    if (!open || !r) {
      laag?.remove();
      return;
    }
    const tel = global.app.telStand();
    if (!laag) {
      laag = document.createElement('div');
      laag.className = 'hand-laag kolom-blad';
      laag.setAttribute('data-sluipblad', '');
      laag.setAttribute('role', 'dialog');
      laag.setAttribute('aria-modal', 'true');
      laag.setAttribute('aria-label', t('w.sluipverbruik'));
      (tel ? document.body : (document.getElementById('wand') ?? document.body)).append(laag);
      laag.innerHTML = `<div class="hand-achter" data-sluipblad-sluit></div><div class="hand-vel"><section class="glas hand-blad fs-blad sb-blad"></section></div>`;
    }
    laag.classList.toggle('op-tel', tel);
    const html = bladHtml();
    const blad = laag.querySelector('.sb-blad');
    if (blad.dataset.html !== html) {
      blad.innerHTML = html;
      blad.dataset.html = html;
    }
  }

  async function openBlad() {
    open = true;
    await laad();
    teken();
    if (!r) {
      // Zonder verslag: dan maar de hele pagina.
      open = false;
      location.href = 'sluipverbruik.html';
      return;
    }
    document.querySelector('[data-sluipblad] .sluit')?.focus();
  }
  function sluitBlad() {
    open = false;
    teken();
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-sluipblad-sluit]')) {
      sluitBlad();
      return;
    }
    // Alleen de kaart met een slimme meter; zonder gaat hij naar Energie › Meters.
    const kaart = e.target.closest('a[data-sluip]');
    if (kaart && kaart.getAttribute('href') === 'sluipverbruik.html' && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      void openBlad();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && open) sluitBlad();
  });
  addEventListener('standwissel', () => open && teken());
})(window);
