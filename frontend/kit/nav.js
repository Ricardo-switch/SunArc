/*
 * De navigatie: zes plekken, op de wand links en op de telefoon onderin. Te
 * doen kwam erbij als eigen tab (besluit 217); op de telefoon staan daarom
 * alleen iconen, en de gekozen tab met zijn naam in een pil.
 *
 * Bedienen gebeurt in het huis zelf (etage, kamer, apparaat); er is geen
 * aparte tab Bediening. Waarom en Plan zijn samen Vandaag. Apparaten (op zon,
 * de auto, de batterij) heeft een eigen tab. Instellen is een tandwiel: op de
 * wand onderaan de balk, op de telefoon rechtsboven op Thuis.
 */
(function (global) {
  'use strict';
  const ICOON = {
    thuis: iconen.binnen('thuis'),
    vandaag: iconen.binnen('vandaag'),
    tedoen: iconen.binnen('tedoen'),
    apparaten: iconen.binnen('apparaten'),
    opbrengst: iconen.binnen('opbrengst'),
    assistent: iconen.binnen('assistent'),
    meldingen: iconen.binnen('meldingen'),
    melden: iconen.binnen('melden'),
    boek: iconen.binnen('boek'),
    instellingen: iconen.binnen('instellingen'),
  };
  /** De zes plekken; hun namen staan in teksten.*.js (besluit 185). */
  const NAMEN = ['thuis', 'vandaag', 'tedoen', 'apparaten', 'opbrengst', 'assistent'];
  const t = (k, p) => global.t(k, p);
  /** Opbrengst heet Energie (ronde Energie), ook zonder panelen: eerst heette hij dan Verbruik (besluit 196). */
  const naam = (id) => t(`nav.${id}`);
  const svg = (id) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICOON[id]}</svg>`;

  const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const lijn = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  /** Wat er in een regel van de balk staat: het icoon, en uitgeschoven de naam met een zin eronder. */
  const regel = (icoon, tekst, id = '') => `<i>${icoon}</i><span class="balk-t"><b>${esc(tekst)}</b>${id ? `<small data-balkzin="${id}" hidden></small>` : ''}</span>`;

  /**
   * De zijbalk op de wand (besluit 444): ingeklapt alleen iconen, uitgeschoven de namen, wat er nu speelt en Direct
   * naar. `links` geeft per plek het adres; zonder staat er "#".
   */
  function balk(el, actief, links = {}) {
    const href = (id) => links[id] ?? '#';
    const hier = (id) => (id === actief ? 'aria-current="page"' : '');
    // Een tik op het logo brengt je bij Over deze app; de knop ernaast schuift de balk uit en weer in.
    const kop = `<div class="balk-kop"><button type="button" class="balk-r balk-wissel" data-balkwissel aria-expanded="false" aria-label="${esc(t('nav.balkOpen'))}"><i>${lijn('<g class="als-dicht"><path d="M4 7h16M4 12h16M4 17h10"/></g><g class="als-open"><path d="M6 6l12 12M18 6L6 18"/></g>')}</i></button><a class="logo" href="over.html" aria-label="${esc(t('over.kop'))}"><img src="kit/merk.svg" alt=""><b>SunArc</b><small data-balkversie></small></a></div>`;
    const plekken = NAMEN.map((id) => `<a class="balk-r" href="${href(id)}" data-tab="${id}" ${hier(id)} aria-label="${esc(naam(id))}" title="${esc(naam(id))}">${regel(svg(id), naam(id), id)}</a>`).join('');
    const direct = [['jehuis.html', 'inst4.jehuis'], ['comfort.html', 'inst4.klimaat'], ['energie.html', 'menu.panelen'], ['toegang.html', 'inst4.app'], ['jij.html', 'w.ditScherm'], ['toevoegen.html', 'w.toevoegen']];
    const naar = `<div class="balk-direct"><h2>${esc(t('nav.direct'))}</h2><div>${direct.map(([h, k]) => `<a href="${h}">${esc(t(k))}${h === 'toevoegen.html' ? '<b data-balknieuw hidden></b>' : ''}</a>`).join('')}</div></div>`;
    // Meld een probleem (testerronde, november 2026) en de bel (besluit 136): op elke pagina, met een getal als er iets is.
    const onder = `<a class="balk-r" href="handleiding.html" data-tab="handleiding" ${hier('handleiding')} aria-label="${esc(t('hulp.handleiding'))}" title="${esc(t('hulp.handleiding'))}">${regel(svg('boek'), t('hulp.handleiding'))}</a>
      <button type="button" class="balk-r meldprobleem" data-meld-probleem aria-label="${esc(t('melden.kop'))}">${regel(svg('melden'), t('melden.kop'))}<b data-meldtel hidden></b></button>
      <button type="button" class="balk-r meldbel" data-meldbel aria-label="${esc(t('nav.meldingen'))}" aria-haspopup="dialog">${regel(svg('meldingen'), t('nav.meldingen'))}<b data-meldaantal hidden></b></button>
      <a href="${href('instellingen')}" class="balk-r onder" ${hier('instellingen')} aria-label="${esc(t('nav.instellingen'))}" title="${esc(t('nav.instellingen'))}">${regel(svg('instellingen'), t('nav.instellingen'))}</a>`;
    el.innerHTML = `<div class="balk-in">${kop}${plekken}${naar}<div class="balk-onder">${onder}</div></div>`;
    if (!el.nextElementSibling?.matches('.balkwaas')) el.insertAdjacentHTML('afterend', '<div class="balkwaas" data-balkdicht></div>');
    el.classList.remove('open');
    beginnen();
  }

  /* ---------------------------------------- de balk uitschuiven */

  /** Aan de wand vergeet iemand hem dicht te doen: zolang niemand hem aanraakt, gaat hij na 20 seconden vanzelf dicht. */
  const VERGETEN = 20_000;
  let klok = null;
  let begonnen = false;
  const deBalk = () => document.getElementById('balk');
  const isOpen = () => !!deBalk()?.classList.contains('open');

  function zet(aan, focus = false) {
    const el = deBalk();
    if (!el || el.classList.contains('open') === aan) return;
    el.classList.toggle('open', aan);
    const knop = el.querySelector('[data-balkwissel]');
    knop?.setAttribute('aria-expanded', String(aan));
    knop?.setAttribute('aria-label', t(aan ? 'nav.balkDicht' : 'nav.balkOpen'));
    // Wat ernaast staat, doet even niet mee.
    for (const x of el.parentElement?.children ?? []) if (x !== el && !x.matches('.balkwaas')) x.toggleAttribute('inert', aan);
    if (focus) knop?.focus({ preventScroll: true });
    houdOpen();
    if (aan) void zinnen(el);
  }
  function houdOpen() {
    clearTimeout(klok);
    if (isOpen()) klok = setTimeout(() => zet(false), VERGETEN);
  }

  /** Wat er nu speelt, per plek: pas bij het openen gelezen. Wat niet lukt, blijft weg. */
  async function zinnen(el) {
    const haal = (pad) => global.app?.haal(pad).catch(() => null) ?? Promise.resolve(null);
    const schrijf = (id, zin) => {
      const vak = el.querySelector(`[data-balkzin="${id}"]`);
      if (!vak) return;
      vak.hidden = !zin;
      vak.textContent = zin ? zin.charAt(0).toUpperCase() + zin.slice(1) : '';
    };
    const uur = (ms) => global.app.klokVan(ms);
    const kw = (n) => global.app.nl(n, 1);
    schrijf('assistent', t('nav.nu.assistent'));
    try {
      const n = Number(localStorage.getItem('sc-nieuw-tel') ?? 0);
      const vak = el.querySelector('[data-balknieuw]');
      if (vak) {
        vak.hidden = !(n > 0);
        vak.textContent = t('w.nieuw', { n });
      }
    } catch {
      // Zonder opslag geen getal.
    }
    await Promise.all([
      haal('api/versie').then((v) => (el.querySelector('[data-balkversie]').textContent = global.app.versieNummer(v) ?? '')),
      haal('api/state').then((s) => {
        schrijf('thuis', s?.bewoner?.kop?.titel);
        const st = s?.bewoner?.stromen;
        if (!st) return;
        const net = st.netKw ?? 0;
        const delen = [st.zonKw >= 0.05 ? t('nav.nu.zon', { n: kw(st.zonKw) }) : null, net >= 0.05 ? t('nav.nu.net', { n: kw(net) }) : net <= -0.05 ? t('nav.nu.terug', { n: kw(-net) }) : null];
        schrijf('opbrengst', delen.filter(Boolean).join(', '));
      }),
      haal('api/zon').then((z) => {
        const nu = z?.tMs ?? Date.now();
        if (z?.dag?.opMs == null || z.dag.onderMs == null) return;
        schrijf('vandaag', nu < z.dag.opMs ? t('nav.nu.zonOp', { klok: uur(z.dag.opMs) }) : nu < z.dag.onderMs ? t('nav.nu.zonOnder', { klok: uur(z.dag.onderMs) }) : t('nav.nu.zonWeg', { klok: uur(z.dag.onderMs) }));
      }),
      haal('api/te-doen').then((d) => {
        if (!d) return;
        const eerst = [...(d.herinneringen ?? []), ...(d.gepland ?? [])].filter((x) => x.status === 'wacht' && x.ms > Date.now() && x.opdracht?.aan !== false).sort((a, b) => a.ms - b.ms)[0];
        const vandaag = eerst && new Date(eerst.ms).toDateString() === new Date().toDateString();
        schrijf('tedoen', eerst ? `${vandaag ? uur(eerst.ms) : global.taal.datum(new Date(eerst.ms), { weekday: 'long' })}: ${eerst.tekst}` : t('nav.nu.niets'));
      }),
      haal('api/huis').then((h) => {
        if (!h) return;
        const lampen = (h.etages ?? []).reduce((n, e) => n + (e.samenvatting?.lampenAan ?? 0), 0);
        const klimaat = (h.etages ?? []).reduce((n, e) => n + (e.samenvatting?.draait ?? 0), 0);
        schrijf('apparaten', [klimaat ? t('nav.nu.klimaat', { n: klimaat }) : null, t('nav.nu.lampen', { n: lampen })].filter(Boolean).join(', '));
      }),
    ]);
  }

  /** De knop, een veeg vanaf de balk, een tik ernaast en Escape; één keer per pagina. */
  function beginnen() {
    if (begonnen) return;
    begonnen = true;
    let veeg = null;
    let geveegd = 0;
    document.addEventListener('pointerdown', (e) => {
      const el = deBalk();
      const doel = /** @type {Element} */ (e.target);
      veeg = el && (el.contains(doel) || doel.closest?.('.balkwaas')) ? { x: e.clientX, y: e.clientY } : null;
      houdOpen();
    });
    document.addEventListener('pointerup', (e) => {
      if (!veeg) return;
      const [dx, dy] = [e.clientX - veeg.x, e.clientY - veeg.y];
      veeg = null;
      if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      geveegd = Date.now();
      zet(dx > 0);
    });
    document.addEventListener('pointercancel', () => (veeg = null));
    // Een muis die een regel vasthoudt en veegt, sleept anders de link mee.
    document.addEventListener('dragstart', (e) => deBalk()?.contains(/** @type {Node} */ (e.target)) && e.preventDefault());
    global.addEventListener('click', (e) => {
      const doel = /** @type {Element} */ (e.target);
      const el = deBalk();
      if (!el || !doel.closest) return;
      const inBalk = el.contains(doel);
      if (Date.now() - geveegd < 300 && (inBalk || doel.closest('.balkwaas'))) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (inBalk && doel.closest('[data-balkwissel]')) return zet(!isOpen());
      if (doel.closest('.balkwaas')) return zet(false);
      // Meldingen en Meld een probleem openen hun eigen blad: dan is de balk klaar.
      if (inBalk && isOpen() && doel.closest('button, a')) zet(false);
    }, true);
    global.addEventListener('keydown', (e) => e.key === 'Escape' && isOpen() && zet(false, true));
    global.addEventListener('pagehide', () => zet(false));
    global.addEventListener('standwissel', () => zet(false));
  }

  function tabs(el, actief, links = {}) {
    // Het icoon met zijn naam klein eronder (besluit 398).
    el.innerHTML = NAMEN.map((id) => `<a href="${links[id] ?? '#'}" data-tab="${id}" aria-label="${naam(id)}" ${id === actief ? 'aria-current="page"' : ''}>${svg(id)}<span>${naam(id)}</span></a>`).join('');
  }
  global.nav = { balk, tabs, svg, regel };
})(window);
