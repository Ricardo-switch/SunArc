/*
 * Je huis, stap 3 (besluit 368, schets Wand-/Tel-Huis-Opnieuw #versies, #zetterug, #proef, #verwijder):
 * de bewaarde versies terugzetten, opnieuw beginnen met een deel van Je huis, de kaart opnieuw proberen en
 * definitief verwijderen. Eén venster met vier stappen; alles gaat naar POST api/huistekening, en na een
 * wijziging laadt de pagina opnieuw. Overal eerst zien wat er verandert.
 */
(function (global) {
  'use strict';

  const t = (k, p) => global.t(k, p);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const BUITEN = 'buiten';

  /** Wanneer, kort: vandaag 14:32, gisteren 21:10, of 26 nov 19:44. */
  function wanneerKort(ms) {
    const d = new Date(ms);
    const loc = global.taal?.locale ?? 'nl-NL';
    const uur = d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' });
    const dag = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const verschil = Math.round((dag(new Date()) - dag(d)) / 86_400_000);
    if (verschil === 0) return t('jh.v.vandaag', { uur });
    if (verschil === 1) return t('jh.v.gisteren', { uur });
    return `${d.toLocaleDateString(loc, { day: 'numeric', month: 'short' })} ${uur}`;
  }

  /** Een klein plaatje van boven uit vakken in meters ([u, v, breed, diep]), de straat onder. */
  function plaatje(vakken, w, h) {
    const lijst = (vakken ?? []).filter((x) => Array.isArray(x) && x.length === 4);
    if (!lijst.length) return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><rect x="8" y="8" width="${w - 16}" height="${h - 16}" rx="6" fill="none" stroke="rgb(255 255 255 / 0.25)" stroke-dasharray="4 4"/></svg>`;
    const u0 = Math.min(...lijst.map((x) => x[0]));
    const v0 = Math.min(...lijst.map((x) => x[1]));
    const u1 = Math.max(...lijst.map((x) => x[0] + x[2]));
    const v1 = Math.max(...lijst.map((x) => x[1] + x[3]));
    const s = Math.min((w - 12) / Math.max(1, u1 - u0), (h - 12) / Math.max(1, v1 - v0));
    const ox = (w - (u1 - u0) * s) / 2;
    const oy = (h - (v1 - v0) * s) / 2;
    const rect = (x) => `<rect x="${(ox + (x[0] - u0) * s).toFixed(1)}" y="${(oy + (v1 - x[1] - x[3]) * s).toFixed(1)}" width="${(x[2] * s).toFixed(1)}" height="${(x[3] * s).toFixed(1)}" fill="rgb(111 211 255 / 0.18)" stroke="#eef3f7" stroke-width="1.2"/>`;
    return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${lijst.map(rect).join('')}</svg>`;
  }

  /** Hoeveel er nu getekend is, per etage of alles. */
  function telNu(d, etage) {
    const opEtage = (e) => etage == null ? e !== BUITEN : e === etage;
    const getekend = (l) => (l ?? []).filter((r) => (r.vakken ?? []).length > 0).length;
    const tek = d.tekening ?? {};
    const ruimtes = Object.entries(tek).filter(([e]) => opEtage(e)).reduce((s, [, l]) => s + getekend(l), 0);
    const openingen = Object.entries(d.openingen ?? {}).filter(([e]) => opEtage(e)).reduce((s, [, l]) => s + (l?.length ?? 0), 0);
    const plekken = Object.values(d.plekken ?? {}).filter((p) => opEtage(p.etage)).length;
    return { ruimtes, openingen, plekken, buiten: getekend(tek[BUITEN]) };
  }

  const meer = (n, een, veel) => t(n === 1 ? een : veel, { n });

  function open(ctx) {
    const { d } = ctx;
    const st = { stap: 'lijst', versie: 0, wis: 'alles', bezig: false, fout: null, proef: null, kaart: null, neem: new Set(), zeker: false };
    const beneden = ctx.beneden;
    const scherm = document.createElement('div');
    scherm.className = 'kk-scherm jv-scherm';
    const versies = d.versies ?? [];
    const erf = !!d.buiten;
    const etageNaam = (d.etages ?? []).find((e) => e.id === ctx.etage)?.naam ?? '';

    const knop = (tekst, doe, soort = '') => `<button type="button" class="jv-knop${soort ? ` ${soort}` : ''}" data-jv="${doe}"${st.bezig ? ' disabled' : ''}>${esc(tekst)}</button>`;
    const lijstje = (kl, regels) => `<ul class="jv-lijst ${kl}">${regels.map((r) => `<li>${r}</li>`).join('')}</ul>`;
    const fout = () => (st.fout ? `<p class="jv-fout" role="alert">${esc(st.fout)}</p>` : '');

    function lijst() {
      const v = versies[st.versie];
      const keuzes = [
        ...(ctx.etage && ctx.etage !== BUITEN ? [['etage', t('jh.v.wis.etage', { naam: etageNaam })]] : []),
        ...(erf ? [['erf', t('jh.v.wis.erf')]] : []),
        ...(d.proefKan ? [['vorm', t('jh.v.wis.vorm')]] : []),
        ['alles', t('jh.v.wis.alles')],
      ];
      if (!keuzes.some(([id]) => id === st.wis)) st.wis = 'alles';
      const nuE = st.wis === 'etage' ? telNu(d, ctx.etage) : null;
      const nuA = telNu(d, null);
      const nuB = telNu(d, BUITEN);
      const weg = {
        etage: nuE ? [meer(nuE.ruimtes, 'jh.v.ruimte1', 'jh.v.ruimtes'), meer(nuE.openingen, 'jh.v.opening1', 'jh.v.openingen'), meer(nuE.plekken, 'jh.v.plek1', 'jh.v.plekken')] : [],
        erf: [meer(nuB.ruimtes, 'jh.v.buiten1', 'jh.v.buitenN'), meer(nuB.plekken, 'jh.v.plek1', 'jh.v.plekken')],
        vorm: [t('jh.v.weg.vorm'), t('jh.v.weg.vormPast')],
        alles: [meer(nuA.ruimtes, 'jh.v.ruimte1', 'jh.v.ruimtes'), meer(nuB.ruimtes, 'jh.v.buiten1', 'jh.v.buitenN'), meer(nuA.openingen + nuB.openingen, 'jh.v.opening1', 'jh.v.openingen'), meer(nuA.plekken + nuB.plekken, 'jh.v.plek1', 'jh.v.plekken')],
      }[st.wis];
      return `<h2 class="kop-2" id="jv-kop">${esc(t('jh.v.kop'))}</h2>
        ${d.proefKan ? `<button type="button" class="jv-rij" data-jv="proef"><span class="jv-ik">${global.iconen?.svg?.('kaarten') ?? ''}</span><span><b>${esc(t('jh.v.proef'))}</b><small>${esc(t('jh.v.proefZin'))}</small></span><em>›</em></button>` : ''}
        <p class="jv-lead">${esc(t('jh.v.lead'))}</p>
        ${versies.length
          ? `<div class="jv-versies">${versies.map((x, i) => `<button type="button" class="jv-versie${i === st.versie ? ' aan' : ''}" data-jv="versie:${i}" aria-pressed="${i === st.versie}"><span class="jv-plaat">${plaatje(x.plaatje, 110, 60)}</span><b>${esc(wanneerKort(x.wanneer))}</b><span>${esc(t(`jh.v.waarom.${x.waarom}`))}</span><small>${esc(t('jh.v.telt', { r: x.ruimtes, b: x.buiten }))}</small></button>`).join('')}</div>
             <div class="jv-voet-r">${knop(t('jh.v.zetTerugOp', { wanneer: wanneerKort(v.wanneer) }), 'terug', 'hoofd')}</div>`
          : `<p class="jv-leeg">${esc(t('jh.v.geen'))}</p>`}
        <h3>${esc(t('jh.v.opnieuwKop'))}</h3>
        <div class="jv-wat" role="group">${keuzes.map(([id, n]) => `<button type="button" class="${st.wis === id ? 'aan' : ''}" data-jv="wis:${id}" aria-pressed="${st.wis === id}">${esc(n)}</button>`).join('')}</div>
        <div class="jv-twee">
          <div><h4>${esc(t('jh.v.gaatWeg'))}</h4>${lijstje('weg', weg.map(esc))}</div>
          <div><h4>${esc(t('jh.v.blijft'))}</h4>${lijstje('', [esc(t('jh.v.blijft1')), esc(t('jh.v.blijft2'))])}</div>
        </div>
        <p class="jv-klein">${esc(t('jh.v.eerstVersie'))}</p>
        ${fout()}
        <div class="jv-voet"><button type="button" class="jv-link" data-jv="weg">${esc(t('jh.v.verwijder'))}</button>${knop(t('jh.v.annuleer'), 'dicht')}${knop(t('jh.v.opnieuw'), 'opnieuw', 'rood')}</div>`;
    }

    function terug() {
      const v = versies[st.versie];
      const nuA = telNu(d, null);
      const nuB = telNu(d, BUITEN);
      return `<h2 class="kop-2" id="jv-kop">${esc(t('jh.v.terugKop', { wanneer: wanneerKort(v.wanneer) }))}</h2>
        <div class="jv-voor-na"><div>${plaatje((d.tekening?.[beneden] ?? []).flatMap((r) => r.vakken ?? []), 140, 80)}<b>${esc(t('jh.v.nu'))}</b><small>${esc(t('jh.v.telt', { r: nuA.ruimtes, b: nuB.ruimtes }))}</small></div><i>›</i><div>${plaatje(v.plaatje, 140, 80)}<b>${esc(wanneerKort(v.wanneer))}</b><small>${esc(t(`jh.v.waarom.${v.waarom}`))}</small></div></div>
        <div class="jv-twee">
          <div><h4>${esc(t('jh.v.komtTerug'))}</h4>${lijstje('anders', [esc(t('jh.v.komtTerug1', { r: v.ruimtes, b: v.buiten })), esc(t('jh.v.komtTerug2'))])}</div>
          <div><h4>${esc(t('jh.v.bewaard'))}</h4>${lijstje('', [esc(t('jh.v.bewaard1')), esc(t('jh.v.blijft2'))])}</div>
        </div>
        ${fout()}
        <div class="jv-voet">${knop(t('jh.v.naarLijst'), 'lijst')}${knop(t('jh.v.zetTerug'), 'zetTerug', 'hoofd')}</div>`;
    }

    function proef() {
      if (st.bezig && !st.proef) return `<h2 class="kop-2" id="jv-kop">${esc(t('jh.v.proef'))}</h2><p class="jv-lead jv-bezig" role="status">${esc(t('jh.v.proefBezig'))}</p>`;
      if (!st.proef) {
        return `<h2 class="kop-2" id="jv-kop">${esc(t('jh.v.proef'))}</h2>
          <p class="jv-lead">${esc(t('jh.v.proefGeen', { kaart: t(`ht.bron.${st.kaart?.bron ?? 'bag3d'}`) }))}</p>
          ${fout()}
          <div class="jv-voet">${knop(t('jh.v.naarLijst'), 'lijst')}${knop(t('ht.straat.opnieuw'), 'proef', 'hoofd')}</div>`;
      }
      const lijstV = st.proef.verschillen;
      const naam = (v) => global.htVloer.blokNaam({ soort: v.soort, id: v.blok });
      const Naam = (s) => s.charAt(0).toUpperCase() + s.slice(1);
      const getal = (n) => n.toLocaleString(global.taal?.locale ?? 'nl-NL', { maximumFractionDigits: 1 });
      const maat = (x) => (x ? (x.length === 2 ? `${getal(x[0])} × ${getal(x[1])} m` : `${getal(x[0])} m`) : '');
      const regel = (v) => {
        const wat = v.wat === 'erbij' ? t('jh.v.vErbij', { naam: Naam(naam(v)) }) : v.wat === 'weg' ? t('jh.v.vWeg', { naam: Naam(naam(v)) }) : Naam(naam(v));
        const zin = v.wat === 'erbij' ? t('jh.v.vErbijZin', { proef: maat(v.proef) }) : v.wat === 'weg' ? t('jh.v.vWegZin', { nu: maat(v.nu) }) : t(v.wat === 'maat' ? 'jh.v.vMaat' : 'jh.v.vHoogte', { nu: maat(v.nu), proef: maat(v.proef) });
        const aan = st.neem.has(v.id);
        return `<div class="jv-verschil"><span><b>${esc(wat)}</b><small>${esc(zin)}</small></span><span class="jv-paar"><button type="button" class="${!aan ? 'aan' : ''}" data-jv="neem:nee:${esc(v.id)}" aria-pressed="${!aan}">${esc(t('jh.v.houden'))}</button><button type="button" class="${aan ? 'aan' : ''}" data-jv="neem:ja:${esc(v.id)}" aria-pressed="${aan}">${esc(t('jh.v.overnemen'))}</button></span></div>`;
      };
      const n = st.neem.size;
      return `<h2 class="kop-2" id="jv-kop">${esc(t('jh.v.proef'))}</h2>
        <p class="jv-lead">${esc(t('jh.v.proefLead'))}</p>
        ${lijstV.length ? `<h3>${esc(t('jh.v.anders'))}</h3><div class="jv-verschillen">${lijstV.map(regel).join('')}</div>` : `<p class="jv-leeg">${esc(t('jh.v.proefZelfde'))}</p>`}
        ${lijstje('', [esc(t('jh.v.proefBlijft'))])}
        <p class="jv-klein">${esc(t('jh.v.proefEerst'))}</p>
        ${fout()}
        <div class="jv-voet jv-drie">${knop(t('jh.v.alles'), 'proefWeg')}${lijstV.length ? `<button type="button" class="jv-knop" data-jv="proefNeem"${n && !st.bezig ? '' : ' disabled'}>${esc(n ? t('jh.v.neemN', { n }) : t('jh.v.kiesNeem'))}</button>${knop(t('jh.v.gebruik'), 'proefAlles', 'hoofd')}` : ''}</div>`;
    }

    function weg() {
      const nuA = telNu(d, null);
      const nuB = telNu(d, BUITEN);
      return `<h2 class="kop-2" id="jv-kop">${esc(t('jh.v.wegKop'))}</h2>
        <div class="jv-twee">
          <div><h4>${esc(t('jh.v.wegVoorgoed'))}</h4>${lijstje('weg', [esc(t('jh.v.weg1', { r: nuA.ruimtes, b: nuB.ruimtes, o: nuA.openingen + nuB.openingen, p: nuA.plekken + nuB.plekken })), esc(t('jh.v.weg2', { n: versies.length })), esc(t('jh.v.weg3'))])}</div>
          <div><h4>${esc(t('jh.v.blijft'))}</h4>${lijstje('', [esc(t('jh.v.wegBlijft1')), esc(t('jh.v.wegBlijft2'))])}</div>
        </div>
        <p class="jv-klein">${esc(t('jh.v.wegNoot'))}</p>
        ${fout()}
        <div class="jv-voet">${knop(t('jh.v.annuleer'), 'lijst')}${knop(st.zeker ? t('jh.v.wegZeker') : t('jh.v.verwijder'), st.zeker ? 'verwijder' : 'zeker', 'rood')}</div>`;
    }

    function teken() {
      const inhoud = { lijst, terug, proef, weg }[st.stap]();
      scherm.innerHTML = `<div class="kk-dim" data-jv="dicht"></div><section class="kk-venster jv-venster" role="dialog" aria-modal="true" aria-labelledby="jv-kop"><button type="button" class="jv-sluit" data-jv="dicht" aria-label="${esc(t('jh.v.sluit'))}">×</button><div class="kk-inhoud">${inhoud}</div></section>`;
    }
    const dicht = () => {
      scherm.remove();
      removeEventListener('keydown', toets);
    };
    const toets = (e) => e.key === 'Escape' && !st.bezig && dicht();

    async function stuur(body) {
      st.bezig = true;
      st.fout = null;
      teken();
      try {
        const r = await ctx.stuur(body);
        st.bezig = false;
        return r;
      } catch (e) {
        st.bezig = false;
        st.fout = e?.message || t('jh.v.mislukt');
        teken();
        return null;
      }
    }
    async function enHerlaad(body) {
      const r = await stuur(body);
      if (r?.herladen) ctx.herlaad();
      else if (r) dicht();
    }

    scherm.addEventListener('click', async (e) => {
      const el = e.target.closest('[data-jv]');
      if (!el || st.bezig) return;
      const [a, v, ...rest] = el.dataset.jv.split(':');
      if (a === 'dicht') return dicht();
      if (a === 'versie') st.versie = +v;
      else if (a === 'wis') st.wis = v;
      else if (a === 'lijst') Object.assign(st, { stap: 'lijst', fout: null, zeker: false });
      else if (a === 'terug') Object.assign(st, { stap: 'terug', fout: null });
      else if (a === 'weg') Object.assign(st, { stap: 'weg', fout: null, zeker: false });
      else if (a === 'zeker') st.zeker = true;
      else if (a === 'zetTerug') return enHerlaad({ zetTerug: versies[st.versie].wanneer });
      else if (a === 'opnieuw') return enHerlaad({ opnieuw: st.wis === 'etage' ? `etage:${ctx.etage}` : st.wis });
      else if (a === 'verwijder') return enHerlaad({ verwijder: true });
      else if (a === 'neem') {
        // `neem:ja:<id>`: het id van een verschil heeft zelf een dubbele punt (hoofd:maat).
        const id = rest.join(':');
        if (v === 'ja') st.neem.add(id);
        else st.neem.delete(id);
      } else if (a === 'proef') {
        Object.assign(st, { stap: 'proef', proef: null, neem: new Set() });
        const r = await stuur({ proef: 'maak' });
        if (r) Object.assign(st, { proef: r.proef, kaart: r.kaart });
      } else if (a === 'proefWeg') {
        await stuur({ proef: 'weg' });
        return dicht();
      } else if (a === 'proefNeem') return enHerlaad({ proef: { neem: [...st.neem] } });
      else if (a === 'proefAlles') return enHerlaad({ proef: 'alles' });
      teken();
    });
    teken();
    document.body.append(scherm);
    addEventListener('keydown', toets);
    scherm.querySelector('.jv-sluit')?.focus();
    return { scherm, st };
  }

  global.jehuisVersies = { open, wanneerKort, plaatje };
})(window);
