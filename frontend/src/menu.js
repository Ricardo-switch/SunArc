/*
 * SunArc: het menu op de telefoon (besluit 431).
 *
 * Links in de bovenbalk van elke hoofdpagina staat een menuknop. Die schuift een
 * zijbalk vanaf links in beeld, met wat eerst als losse knoppen in de balk stond:
 * de instellingen, de hulp, Meld een probleem en Naar Home Assistant. Naar rechts
 * vegen doet hetzelfde, naar links vegen sluit hem weer.
 *
 * De veeg werkt overal op de pagina, behalve op wat zelf opzij gaat: een schuif,
 * een rij die opzij schuift, een grafiek en het huis dat je draait. Dat ziet hij
 * aan `touch-action` en aan een vak dat breder is dan het scherm, dus een nieuw
 * onderdeel hoeft hier niet bij.
 */
(function (global) {
  'use strict';

  const { $$, esc, haal, telStand } = global.app;
  const t = global.t;
  const IK = 'sc-menu-ik';
  /** Zoveel punten moet een vinger opzij voor het een veeg is. */
  const BEGIN = 10;
  /** Zo snel (punten per milliseconde) telt een korte veeg ook. */
  const SNEL = 0.35;
  const KRUIS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  let laag = null;
  let vel = null;
  let open = false;
  let gelezen = false;
  let wachter = null;
  let weg = null;
  let ik = null;
  let versie = null;

  try {
    ik = JSON.parse(localStorage.getItem(IK));
  } catch {
    // Zonder opslag komt het profiel bij het openen.
  }

  const rij = (icoon, tekst, wat) => {
    const binnen = `<i>${iconen.svg(icoon)}</i><b>${esc(tekst)}</b>`;
    return wat.startsWith('data-') ? `<button type="button" ${wat}>${binnen}${wat === 'data-meld-probleem' ? '<b class="telmenu-tel" data-meldtel hidden></b>' : ''}</button>` : `<a href="${wat}">${binnen}</a>`;
  };

  /** Een gast heeft geen profiel en ziet van de instellingen alleen App en bewoners, zoals op Instellingen (besluit 151). */
  function midden() {
    const gast = ik?.soort === 'gast';
    const bewoner = ik?.soort === 'bewoner' && ik.naam;
    const naam = bewoner ? ik.naam : t(ik?.soort === 'scherm' ? 'w.ditScherm' : 'jij.kop');
    const profiel = `<a class="telmenu-ik" href="jij.html"><span class="telmenu-gezicht" aria-hidden="true">${bewoner ? esc(naam.charAt(0).toUpperCase()) : iconen.svg('persoon')}</span><span><b>${esc(naam)}</b><small>${esc(t(ik?.soort === 'scherm' ? 'instellingen.jijScherm' : 'menu.jij'))}</small></span></a>`;
    const instellingen = gast
      ? rij('inloggen', t('inst4.app'), 'toegang.html')
      : `${rij('thuis', t('inst4.jehuis'), 'jehuis.html')}${rij('comfort', t('inst4.klimaat'), 'comfort.html')}${rij('prijzen', t('menu.panelen'), 'energie.html')}${rij('inloggen', t('inst4.app'), 'toegang.html')}${rij('nieuw', t('w.apparaatToevoegen'), 'toevoegen.html')}`;
    // Een pagina met eigen hulp op de plek (Apparaten) heeft die hier, boven de rondleiding.
    const hulp = document.querySelector('#tel [data-paginahulp]')?.getAttribute('data-paginahulp');
    return `${gast ? '' : profiel}
      <h2 class="telmenu-inst"><a href="instellingen.html" aria-label="${esc(t('menu.allesLabel'))}"><i>${iconen.svg('instellingen')}</i><b>${esc(t('nav.instellingen'))}</b><span>${esc(t('menu.alles'))} ›</span></a></h2>
      ${instellingen}
      <div class="telmenu-kop"><h2>${esc(t('menu.hulp'))}</h2></div>
      ${rij('boek', t('hulp.handleiding'), 'handleiding.html')}${hulp ? rij('lijst', t('menu.pagina'), `data-hulp="${esc(hulp)}"`) : ''}${rij('kaarten', t('thuis.uitleg'), 'data-tel-hulp')}${rij('melden', t('melden.kop'), 'data-meld-probleem')}`;
  }

  function teken() {
    if (!laag) return;
    laag.querySelector('[data-telmenu-midden]').innerHTML = midden();
    laag.querySelector('[data-telmenu-versie]').textContent = versie ?? '';
    global.app.meldjes.teller();
  }

  function maak() {
    laag = document.createElement('div');
    laag.className = 'telmenu';
    laag.dataset.telmenu = '';
    laag.hidden = true;
    laag.innerHTML = `<div class="telmenu-achter" data-menu-dicht></div>
      <aside class="telmenu-vel" role="dialog" aria-modal="true" aria-label="${esc(t('nav.menu'))}" tabindex="-1">
        <header><a href="over.html" aria-label="${esc(t('over.kop'))}"><img src="kit/merk.svg" alt=""><span><b>SunArc</b><small data-telmenu-versie></small></span></a><button type="button" class="telmenu-dicht" data-menu-dicht aria-label="${esc(t('kz.sluit'))}">${KRUIS}</button></header>
        <div class="telmenu-midden" data-telmenu-midden></div>
        <footer data-telmenu-voet></footer>
      </aside>`;
    document.body.append(laag);
    vel = laag.querySelector('.telmenu-vel');
    teken();
  }

  /** Wie er kijkt en welke versie dit is: bij de eerste keer openen op deze pagina. */
  async function lees() {
    if (gelezen) return;
    gelezen = true;
    const [b, v] = await Promise.all([haal('api/bewoners').catch(() => null), haal('api/versie').catch(() => null)]);
    if (!b || !v) gelezen = false;
    if (b?.ik) {
      ik = { soort: b.ik.soort, naam: b.ik.naam ?? null };
      try {
        localStorage.setItem(IK, JSON.stringify(ik));
      } catch {
        // Dan de volgende keer opnieuw.
      }
    }
    versie = global.app.versieNummer(v) ?? versie;
    teken();
  }

  /** Hoe ver de zijbalk in beeld is, van 0 tot 1. */
  const zet = (deel) => laag.style.setProperty('--open', String(deel));

  function toon() {
    clearTimeout(weg);
    if (laag.hidden) {
      laag.hidden = false;
      zet(0);
      // De browser eerst de beginstand laten zien, anders schuift hij niet.
      void laag.offsetWidth;
    }
    void lees();
  }

  /** De pagina eronder doet niet mee zolang het menu open is; een deurbel of rookmelding ligt erbuiten en blijft werken. */
  function stil(aan) {
    for (const el of $$('#tel, .naarinhoud')) el.inert = aan;
    $$('[data-menuknop]').forEach((k) => k.setAttribute('aria-expanded', String(aan)));
  }

  function openen() {
    toon();
    laag.classList.remove('sleept');
    laag.classList.add('open');
    zet(1);
    if (open) return;
    open = true;
    stil(true);
    vel.focus({ preventScroll: true });
    // De terugknop van Android sluit het menu, waar de browser dat kan.
    if (global.CloseWatcher) {
      wachter = new global.CloseWatcher();
      wachter.onclose = () => sluiten();
    }
  }

  function sluiten(meteen = false) {
    if (!laag || laag.hidden) return;
    const was = open;
    open = false;
    wachter?.destroy();
    wachter = null;
    laag.classList.remove('sleept', 'open');
    zet(0);
    if (was) {
      stil(false);
      if (!meteen) document.querySelector('#tel [data-menuknop]')?.focus({ preventScroll: true });
    }
    clearTimeout(weg);
    if (meteen) laag.hidden = true;
    else weg = setTimeout(() => (laag.hidden = true), 260);
  }

  /* ------------------------------------------------------------ de veeg */

  let veeg = null;

  /*
   * Zonder dit ziet de browser de veeg als schuiven dat nog uitloopt, en slikt hij de eerstvolgende tik in: je veegt het
   * menu open en je tik op een regel doet niets. Alleen tijdens een veeg, want anders wacht het schuiven door de pagina hierop.
   */
  const houVast = (e) => e.cancelable && e.preventDefault();
  function vast(aan) {
    if (aan) document.addEventListener('touchmove', houVast, { passive: false });
    else document.removeEventListener('touchmove', houVast);
  }

  /** Of de veeg hier van het menu is: niet op wat zelf opzij gaat, en niet met een ander blad open. */
  function vrij(el) {
    const tel = document.getElementById('tel');
    if (!tel?.contains(el) || document.body.classList.contains('aanpassen')) return false;
    if ([...document.querySelectorAll('[role="dialog"], .rl-kaart')].some((d) => d !== vel && d.getClientRects().length)) return false;
    if (el.closest('input, textarea, select, [contenteditable="true"]')) return false;
    const gewoon = getComputedStyle(tel).touchAction;
    for (let e = el; e && e !== tel; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (!['auto', 'manipulation', gewoon].includes(s.touchAction)) return false;
      if (/auto|scroll/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 1) return false;
    }
    return true;
  }

  function begin(e) {
    // Een tweede vinger: knijpen, geen veeg.
    if (!e.isPrimary) return afbreken();
    veeg = null;
    if (e.pointerType === 'mouse' || !telStand()) return;
    if (open ? !laag.contains(e.target) : !vrij(e.target)) return;
    veeg = { id: e.pointerId, x: e.clientX, y: e.clientY, bezig: false, deel: open ? 1 : 0, punten: [] };
  }

  function beweeg(e) {
    if (!veeg || e.pointerId !== veeg.id) return;
    const dx = e.clientX - veeg.x;
    const dy = e.clientY - veeg.y;
    if (!veeg.bezig) {
      if (Math.hypot(dx, dy) < BEGIN) return;
      // Alleen een duidelijke veeg de goede kant op; anders is het schuiven door de pagina.
      if ((open ? -dx : dx) < Math.abs(dy) * 1.4) {
        veeg = null;
        return;
      }
      veeg.bezig = true;
      vast(true);
      veeg.x = e.clientX;
      toon();
      laag.classList.add('sleept');
    }
    veeg.deel = Math.min(1, Math.max(0, (open ? 1 : 0) + (e.clientX - veeg.x) / vel.offsetWidth));
    zet(veeg.deel);
    veeg.punten = [...veeg.punten.filter((p) => e.timeStamp - p.t < 90), { x: e.clientX, t: e.timeStamp }];
  }

  function klaar(e) {
    if (!veeg || e.pointerId !== veeg.id) return;
    const v = veeg;
    veeg = null;
    vast(false);
    if (!v.bezig) return;
    const eerste = v.punten[0];
    const tijd = eerste ? e.timeStamp - eerste.t : 0;
    const snelheid = tijd > 0 ? (e.clientX - eerste.x) / tijd : 0;
    if (Math.abs(snelheid) > SNEL ? snelheid > 0 : v.deel > (open ? 0.6 : 0.4)) openen();
    else sluiten();
  }

  function afbreken() {
    const v = veeg;
    veeg = null;
    vast(false);
    if (!v?.bezig) return;
    if (open) openen();
    else sluiten();
  }

  /** Bij het begin van een pagina: alleen waar een menuknop staat. */
  function start() {
    if (laag || !document.querySelector('#tel [data-menuknop]')) return;
    maak();
    document.documentElement.classList.add('met-menu');
    document.addEventListener('pointerdown', begin);
    document.addEventListener('pointermove', beweeg);
    document.addEventListener('pointerup', klaar);
    document.addEventListener('pointercancel', afbreken);
    addEventListener('keydown', (e) => e.key === 'Escape' && open && sluiten());
    // Draait de telefoon, of ga je weg: dan dicht, ook als de browser de pagina bewaart voor de terugknop.
    addEventListener('standwissel', () => sluiten(true));
    addEventListener('pagehide', () => sluiten(true));
    // Vooraan: de hulp en het melden houden hun tik zelf vast.
    addEventListener('click', (e) => {
      const el = /** @type {HTMLElement} */ (e.target);
      if (el.closest?.('[data-menuknop]')) openen();
      else if (laag.contains(el) && el.closest('button, .telmenu-achter')) sluiten(!el.closest('[data-menu-dicht]'));
    }, true);
  }

  global.telMenu = { start, open: openen, sluit: sluiten };
})(window);
