/*
 * Wat SunArc op je telefoon (losseapp.js) en Iemand toevoegen (erbij.js) delen
 * (besluit 441): de weg in stappen, de code met het adres, en het raamwerk van
 * de pagina. Op de wand staan de stappen links, zoals de delen van een groep;
 * op de telefoon in een rij boven het blad.
 */
'use strict';
/* exported losseDelen */

const losseDelen = (() => {
  const esc = (s) => window.app.esc(s);
  const t = (k, p) => window.taal.t(k, p);
  /** Een zin met eigen HTML uit de teksten (<b>): wat erin komt, wordt ontsnapt. */
  const metHtml = (k, p = {}) => t(k, Object.fromEntries(Object.entries(p).map(([n, v]) => [n, esc(v)])));
  const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const vink = I('<path d="m5 12.5 4.5 4.5L19 7.5"/>');
  const min = I('<path d="M6 12h12"/>');

  const nummer = (n, af) => `<span class="la-nr">${af ? vink : n}</span>`;
  /** "Instellingen › Systeem" als losse vakjes; de namen zoals Home Assistant ze zelf toont. */
  const pad = (k) => `<div class="la-pad">${t(k).split(' › ').map((d) => `<span>${esc(d)}</span>`).join('›')}</div>`;
  const vul = (paren) => `<dl class="la-vul">${paren.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>`;
  const letOp = (html) => `<p class="la-let"><span class="stip"></span><span>${html}</span></p>`;
  const punten = (rij) => `<ul>${rij.map(([goed, k]) => `<li class="${goed ? '' : 'min'}">${goed ? vink : min}<span>${esc(t(k))}</span></li>`).join('')}</ul>`;

  function qr(adres) {
    let svg = '';
    try {
      const q = window.qrcode(0, 'M');
      q.addData(adres);
      q.make();
      svg = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    } catch {
      // Een te lang adres past niet in de code; de link staat eronder.
    }
    return `<div class="la-qr" role="img" aria-label="${esc(t('la.code'))}">${svg}</div>`;
  }
  /** Wat je doet, onder elkaar: [kop, zin]. Beide zijn al veilig. */
  const doe = (rij) => `<ol class="la-doe">${rij.map(([a, b], i) => `<li>${nummer(i + 1)}<b>${a}</b><span>${b}</span></li>`).join('')}</ol>`;
  /** Een telefoon met SunArc tussen de andere apps. */
  const foon = () => `<div class="la-foon" aria-hidden="true"><div class="la-scherm"><div class="uur">${esc(window.taal.klok(Date.now()))}</div><div class="la-apps"><i></i><i></i><span class="wij"><img src="icoon-192.png?v=sunarc" alt="">SunArc</span>${'<i></i>'.repeat(6)}</div></div></div>`;
  const kaal = (adres) => esc(adres.replace(/^https?:\/\//, '')).replace(/\//g, '<wbr>/');
  const adresRij = (adres, onder) => `<div class="la-adres"><span class="stip"></span><div><b>${kaal(adres)}</b><span>${esc(onder)}</span></div><button type="button" class="knop" data-la-kopieer="${esc(adres)}">${esc(t('la.kopieer'))}</button></div>`;

  /**
   * Het raamwerk: `stappen` is [{naam, zin}], `nu` het nummer waar je bent,
   * `kop` de kop van het blad en `inhoud` de rest. Een stap met `naar` is een
   * link terug.
   */
  function pagina({ titel, terug, stappen, nu, kop, inhoud }) {
    const tel = window.app.telStand();
    const el = document.querySelector(tel ? '#tel [data-la]' : '#wand [data-la]');
    if (!el) return null;
    const stand = (i) => (i === nu ? 'nu' : i < nu ? 'af' : '');
    const huidig = (i) => (i === nu ? ' aria-current="step"' : '');
    const nr = (i) => nummer(i + 1, i < nu);
    if (tel) {
      const weg = stappen.length > 1 ? `<ol class="la-weg n${stappen.length}">${stappen.map((s, i) => `<li class="${stand(i)}"${huidig(i)}>${nr(i)}${esc(s.naam)}</li>`).join('')}</ol>` : '';
      el.innerHTML = `<a class="terugje" href="${esc(terug.href)}">${esc(terug.naam)}</a><h1 class="kop-1 la-kop">${esc(titel)}</h1>${weg}<section class="glas vorm" aria-live="polite">${kop ? `<h2 class="kop-2">${esc(kop)}</h2>` : ''}${inhoud}</section>`;
    } else {
      const deel = (s, i) => {
        const binnen = `${nr(i)}<b>${esc(s.naam)}</b><span class="zin">${esc(s.zin ?? '')}</span>`;
        return s.naar && i < nu ? `<a class="deel ${stand(i)}" href="${esc(s.naar)}">${binnen}</a>` : `<span class="deel ${stand(i)}"${huidig(i)}>${binnen}</span>`;
      };
      el.innerHTML = `<div class="groepkop"><a class="terugje" href="${esc(terug.href)}">${esc(terug.naam)}</a><h1 class="kop-1">${esc(titel)}</h1></div>
        <div class="groepveld"><nav class="glas delen" aria-label="${esc(titel)}">${stappen.map(deel).join('')}</nav><div class="glas vormvak"><section class="vorm schuift" aria-live="polite">${kop ? `<h2 class="kop-2">${esc(kop)}</h2>` : ''}${inhoud}</section></div></div>`;
    }
    return el;
  }

  /** De knop Kopieer, op beide pagina's. */
  document.addEventListener('click', (e) => {
    const k = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-la-kopieer]'));
    if (!k) return;
    const was = k.textContent;
    const zeg = (sleutel) => {
      k.textContent = t(sleutel);
      setTimeout(() => (k.textContent = was), 2500);
    };
    const adres = k.dataset.laKopieer ?? '';
    // Zonder https kent de browser het klembord niet.
    if (!navigator.clipboard) return zeg('la.kopieerMis');
    navigator.clipboard.writeText(adres).then(() => zeg('la.gekopieerd'), () => zeg('la.kopieerMis'));
  });

  /*
   * Waar iemand die erbij komt SunArc opent zolang er geen veilig adres is. In
   * Home Assistant is dat het paneel in Home Assistant zelf, met de inlog van
   * Home Assistant: het adres van de app daarbinnen werkt alleen voor wie er al
   * is. Anders de inlogpagina van de app.
   */
  function adresHier() {
    if (window.app.inHA()) {
      try {
        const top = /** @type {Window} */ (window.top);
        return `${top.location.origin}${top.location.pathname}`;
      } catch {
        // Een andere herkomst: dan de pagina zelf.
      }
    }
    return `${location.origin}${location.pathname.replace(/[^/]*$/, '')}inloggen.html`;
  }

  /** Mag deze bezoeker de losse app klaarzetten? `b` is api/bewoners, `s` api/sessie. */
  const magKlaarzetten = (b, s) => b?.ik?.magBeheren === true || s?.rol === 'beheerder' || s?.toegang === 'open';

  return { esc, t, metHtml, vink, min, nummer, pad, vul, letOp, punten, qr, doe, foon, adresRij, pagina, adresHier, magKlaarzetten };
})();
