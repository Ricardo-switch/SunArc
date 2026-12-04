/*
 * Je huis, hoe je begint (besluit 373, schets Wand-/Tel-Huis-Tekentafel #leeg, #menu en #verwijder). Is er nog niets,
 * dan kies je eerst: Van de kaart (die zoekt meteen), Standaardhuis of Zelf tekenen. Daarna staat bovenaan een knop met
 * de manier van nu; die opent een klein menu: Zoek opnieuw op de kaart, en Definitief verwijderen. Verwijderen maakt
 * alles leeg, en dan kies je opnieuw. Wat er gebeurt, doet jehuis.js (`ctx.kies`, `ctx.zoek`, `ctx.verwijder`).
 */
(function (global) {
  'use strict';

  const t = (k, p) => global.t(k, p);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ik = (n) => global.iconen?.svg(n) ?? '';
  const MANIEREN = ['kaart', 'standaard', 'zelf'];
  const ICOON = { kaart: 'kaarten', zelf: 'kamers', standaard: 'huis3d' };

  /** De knop bovenaan: de manier van nu met een pijltje, of Begin als er nog niets is. */
  function knop(manier, begin) {
    return begin ? `${ik('nieuw')}<span>${esc(t('jh.b.begin'))}</span><i aria-hidden="true">▾</i>` : `${ik(ICOON[manier] ?? 'kaarten')}<span>${esc(t(`ht.manier.${manier}`))}</span><i aria-hidden="true">▾</i>`;
  }

  /** Een klein plaatje per manier: een huis van de kaart, het standaardhuis van opzij, een leeg vel op ruitjes. */
  function plaatje(m, w, h) {
    if (m === 'kaart') {
      return `<svg viewBox="0 0 120 80" width="${w}" height="${h}" aria-hidden="true"><rect x="2" y="2" width="116" height="76" rx="6" fill="rgb(110 231 183 / 0.06)" stroke="#6ee7b7" stroke-dasharray="4 3"/><rect x="34" y="32" width="30" height="30" fill="rgb(111 211 255 / 0.18)" stroke="#eef3f7" stroke-width="1.6"/><rect x="64" y="32" width="16" height="30" fill="rgb(111 211 255 / 0.1)" stroke="#eef3f7" stroke-width="1.4"/><rect x="34" y="18" width="30" height="14" fill="rgb(111 211 255 / 0.1)" stroke="#eef3f7" stroke-width="1.4"/></svg>`;
    }
    if (m === 'standaard') {
      return `<svg viewBox="0 0 120 80" width="${w}" height="${h}" aria-hidden="true"><path d="M30 38 60 14l30 24" fill="none" stroke="#eef3f7" stroke-width="2" stroke-linejoin="round"/><rect x="36" y="38" width="48" height="36" fill="rgb(111 211 255 / 0.14)" stroke="#eef3f7" stroke-width="1.6"/><line x1="36" y1="56" x2="84" y2="56" stroke="rgb(255 255 255 / 0.5)"/><line x1="60" y1="38" x2="60" y2="74" stroke="rgb(255 255 255 / 0.5)"/></svg>`;
    }
    return `<svg viewBox="0 0 120 80" width="${w}" height="${h}" aria-hidden="true"><rect x="2" y="2" width="116" height="76" rx="6" fill="rgb(255 255 255 / 0.03)" stroke="rgb(255 255 255 / 0.2)"/><rect x="30" y="22" width="44" height="38" fill="rgb(247 181 72 / 0.12)" stroke="#f7b548" stroke-width="1.8" stroke-dasharray="5 4"/><circle cx="74" cy="60" r="4" fill="#0b1424" stroke="#f7b548" stroke-width="2"/></svg>`;
  }

  /** Een venster over de pagina; `vast` zonder sluiten (Hoe wil je beginnen?). */
  function venster(klasse, vast) {
    const scherm = document.createElement('div');
    scherm.className = `kk-scherm jv-scherm jm-scherm ${klasse}`;
    const dicht = () => {
      scherm.remove();
      removeEventListener('keydown', toets);
    };
    const toets = (e) => e.key === 'Escape' && !vast && !scherm.dataset.bezig && dicht();
    document.body.append(scherm);
    addEventListener('keydown', toets);
    return { scherm, dicht };
  }
  const fout = (st) => (st.fout ? `<p class="jv-fout" role="alert">${esc(st.fout)}</p>` : '');

  /**
   * Hoe wil je beginnen? Zolang er niets is, zonder sluiten. ctx: { tel, kies(manier) }; kies laadt meestal de pagina
   * opnieuw (Van de kaart zoekt meteen).
   */
  function begin(ctx) {
    const st = { bezig: null, fout: null };
    const { scherm, dicht } = venster('jm-begin', true);
    const [w, h] = ctx.tel ? [84, 56] : [140, 92];
    const teken = () => {
      const kaarten = MANIEREN.map((m) => `<button type="button" class="jm-manier${m === 'kaart' ? ' aan' : ''}" data-jm="manier:${m}"${st.bezig ? ' disabled' : ''}><span class="jm-plaat">${plaatje(m, w, h)}</span><b>${esc(t(`ht.manier.${m}`))}</b><span>${esc(t(`jh.b.${m}Zin`))}</span>${m === 'kaart' ? `<small class="nu">${esc(t('jh.b.snelst'))}</small>` : ''}</button>`).join('');
      scherm.innerHTML = `<div class="kk-dim"></div><section class="kk-venster jv-venster jm-venster" role="dialog" aria-modal="true" aria-labelledby="jv-kop"><div class="kk-inhoud">
        <h2 class="kop-2" id="jv-kop">${esc(t('ht.manier.kop'))}</h2>
        <p class="jv-lead">${esc(t(st.bezig ? 'jh.b.bezig' : 'jh.b.lead'))}</p>
        <div class="jm-manieren">${kaarten}</div>${fout(st)}</div></section>`;
    };
    scherm.addEventListener('click', async (e) => {
      const el = /** @type {HTMLElement} */ (e.target).closest('[data-jm]');
      if (!el || st.bezig) return;
      st.bezig = el.dataset.jm.split(':')[1];
      st.fout = null;
      scherm.dataset.bezig = '1';
      teken();
      try {
        await ctx.kies(st.bezig);
        dicht();
      } catch (x) {
        st.bezig = null;
        delete scherm.dataset.bezig;
        st.fout = x?.stil ? null : x?.message || t('jh.v.mislukt');
        teken();
      }
    });
    teken();
    /** @type {HTMLElement | null} */ (scherm.querySelector('[data-jm="manier:kaart"]'))?.focus();
    return { scherm, st };
  }

  /** Je huis definitief verwijderen: eerst zien wat weggaat en wat blijft. ctx: { verwijder() }. */
  function verwijder(ctx) {
    const st = { bezig: false, fout: null };
    const { scherm, dicht } = venster('jm-weg', false);
    const lijstje = (kl, sleutels) => `<ul class="jv-lijst ${kl}">${sleutels.map((k) => `<li>${esc(t(k))}</li>`).join('')}</ul>`;
    const teken = () => {
      scherm.innerHTML = `<div class="kk-dim" data-jm="dicht"></div><section class="kk-venster jv-venster jm-venster smal" role="dialog" aria-modal="true" aria-labelledby="jv-kop"><button type="button" class="jv-sluit" data-jm="dicht" aria-label="${esc(t('jh.v.sluit'))}">×</button><div class="kk-inhoud">
        <h2 class="kop-2" id="jv-kop">${esc(t('jh.b.wegKop'))}</h2>
        <p class="jv-lead">${esc(t('jh.b.wegLead'))}</p>
        <div class="jv-twee"><div><h4>${esc(t('jh.b.gaatWeg'))}</h4>${lijstje('weg', ['jh.b.weg.vorm', 'jh.b.weg.kamers', 'jh.b.weg.erf', 'jh.b.weg.plekken'])}</div>
          <div><h4>${esc(t('jh.v.blijft'))}</h4>${lijstje('', ['jh.b.blijft.ha', 'jh.b.blijft.klimaat', 'jh.b.blijft.panelen'])}</div></div>
        ${fout(st)}
        <div class="jv-voet"><button type="button" class="jv-knop" data-jm="dicht"${st.bezig ? ' disabled' : ''}>${esc(t('jh.v.annuleer'))}</button><button type="button" class="jv-knop rood" data-jm="weg"${st.bezig ? ' disabled' : ''}>${esc(t('jh.b.menu.weg'))}</button></div></div></section>`;
    };
    scherm.addEventListener('click', async (e) => {
      const el = /** @type {HTMLElement} */ (e.target).closest('[data-jm]');
      if (!el || st.bezig) return;
      if (el.dataset.jm === 'dicht') return dicht();
      st.bezig = true;
      st.fout = null;
      scherm.dataset.bezig = '1';
      teken();
      try {
        await ctx.verwijder();
      } catch (x) {
        st.bezig = false;
        delete scherm.dataset.bezig;
        st.fout = x?.message || t('jh.v.mislukt');
        teken();
      }
    });
    teken();
    /** @type {HTMLElement | null} */ (scherm.querySelector('.jv-sluit'))?.focus();
    return { scherm, st };
  }

  /**
   * Het menu onder de knop bovenaan. ctx: { manier, zoek() (alleen Van de kaart), verwijder() }. Een tik ernaast sluit
   * het; nog een keer op de knop ook.
   */
  function menu(anker, ctx) {
    const oud = document.querySelector('.jm-menu');
    if (oud) {
      oud.remove();
      return null;
    }
    const el = document.createElement('div');
    el.className = 'jm-menu';
    el.setAttribute('role', 'menu');
    const rij = (doe, icoon, kop, zin, rood) => `<button type="button" class="jv-rij${rood ? ' rood' : ''}" role="menuitem" data-jm="${doe}"><span class="jv-ik">${ik(icoon)}</span><span><b>${esc(t(kop))}</b><small>${esc(t(zin))}</small></span></button>`;
    el.innerHTML = `${ctx.manier === 'kaart' ? rij('zoek', 'kaarten', 'jh.b.menu.zoek', 'jh.b.menu.zoekZin') : ''}${rij('weg', 'kruis', 'jh.b.menu.weg', 'jh.b.menu.wegZin', true)}`;
    const r = anker.getBoundingClientRect();
    // Onder de knop, en altijd binnen het scherm (op de telefoon staat de knop soms rechts).
    const breed = Math.min(360, innerWidth - 16);
    el.style.top = `${Math.round(r.bottom + 8)}px`;
    el.style.left = `${Math.round(Math.max(8, Math.min(r.left, innerWidth - breed - 8)))}px`;
    const weg = (e) => {
      if (e && (el.contains(e.target) || anker.contains(e.target))) return;
      el.remove();
      removeEventListener('pointerdown', weg, true);
    };
    el.addEventListener('click', (e) => {
      const b = /** @type {HTMLElement} */ (e.target).closest('[data-jm]');
      if (!b) return;
      weg();
      if (b.dataset.jm === 'zoek') ctx.zoek();
      else verwijder(ctx);
    });
    document.body.append(el);
    addEventListener('pointerdown', weg, true);
    /** @type {HTMLElement | null} */ (el.querySelector('[data-jm]'))?.focus();
    return el;
  }

  global.jehuisManier = { begin, menu, verwijder, knop };
})(window);
