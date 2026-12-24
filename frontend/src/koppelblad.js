/*
 * SunArc Link toevoegen, vanuit de melding in de bel (besluit 443, schets design/app2/Wand-SunArc-Link.html en
 * Tel-SunArc-Link.html). Een blad over de pagina waar je bent, op de wand en de telefoon hetzelfde:
 * een tekening van SunArc en Home Assistant met de verbinding ertussen, waarom je hem nodig hebt, en de knop.
 *
 * De stand, de redenen en de stappen komen uit koppelen.js, dezelfde als bij Inrichten en Toegang. Alleen op een eigen
 * server doe je het zelf: dan staan hier de stappen, met een knop naar Home Assistant, het adres en de sleutel.
 *
 * basis-meldingen.js laadt dit bestand pas als het blad open moet. Laadt de pagina opnieuw terwijl Home Assistant
 * herstart, dan opent hij het blad weer (sessionStorage `sc-koppelt`).
 */
(function (global) {
  'use strict';

  const app = global.app;
  const esc = (s) => app.esc(String(s ?? ''));
  const t = (k, p) => global.taal.t(k, p);
  const BEZIG = 'sc-koppelt';

  const STIJL = `
    .kb-laag { position: fixed; inset: 0; z-index: 70; display: grid; place-items: center; padding: 20px; box-sizing: border-box; background: rgba(4, 8, 16, 0.6); }
    .kb-blad { position: relative; width: min(940px, 100%); max-height: 100%; overflow: auto; box-sizing: border-box; padding: 26px 30px 24px; border-radius: 30px; display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: 16px 34px; background: rgb(var(--nacht)); border: 1px solid var(--glas-rand); color: var(--tekst); }
    .kb-kop { grid-column: 1 / -1; display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; }
    .kb-kop h2 { margin: 0; font: 650 29px/1.15 var(--kop); letter-spacing: -0.02em; }
    .kb-kop p { margin: 6px 0 0; font-size: 15.5px; line-height: 1.45; color: var(--zacht); max-width: 760px; }
    .kb-sluit { flex: none; width: 44px; height: 44px; margin: -4px -6px 0 0; border: 0; border-radius: 50%; background: rgb(var(--wit) / 0.08); color: var(--tekst); font-size: 20px; cursor: pointer; }
    .kb-blad button:focus-visible, .kb-blad a:focus-visible { outline: 2px solid var(--tekst); outline-offset: 2px; }
    .kb-beeld { display: grid; place-items: center; align-content: center; gap: 12px; padding: 16px 0; border-radius: 24px; background: radial-gradient(circle at 50% 42%, rgb(var(--violet-k) / 0.2), rgb(var(--wit) / 0.03) 70%); }
    .kb-beeld svg { width: 246px; height: auto; display: block; }
    .kb-beeld text { fill: var(--zacht); font: 600 16px var(--romp); }
    .kb-beeld .rond { fill: rgb(var(--wit) / 0.05); stroke: rgb(var(--wit) / 0.18); }
    .kb-beeld p { margin: 0; font-size: 15px; font-weight: 600; color: var(--zon-t); }
    .kb-beeld.dicht p { color: var(--mint-t); }
    .kb-beeld.bezig p { color: var(--ijs-t); }
    .kb-beeld .stroom { stroke-dasharray: 2 12; animation: kb-loop 1s linear infinite; }
    @keyframes kb-loop { to { stroke-dashoffset: -14; } }
    @media (prefers-reduced-motion: reduce) { .kb-beeld .stroom { animation: none; } }
    .kb-rechts { display: flex; flex-direction: column; justify-content: center; gap: 14px; min-width: 0; }
    .kb-rechts .kp-blok { background: none; padding: 0; }
    .kb-rechts .kp-knoppen, .kb-knoppen { display: flex; flex-wrap: wrap; justify-content: flex-start; gap: 10px; }
    .kb-rechts .knop { min-height: 48px; display: inline-flex; align-items: center; justify-content: center; text-decoration: none; white-space: nowrap; }
    .kb-rechts .knop:not(.knop-licht) { color: var(--tekst); }
    .kb-stap { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 8px; }
    .kb-stap > li { display: grid; grid-template-columns: 30px minmax(0, 1fr) auto; gap: 6px 14px; align-items: center; padding: 12px 14px; border-radius: 16px; background: rgb(var(--wit) / 0.05); }
    .kb-stap .nr { width: 30px; height: 30px; box-sizing: border-box; border-radius: 50%; display: grid; place-items: center; font-size: 14px; font-weight: 700; border: 2px solid rgb(var(--ijs-k) / 0.6); color: var(--ijs-t); }
    .kb-stap .af .nr { border: 0; background: var(--mint); color: #0b1424; }
    .kb-stap b { font-size: 15.5px; }
    .kb-stap .z { grid-column: 2 / -1; font-size: 14px; line-height: 1.45; color: var(--zacht); }
    .kb-stap .z ol { margin: 0; }
    .kb-kopie { grid-column: 2 / -1; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 6px 12px; align-items: center; font-size: 14px; color: var(--zacht); }
    .kb-kopie code { font: 600 14px ui-monospace, Consolas, monospace; color: var(--tekst); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .kb-kopie button { min-height: 44px; padding: 0 14px; border: 0; border-radius: 12px; background: rgb(var(--wit) / 0.1); color: var(--tekst); font: 700 14px var(--romp); cursor: pointer; }
    .tel-stand .kb-laag { padding: 0; place-items: stretch; }
    .tel-stand .kb-blad { width: 100%; height: 100%; border: 0; border-radius: 0; padding: calc(16px + env(safe-area-inset-top)) 16px calc(20px + env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 14px; }
    .tel-stand .kb-blad > * { flex: none; }
    .tel-stand .kb-kop h2 { font-size: 25px; }
    .tel-stand .kb-kop p { font-size: 15px; }
    .tel-stand .kb-beeld { padding: 12px 0; gap: 6px; border-radius: 20px; }
    .tel-stand .kb-beeld svg { width: 196px; }
    .tel-stand .kb-rechts { justify-content: flex-start; }
    .tel-stand .kb-rechts .kp-knoppen, .tel-stand .kb-knoppen { flex-direction: column; align-items: stretch; }
    .tel-stand .kb-stap > li { grid-template-columns: 30px minmax(0, 1fr); }
    .tel-stand .kb-stap > li > .knop { grid-column: 2; justify-self: start; }`;

  let i = null;
  /** Het adres en de sleutel voor wie het zelf doet, op een eigen server. */
  let toegang = null;
  let later = async () => {};
  let vorige = null;
  let zelfKlok = null;

  const onthoud = (aan) => {
    try {
      if (aan) sessionStorage.setItem(BEZIG, String(Date.now()));
      else sessionStorage.removeItem(BEZIG);
    } catch {
      // Dan opent het blad na het herladen niet vanzelf; de bel zegt hoe het staat.
    }
  };

  /** SunArc boven, Home Assistant onder, met SunArc Link ertussen: vaag in een gestippelde ring zolang hij er niet is, in kleur als hij werkt. */
  function beeld(hoe, zin) {
    const lijn = {
      dicht: '<path d="M150 116V136M150 184V204" stroke="var(--mint)" stroke-width="5" stroke-linecap="round"/><image href="kit/link.svg" x="126" y="136" width="48" height="48"/>',
      bezig: '<path class="stroom" d="M150 118V202" stroke="var(--ijs)" stroke-width="6" stroke-linecap="round"/>',
      open: '<path d="M150 117V124M150 196V203" stroke="var(--zon)" stroke-width="5" stroke-linecap="round"/><circle cx="150" cy="160" r="30" fill="none" stroke="var(--zon)" stroke-width="2.5" stroke-dasharray="4 6"/><image href="kit/link.svg" x="129" y="138" width="42" height="42" opacity="0.65"/>',
    }[hoe];
    return `<div class="kb-beeld ${hoe}"><svg viewBox="0 0 300 320" aria-hidden="true">${lijn}
      <circle class="rond" cx="150" cy="62" r="52"/><image href="kit/icoon.svg" x="112" y="24" width="76" height="76"/>
      <circle class="rond" cx="150" cy="258" r="52"/><path d="M121 262 150 233l29 29M129 256v28h42v-28" fill="none" stroke="var(--ijs)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="214" y="67">SunArc</text><text x="214" y="254">Home</text><text x="214" y="274">Assistant</text></svg><p>${esc(zin)}</p></div>`;
  }

  /** Op een eigen server: wat er al staat krijgt een vinkje; Home Assistant kent hem pas na het herstarten. */
  function zelf() {
    const er = i?.geladen != null;
    const pad = '/config/integrations/dashboard/add?domain=sunarc';
    // Buiten Home Assistant weet SunArc niet waar jouw Home Assistant staat; my.home-assistant.io is daarvoor de gewone weg.
    const open = app.inHA()
      ? `<button type="button" class="knop knop-licht" data-kb-ha="${pad}">${esc(t('kb.openInt'))}</button>`
      : `<a class="knop knop-licht" href="https://my.home-assistant.io/redirect/config_flow_start/?domain=sunarc" target="_blank" rel="noopener">${esc(t('kb.openInt'))}</a>`;
    const regel = (naam, waarde, toon) => (waarde ? `<span>${esc(t(naam))}</span><code>${esc(toon ?? waarde)}</code><button type="button" data-kb-kopie="${esc(waarde)}">${esc(t('la.kopieer'))}</button>` : '');
    const stap = (n, af, kop, z, extra = '') => `<li class="${af ? 'af' : ''}"><span class="nr">${af ? '✓' : n}</span><b>${esc(t(kop))}</b>${extra}${z}</li>`;
    return `<ol class="kb-stap">
      ${stap(1, er, 'kb.stap1', er ? '' : `<div class="z">${koppelen.hacs()}</div>`)}
      ${stap(2, er, 'kb.stap2', '')}
      ${stap(3, false, 'kb.stap3', `<span class="z">${esc(t('kb.vraagt'))}</span><div class="kb-kopie">${regel('kb.adres', toegang?.adres?.replace(/\/api\/vraag$/, ''))}${regel('kb.sleutel', toegang?.sleutel, '••••••••••••')}</div>`, open)}</ol>
      <p class="kp-noot">${esc(t('kb.ziet'))}</p>`;
  }

  function teken() {
    const laag = document.querySelector('[data-kb]');
    if (!laag) return;
    const s = koppelen.stand(i);
    const klaar = koppelen.klopt(i);
    const hoe = klaar ? 'dicht' : s === 'bezig' ? 'bezig' : 'open';
    const kop = t(s === 'fout' ? 'kb.foutKop' : s === 'hacsToevoegen' ? 'kb.hacsKop' : s === 'bijwerken' ? 'kp.bijwerkenKop' : s === 'bezig' ? 'kp.bezigKop' : klaar ? 'kp.klaarKop' : 'kp.kop');
    const lead = s === 'zelf' ? t('kb.zelfLead') : s === 'hacsToevoegen' ? t('kb.hacsLead') : s === 'toevoegen' ? t('kp.zin') : s === 'fout' ? t('kb.foutLead') : '';
    const zin = t(klaar ? 'kp.klaarKop' : s === 'bezig' ? 'kb.bezig' : s === 'hacsToevoegen' ? 'kb.nietToegevoegd' : ['bijwerken', 'overzetten'].includes(s) ? 'kb.nieuweVersie' : 'kb.ontbreekt');
    const laterKnop = klaar || s === 'bezig' ? '' : `<div class="kb-knoppen"><button type="button" class="knop" data-kb-later>${esc(t('w.later'))}</button></div>`;
    const klaarKnoppen = `<div class="kb-knoppen">${i?.aanzetten ? `<a class="knop knop-licht" href="losseapp.html">${esc(t('kb.opTel'))}</a>` : ''}<button type="button" class="knop ${i?.aanzetten ? '' : 'knop-licht'}" data-kb-dicht>${esc(t('kb.klaar'))}</button></div>`;
    const open = laag.querySelector('.kb-blad');
    const stond = open?.scrollTop ?? 0;
    laag.innerHTML = `<section class="kb-blad" role="dialog" aria-modal="true" aria-label="${esc(kop)}">
      <div class="kb-kop"><div><h2>${esc(kop)}</h2>${lead ? `<p>${esc(lead)}</p>` : ''}</div><button type="button" class="kb-sluit" data-kb-dicht aria-label="${esc(t('kz.sluit'))}">×</button></div>
      ${beeld(hoe, zin)}
      <div class="kb-rechts">${s === 'zelf' ? zelf() : koppelen.inhoud(i)}${klaar ? klaarKnoppen : ''}${laterKnop}</div></section>`;
    // Later staat naast de knop, niet eronder.
    const rij = laag.querySelector('.kp-knoppen');
    const los = laag.querySelector('[data-kb-later]');
    if (rij && los) {
      los.parentElement.remove();
      rij.append(los);
    }
    laag.querySelector('.kb-blad').scrollTop = stond;
    if (s !== 'bezig') onthoud(false);
    koppelen.volg(i, (nu) => {
      i = nu ?? i;
      teken();
    }, 'blad');
    // Zelf toevoegen gebeurt in Home Assistant: elke vijf tellen kijken of het er is.
    clearTimeout(zelfKlok);
    if (s === 'zelf') {
      zelfKlok = setTimeout(async () => {
        const nu = await app.haal('api/integratie').catch(() => null);
        if (!document.querySelector('[data-kb]')) return;
        // Alleen opnieuw tekenen als er iets veranderde: anders ben je de knop kwijt waar je net op stond.
        if (nu && (nu.geladen !== i.geladen || nu.toegevoegd !== i.toegevoegd)) i = nu;
        else return void herhaal();
        teken();
      }, 5000);
    }
  }
  /** De volgende keer kijken, zonder te tekenen. */
  function herhaal() {
    zelfKlok = setTimeout(async () => {
      const nu = await app.haal('api/integratie').catch(() => null);
      if (!document.querySelector('[data-kb]')) return;
      if (nu && (nu.geladen !== i.geladen || nu.toegevoegd !== i.toegevoegd)) {
        i = nu;
        teken();
      } else herhaal();
    }, 5000);
  }

  function dicht() {
    clearTimeout(zelfKlok);
    document.querySelector('[data-kb]')?.remove();
    document.removeEventListener('keydown', toets);
    onthoud(false);
    dispatchEvent(new CustomEvent('koppelstand', { detail: i }));
    if (vorige?.isConnected) vorige.focus();
  }
  function toets(e) {
    if (e.key === 'Escape') return dicht();
    if (e.key !== 'Tab') return;
    // De tab blijft in het blad.
    const alle = [...document.querySelectorAll('[data-kb] button, [data-kb] a[href]')];
    const eind = e.shiftKey ? alle[0] : alle.at(-1);
    if (document.activeElement !== eind) return;
    e.preventDefault();
    (e.shiftKey ? alle.at(-1) : alle[0])?.focus();
  }

  async function klik(e) {
    if (e.target.matches('[data-kb]')) return dicht();
    const k = e.target.closest('button');
    if (!k) return;
    // De pagina eronder (Toegang, Inrichten) heeft dezelfde knoppen: die hoort deze tik niet.
    e.stopPropagation();
    if (k.hasAttribute('data-koppel')) {
      k.disabled = true;
      onthoud(true);
      i = (await koppelen.start()) ?? i;
      teken();
      if (koppelen.stand(i) === 'bezig') onthoud(true);
    } else if (k.hasAttribute('data-kb-later')) {
      dicht();
      await later();
    } else if (k.hasAttribute('data-kb-dicht')) dicht();
    else if (k.dataset.kbHa) app.naarHAScherm(k.dataset.kbHa);
    else if (k.dataset.kbKopie) {
      const zeg = (s) => (k.textContent = t(s));
      if (!navigator.clipboard) return zeg('la.kopieerMis');
      navigator.clipboard.writeText(k.dataset.kbKopie).then(() => zeg('la.gekopieerd'), () => zeg('la.kopieerMis'));
    }
  }

  async function open(o = {}) {
    if (document.querySelector('[data-kb]')) return;
    later = o.later ?? later;
    i = await app.haal('api/integratie');
    if (koppelen.stand(i) === 'zelf') toegang = await app.haal('api/sleutel').catch(() => null);
    if (!document.querySelector('[data-kb-stijl]')) document.head.insertAdjacentHTML('beforeend', `<style data-kb-stijl>${STIJL}</style>`);
    vorige = document.activeElement;
    document.body.insertAdjacentHTML('beforeend', '<div class="kb-laag" data-kb></div>');
    document.querySelector('[data-kb]').addEventListener('click', klik);
    document.addEventListener('keydown', toets);
    teken();
    document.querySelector('[data-kb] .kb-sluit')?.focus();
  }

  global.koppelblad = { open };
})(window);
