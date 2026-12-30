/*
 * Een apparaat een eigen naam geven (besluit 444): het potlood naast de naam op zijn blad, op elke pagina die een blad
 * heeft. Zoeken op Instellingen komt hier ook uit (apparaten.html#naam): dan kies je eerst welk apparaat.
 *
 * De naam staat in de indeling (`apparaten[id].naam`), die de dienst overal gebruikt. In Home Assistant verandert niets.
 */
(function (global) {
  'use strict';
  if (global.naamgeven) return;

  const { esc, haal, deur, telStand } = global.app;
  const t = (k, p) => global.t(k, p);
  const plat = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  let huis = null;
  let indeling = null;
  /** @type {null | { id: string | null, zoek: string, fout: string, bezig: boolean, vanLijst: boolean }} */
  let open = null;
  /** Waar de focus terug naartoe gaat. */
  let vandaan = null;

  /** Elk apparaat van het huis, met zijn kamer. */
  const alle = () => (huis?.etages ?? []).flatMap((e) => (e.ruimtes ?? []).flatMap((r) => (r.apparaten ?? []).map((d) => ({ id: d.id, naam: d.naam, kamer: r.naam, kamerId: r.id }))));
  const vind = (id) => alle().find((x) => x.id === id) ?? null;
  const lay = () => indeling?.indeling ?? indeling?.voorstel ?? null;

  async function laad() {
    const [h, i] = await Promise.allSettled([haal('api/huis'), haal('api/indeling')]);
    if (h.status === 'fulfilled') huis = h.value;
    if (i.status === 'fulfilled') indeling = i.value;
    if (open && (!huis || !indeling)) open.fout = t('kamer.geenVerbinding');
  }

  /** Het potlood naast de naam van een apparaat. */
  const knop = (id, naam) => `<button type="button" class="naamknop" data-naam-geef="${esc(id)}" aria-label="${esc(t('naamg.knop', { naam }))}" title="${esc(t('naamg.pas'))}">${global.iconen.svg('pen')}</button>`;

  function lijstHtml() {
    const q = plat(open.zoek).trim();
    const lijst = alle().filter((x) => !q || plat(`${x.naam} ${x.kamer}`).includes(q)).sort((a, b) => a.kamer.localeCompare(b.kamer) || a.naam.localeCompare(b.naam));
    return lijst.length
      ? lijst.map((x) => `<button type="button" class="in-rij in-knop" data-naam-kies="${esc(x.id)}"><span class="l"><b>${esc(x.naam)}</b><span>${esc(x.kamer)}</span></span><span class="pijl" aria-hidden="true">›</span></button>`).join('')
      : `<p class="klein geen-marge">${esc(t(huis ? 'naamg.geen' : 'algemeen.laden'))}</p>`;
  }

  function teken() {
    document.querySelector('[data-naamlaag]')?.remove();
    if (!open) return;
    const laag = document.createElement('div');
    laag.className = `hand-laag naam-laag${telStand() ? ' op-tel' : ''}`;
    laag.dataset.naamlaag = '';
    laag.setAttribute('role', 'dialog');
    laag.setAttribute('aria-modal', 'true');
    const kop = t(open.id ? 'naamg.kop' : 'naamg.kies');
    laag.setAttribute('aria-label', kop);
    const x = open.id ? vind(open.id) : null;
    const eigen = open.id ? lay()?.apparaten?.[open.id]?.naam : null;
    const sluit = `<button type="button" class="sluit" data-naam-dicht aria-label="${esc(t('kz.sluit'))}">×</button>`;
    const binnen = open.id
      ? `${open.vanLijst ? `<button type="button" class="terug" data-naam-terug>‹ ${esc(t('naamg.ander'))}</button>` : ''}
        <div class="hand-boven"><div><h2>${esc(kop)}</h2><p class="nu">${esc(x?.kamer ?? '')}</p></div>${sluit}</div>
        <form data-naam-vorm><input class="invoer" data-naam-veld maxlength="60" autocomplete="off" enterkeyhint="done" value="${esc(x?.naam ?? '')}" aria-label="${esc(kop)}">
        <p class="hand-hoe geen-marge">${esc(t('naamg.uitleg'))}</p>
        ${open.fout ? `<p class="klein geen-marge gloed-t" role="alert">${esc(open.fout)}</p>` : ''}
        <div class="naam-knoppen">${eigen ? `<button type="button" class="hand-terug" data-naam-weg ${open.bezig ? 'disabled' : ''}>${esc(t('naamg.weg'))}</button>` : ''}<button type="submit" class="hand-zet" ${open.bezig ? 'disabled' : ''}>${esc(t('w.bewaren'))}</button></div></form>`
      : `<div class="hand-boven"><div><h2>${esc(kop)}</h2><p class="nu">${esc(t('naamg.kiesZin'))}</p></div>${sluit}</div>
        <input class="invoer" type="search" data-naam-zoek value="${esc(open.zoek)}" placeholder="${esc(t('naamg.zoek'))}" aria-label="${esc(t('naamg.zoek'))}">
        ${open.fout ? `<p class="klein geen-marge gloed-t" role="alert">${esc(open.fout)}</p>` : ''}
        <div class="naam-lijst" data-naam-lijst>${lijstHtml()}</div>`;
    laag.innerHTML = `<div class="hand-achter" data-naam-dicht></div><div class="hand-vel"><section class="glas hand-blad">${binnen}</section></div>`;
    (telStand() ? document.body : (document.getElementById('wand') ?? document.body)).append(laag);
  }

  /** De cursor aan het eind van de naam. Alleen als je hem zelf opende: dan mag het toetsenbord erbij komen. */
  function inVeld() {
    const veld = /** @type {HTMLInputElement | null} */ (document.querySelector('[data-naam-veld]'));
    veld?.focus();
    veld?.setSelectionRange(veld.value.length, veld.value.length);
  }

  async function openen(id = null) {
    vandaan = document.activeElement;
    open = { id, zoek: '', fout: '', bezig: false, vanLijst: false };
    if (!huis || !indeling || !id) {
      if (!id) teken();
      await laad();
      if (!open) return;
    }
    if (id && !vind(id)) open.fout ||= t('naamg.onbekend');
    teken();
    if (id) inVeld();
  }

  function sluiten() {
    open = null;
    teken();
    if (location.hash === '#naam') history.replaceState(null, '', location.pathname + location.search);
    if (vandaan instanceof HTMLElement && vandaan.isConnected) vandaan.focus({ preventScroll: true });
  }

  /** Bewaart de naam in de indeling zoals die nu is; null haalt de eigen naam weg. */
  async function bewaar(naam) {
    if (!open?.id || open.bezig) return;
    open.bezig = true;
    open.fout = '';
    teken();
    await laad();
    if (!open?.id) return;
    const id = open.id;
    const x = vind(id);
    const basis = lay();
    open.bezig = false;
    if (!x || !basis) {
      open.fout ||= t('naamg.onbekend');
      return teken();
    }
    const next = JSON.parse(JSON.stringify(basis));
    const { naam: _was, ...rest } = next.apparaten?.[id] ?? { kamer: x.kamerId, zone: null };
    next.apparaten = { ...(next.apparaten ?? {}), [id]: { ...rest, ...(naam ? { naam } : {}) } };
    const res = await deur('api/indeling', next);
    if (!open) return;
    if (!res?.ok) {
      const uit = (await res?.json().catch(() => null)) ?? {};
      open.fout = !res ? t('kamer.geenVerbinding') : res.status === 403 ? t('indeling.beheerder') : (uit.fout ?? t('groep.nietBewaard'));
      return teken();
    }
    huis = null;
    indeling = null;
    sluiten();
    // De bladen en de kaarten lezen het opnieuw.
    await Promise.allSettled([global.instellen?.laad(), global.hand?.laad(), global.hand?.laadStekkers()]);
    global.dispatchEvent(new CustomEvent('handveranderd'));
  }

  document.addEventListener('click', (e) => {
    const el = (s) => /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest?.(s));
    const geef = el('[data-naam-geef]');
    if (geef) {
      e.preventDefault();
      e.stopPropagation();
      return void openen(geef.dataset.naamGeef);
    }
    if (!open || !el('[data-naamlaag]')) return;
    // Een blad eronder hoort deze tik niet.
    e.stopPropagation();
    const kies = el('[data-naam-kies]');
    if (kies) {
      Object.assign(open, { id: kies.dataset.naamKies, vanLijst: true, fout: '' });
      teken();
      inVeld();
    } else if (el('[data-naam-terug]')) {
      Object.assign(open, { id: null, fout: '' });
      teken();
    } else if (el('[data-naam-weg]')) void bewaar(null);
    else if (el('[data-naam-dicht]')) sluiten();
  }, true);
  document.addEventListener('submit', (e) => {
    const vorm = /** @type {HTMLElement} */ (e.target);
    if (!open || !vorm.matches('[data-naam-vorm]')) return;
    e.preventDefault();
    const naam = /** @type {HTMLInputElement} */ (vorm.querySelector('[data-naam-veld]')).value.trim();
    if (!naam) {
      open.fout = t('naamg.leeg');
      teken();
      return inVeld();
    }
    if (naam === vind(open.id)?.naam) return sluiten();
    void bewaar(naam);
  });
  document.addEventListener('input', (e) => {
    const veld = /** @type {HTMLInputElement} */ (e.target);
    if (!open || !veld.matches('[data-naam-zoek]')) return;
    open.zoek = veld.value;
    const lijst = document.querySelector('[data-naam-lijst]');
    if (lijst) lijst.innerHTML = lijstHtml();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !open) return;
    e.stopPropagation();
    sluiten();
  }, true);
  addEventListener('standwissel', () => open && teken());

  global.naamgeven = { knop, openen };
  const uitAdres = () => location.hash === '#naam' && void openen();
  addEventListener('hashchange', uitAdres);
  uitAdres();
})(window);
