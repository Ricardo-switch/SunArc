/*
 * Je huis, stap 5 (besluit 370, schets G: Wand-/Tel-Huis-Opnieuw #beginnen en #wissel): hoe je begint. De knop
 * bovenaan opent drie manieren (Van de kaart, Zelf tekenen, Standaardhuis) met de bewaarde versies eronder. Wie naar
 * Zelf tekenen wisselt, ziet eerst wat er verandert en wat bewaard blijft, en kiest een kopie van de kaartvorm of een
 * leeg vel. Het wisselen zelf doet jehuis.js (`ctx.kies`).
 */
(function (global) {
  'use strict';

  const t = (k, p) => global.t(k, p);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ik = (n) => global.iconen?.svg(n) ?? '';
  const MANIEREN = ['kaart', 'zelf', 'standaard'];
  const ICOON = { kaart: 'kaarten', zelf: 'kamers', standaard: 'huis3d' };

  /** De knop bovenaan: de manier van nu met een pijltje. */
  function knop(manier) {
    return `${ik(ICOON[manier] ?? 'kaarten')}<span>${esc(t(`ht.manier.${manier}`))}</span><i aria-hidden="true">▾</i>`;
  }

  /** Een leeg vel op ruitjes, of het standaardhuis van opzij. */
  function plaatjeVan(soort, w, h) {
    if (soort === 'standaard') {
      const x0 = w * 0.3;
      const x1 = w * 0.62;
      const y0 = h * 0.42;
      const y1 = h * 0.86;
      return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><path d="M${x0 - 3} ${y0}L${(x0 + x1) / 2} ${h * 0.14}L${x1 + 3} ${y0}" fill="none" stroke="#eef3f7" stroke-width="1.6"/><rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="rgb(111 211 255 / 0.12)" stroke="#eef3f7" stroke-width="1.4"/><rect x="${x1}" y="${h * 0.62}" width="${w * 0.12}" height="${y1 - h * 0.62}" fill="none" stroke="#eef3f7" stroke-width="1.2"/><line x1="${w * 0.2}" y1="${y1}" x2="${w * 0.82}" y2="${y1}" stroke="#4ade80" stroke-width="2"/></svg>`;
    }
    const lijnen = [0.32, 0.46, 0.6, 0.74].map((f) => `<line x1="${w * 0.3}" y1="${h * f}" x2="${w * 0.7}" y2="${h * f}" stroke="rgb(255 255 255 / 0.18)"/>`).join('');
    return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><rect x="${w * 0.3}" y="${h * 0.14}" width="${w * 0.4}" height="${h * 0.72}" fill="none" stroke="rgb(255 255 255 / 0.35)" stroke-dasharray="4 3"/>${lijnen}</svg>`;
  }

  /**
   * ctx: { manier, bron, bronnen, bewaard (bronnen met een eigen bewaarde tekening), kaartBron (de kaart om naar terug
   * te gaan, of null), plaatje(bron, w, h), getekend (wat er nu staat, als zin), versies: { n, laatste }, tel,
   * kies(manier, { kopie }), openVersies() }.
   */
  function open(ctx) {
    const st = { stap: 'kies', keus: 'kopie', bezig: false, fout: null };
    const scherm = document.createElement('div');
    scherm.className = 'kk-scherm jv-scherm jm-scherm';
    const [w, h] = ctx.tel ? [84, 64] : [140, 88];
    const naamBron = (id) => ctx.bronnen?.[id]?.naam ?? '';
    const eerderZelf = ctx.bewaard.includes('zelf');
    // Was er al een eigen tekening, dan komt die standaard terug; een kopie of een leeg vel kan ook.
    if (eerderZelf) st.keus = 'eerder';

    function plaatVan(m) {
      if (m === 'kaart') return ctx.kaartBron ? ctx.plaatje(ctx.kaartBron, w, h) : plaatjeVan('leeg', w, h);
      if (m === 'zelf') return ctx.bron === 'zelf' || eerderZelf ? ctx.plaatje('zelf', w, h) : plaatjeVan('leeg', w, h);
      return plaatjeVan('standaard', w, h);
    }
    function stand(m) {
      if (m === ctx.manier) return m === 'standaard' || (m === 'kaart' && ctx.bron === 'zelf') ? t('jh.m.inGebruikKort') : t('jh.m.inGebruik', { bron: naamBron(ctx.bron) });
      if (m === 'kaart') return ctx.bron !== 'zelf' || ctx.bewaard.includes(ctx.kaartBron) ? t('jh.m.bewaard') : ctx.kaartBron ? t('jh.m.kiesKaart') : t('jh.m.zoek');
      if (m === 'zelf') return ctx.bron === 'zelf' || eerderZelf ? t('jh.m.bewaard') : t('jh.m.nogNiet');
      return t('jh.m.nogNietGekozen');
    }

    function kies() {
      const kaart = MANIEREN.map((m) => {
        const aan = m === ctx.manier;
        return `<button type="button" class="jm-manier${aan ? ' aan' : ''}" data-jm="manier:${m}" aria-pressed="${aan}"${st.bezig ? ' disabled' : ''}><span class="jm-plaat">${plaatVan(m)}</span><b>${esc(t(`ht.manier.${m}`))}</b><span>${esc(t(`jh.m.${m}Zin`))}</span><small class="${aan ? 'nu' : ''}">${esc(stand(m))}</small></button>`;
      }).join('');
      const v = ctx.versies;
      return `<h2 class="kop-2" id="jv-kop">${esc(t('ht.manier.kop'))}</h2>
        <p class="jv-lead">${esc(t('jh.m.lead'))}</p>
        <div class="jm-manieren">${kaart}</div>
        ${fout()}
        <h4>${esc(t('jehuis.kop'))}</h4>
        <div class="jm-rijen">
          <button type="button" class="jv-rij" data-jm="versies"><span class="jv-ik">${ik('klok')}</span><span><b>${esc(t('jh.v.kop'))}</b><small>${esc(v.n ? t('jh.m.versies', { n: v.n, laatste: v.laatste }) : t('jh.m.geenVersies'))}</small></span><em>›</em></button>
          <button type="button" class="jv-rij" data-jm="versies"><span class="jv-ik">${ik('terug')}</span><span><b>${esc(t('jh.m.opnieuw'))}</b><small>${esc(t('jh.m.opnieuwZin'))}</small></span><em>›</em></button>
        </div>`;
    }

    function wissel() {
      const k = st.keus;
      const doelPlaat = k === 'eerder' ? ctx.plaatje('zelf', w, h) : k === 'kopie' ? ctx.plaatje(ctx.bron, w, h) : plaatjeVan('leeg', w, h);
      const doelZin = t(`jh.m.${k}`);
      const anders = [t('jh.m.anders.zelf'), t(k === 'eerder' ? 'jh.m.anders.eerderZelf' : `jh.m.anders.${k}`)];
      const keuzes = eerderZelf ? ['eerder', 'kopie', 'leeg'] : ['kopie', 'leeg'];
      const van = t('ht.manier.kaart');
      const blijft = [ctx.getekend ? t('jh.m.blijft.met', { bron: van, wat: ctx.getekend }) : t('jh.m.blijft.leeg', { bron: van }), t('jh.m.blijft.rest')];
      const lijstje = (kl, regels) => `<ul class="jv-lijst ${kl}">${regels.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>`;
      const knopKeus = (x) => `<button type="button" class="${k === x ? 'aan' : ''}" data-jm="keus:${x}" aria-pressed="${k === x}">${esc(t(`jh.m.${x}`))}</button>`;
      return `<h2 class="kop-2" id="jv-kop">${esc(t('jh.m.naarZelf'))}</h2>
        <div class="jv-voor-na"><div>${ctx.plaatje(ctx.bron, w, h)}<b>${esc(van)}</b><small>${esc(t('jh.m.nu'))}</small></div><i>›</i><div>${doelPlaat}<b>${esc(t('ht.manier.zelf'))}</b><small>${esc(doelZin)}</small></div></div>
        <div class="jv-paar jm-paar${keuzes.length === 3 ? ' drie' : ''}">${keuzes.map(knopKeus).join('')}</div>
        <div class="jv-twee">
          <div><h4>${esc(t('jh.m.wordtAnders'))}</h4>${lijstje('anders', anders)}</div>
          <div><h4>${esc(t('jh.v.blijft'))}</h4>${lijstje('', blijft)}</div>
        </div>
        ${fout()}
        <div class="jv-voet"><button type="button" class="jv-knop" data-jm="kies"${st.bezig ? ' disabled' : ''}>${esc(t('jh.m.niet'))}</button><button type="button" class="jv-knop hoofd" data-jm="wissel"${st.bezig ? ' disabled' : ''}>${esc(t('ht.bron.wissel'))}</button></div>`;
    }

    const fout = () => (st.fout ? `<p class="jv-fout" role="alert">${esc(st.fout)}</p>` : '');
    function teken() {
      const inhoud = st.stap === 'wissel' ? wissel() : kies();
      scherm.innerHTML = `<div class="kk-dim" data-jm="dicht"></div><section class="kk-venster jv-venster jm-venster" role="dialog" aria-modal="true" aria-labelledby="jv-kop"><button type="button" class="jv-sluit" data-jm="dicht" aria-label="${esc(t('jh.v.sluit'))}">×</button><div class="kk-inhoud">${inhoud}</div></section>`;
    }
    const dicht = () => {
      scherm.remove();
      removeEventListener('keydown', toets);
    };
    const toets = (e) => e.key === 'Escape' && !st.bezig && dicht();

    async function doe(m, opties) {
      st.bezig = true;
      st.fout = null;
      teken();
      try {
        await ctx.kies(m, opties);
        dicht();
      } catch (e) {
        st.bezig = false;
        st.fout = e?.message || t('jh.v.mislukt');
        teken();
      }
    }

    scherm.addEventListener('click', (e) => {
      const el = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-jm]'));
      if (!el || st.bezig) return;
      const [a, v] = (el.dataset.jm ?? '').split(':');
      if (a === 'dicht') return dicht();
      if (a === 'versies') {
        dicht();
        return ctx.openVersies();
      }
      if (a === 'manier') {
        if (v === ctx.manier) return dicht();
        // Naar Zelf tekenen vanaf de kaart: eerst zien wat er verandert, met een kopie of een leeg vel. Van de kaart
        // opent Vorm, waar je de kaart kiest (met eerst wat er bewaard blijft); het Standaardhuis laat de tekening staan.
        if (v !== 'zelf' || ctx.bron === 'zelf') return void doe(v, {});
        Object.assign(st, { stap: 'wissel', fout: null });
      } else if (a === 'keus') st.keus = v;
      else if (a === 'kies') Object.assign(st, { stap: 'kies', fout: null });
      else if (a === 'wissel') return void doe('zelf', { kopie: st.keus === 'kopie', leeg: st.keus === 'leeg' });
      teken();
    });
    teken();
    document.body.append(scherm);
    addEventListener('keydown', toets);
    /** @type {HTMLElement | null} */ (scherm.querySelector('.jv-sluit'))?.focus();
    return { scherm, st };
  }

  global.jehuisManier = { open, knop };
})(window);
