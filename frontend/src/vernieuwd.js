/*
 * SunArc is vernieuwd (besluit 396, kwaliteitsronde 3 blok 9; schets design/app2/Wand-Vernieuwd.html en
 * Tel-Vernieuwd.html). Eén keer, over de pagina, voor wie de app het laatst op 0.178.2 (of ouder) zag: de eerste
 * main na de wintertest. Bladzijden om door te vegen, op de wand en de telefoon hetzelfde (niet dubbel):
 *
 * 1. SunArc is vernieuwd, met de getallen sinds 0.178.2 (de dienst telt ze uit nieuw.json).
 * 2. Dit werd veel beter: de acht grootste verbeteringen, de rest als één punt.
 * 2b. Jouw meldingen: wat er gebeurde met wat je meldde, alleen als er iets is (zoals in de lijst van Wat is er nieuw).
 * 3. Nog één ding: de koppeling bijwerken, alleen als dat nodig is (koppelen.js, rapport 3 blok 2c).
 * 4. Alles staat er nog: Doe de rondleiding, Ga verder of Loop het inrichten door. Iedereen krijgt de rondleiding op
 *    de main opnieuw; hier kies je hem, en wie het blad overslaat, krijgt hem de keer daarna.
 *
 * Regelen per kamer na de winter (de schets heeft hem) komt er pas bij in stap B, met de dienst die het kan.
 *
 * basis-meldingen.js laadt dit bestand pas als het blad moet komen, zoals melden.js.
 */
(function (global) {
  'use strict';

  const app = global.app;
  const esc = (s) => app.esc(String(s ?? ''));
  const t = (k, p) => global.taal.t(k, p);
  const tel = () => document.documentElement.classList.contains('tel-stand');
  /* koppelen.js (een const in een gewoon script, dus geen eigenschap van window); basis-meldingen laadt het mee. */
  const kpl = () => (typeof koppelen === 'undefined' ? null : koppelen);

  const ICOON = {
    oog: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    pijl: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    lijst: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/>',
    huis: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    thuis: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 15h10M7 11h6"/>',
    klimaat: '<path d="M10 14V5a2 2 0 1 1 4 0v9a4 4 0 1 1-4 0z"/><path d="M12 9v6"/>',
    energie: '<path d="M13 3 5 14h6l-1 7 8-11h-6l1-7z"/>',
    apparaten: '<rect x="3" y="7" width="8" height="13" rx="2"/><circle cx="7" cy="15" r="2"/><path d="M15 4h3l1 4h-5z"/><path d="M16.5 8v5"/><path d="M14 20h5"/>',
    zoek: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    stem: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/>',
    snel: '<path d="M4 15a8 8 0 1 1 16 0"/><path d="m12 15 4-5"/><circle cx="12" cy="15" r="1.4"/>',
    plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  };
  const svg = (naam) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICOON[naam]}</svg>`;

  /** De acht grootste verbeteringen sinds 0.178.2 (uit nieuw.json, 0.179.0 en later), in deze volgorde. */
  const BETER = ['huis', 'thuis', 'klimaat', 'energie', 'apparaten', 'zoek', 'stem', 'snel'];
  /** Wat er na het blad kan; de rondleiding staat voorop. */
  const KEUZES = [['rondleiding', 'oog'], ['verder', 'pijl'], ['inrichten', 'lijst']];
  /** De stappen van Inrichten die er sinds 0.178.2 bij kwamen. */
  const STAPPEN = ['huis', 'koppelen', 'stem'];
  const NODIG = ['bezig', 'bijwerken', 'toevoegen', 'overzetten', 'fout'];

  const STIJL = `
    .vn-laag { position: fixed; inset: 0; z-index: 90; display: grid; place-items: center; background: rgb(var(--nacht) / 0.72); backdrop-filter: blur(14px) saturate(0.9); -webkit-backdrop-filter: blur(14px) saturate(0.9); animation: vn-op 0.35s ease; font-family: var(--romp); color: var(--tekst); }
    @keyframes vn-op { from { opacity: 0; } }
    .vn-blad { position: relative; display: grid; width: min(1120px, calc(100vw - 64px)); height: min(660px, calc(100vh - 48px)); grid-template-columns: minmax(0, 600px) minmax(0, 1fr); border-radius: 28px; background: linear-gradient(160deg, rgb(var(--wit) / 0.09), rgb(var(--wit) / 0.035)), rgb(var(--nacht) / 0.6); border: 1px solid rgb(var(--wit) / 0.12); box-shadow: 0 40px 120px rgb(0 0 0 / 0.55), inset 0 1px 0 rgb(var(--wit) / 0.08); overflow: hidden; animation: vn-in 0.45s cubic-bezier(.2,.8,.2,1); }
    .vn-blad.van-rechts { animation-name: vn-rechts; }
    .vn-blad.van-links { animation-name: vn-links; }
    @keyframes vn-in { from { opacity: 0; transform: translateY(16px) scale(0.98); } }
    @keyframes vn-rechts { from { opacity: 0; transform: translateX(40px); } }
    @keyframes vn-links { from { opacity: 0; transform: translateX(-40px); } }
    .vn-blad.vn-vol { grid-template-columns: minmax(0, 1fr); }
    .vn-tekst { display: flex; flex-direction: column; min-width: 0; min-height: 0; padding: 52px 52px 40px 44px; }
    .vn-vol .vn-tekst { padding: 48px 56px 40px; }
    .vn-smal .vn-tekst { width: 100%; max-width: 820px; margin: 0 auto; }
    .vn-kicker { font: 700 12.5px var(--romp); letter-spacing: 0.12em; text-transform: uppercase; color: var(--zon); }
    .vn-kop { margin: 10px 0 0; font: 700 44px/1.05 var(--kop); letter-spacing: -0.02em; }
    .vn-held .vn-kop { font-size: 62px; }
    .vn-kop em { font-style: normal; background: linear-gradient(90deg, #f7b548, #ff7a4d 50%, #8f86ff); -webkit-background-clip: text; background-clip: text; color: transparent; }
    .vn-zin { margin: 14px 0 0; font: 500 17px/1.5 var(--romp); color: var(--zacht); }
    .vn-cijfers { display: flex; gap: 12px; margin-top: 26px; }
    .vn-cijfers span { display: grid; gap: 2px; padding: 14px 18px; min-width: 92px; border-radius: 18px; background: rgb(var(--wit) / 0.06); border: 1px solid var(--glas-rand); font: 600 13px var(--romp); color: var(--zacht); }
    .vn-cijfers b { font: 700 32px/1 var(--kop); color: var(--tekst); }
    .vn-cijfers span:nth-child(1) b { color: var(--zon); }
    .vn-cijfers span:nth-child(2) b { color: var(--mint); }
    .vn-cijfers span:nth-child(3) b { color: var(--ijs); }
    .vn-onder { margin-top: auto; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-top: 22px; }
    .vn-stippen { display: flex; gap: 6px; }
    .vn-stippen i { width: 7px; height: 7px; border-radius: 4px; background: rgb(var(--wit) / 0.22); }
    .vn-stippen i.nu { width: 22px; background: var(--tekst); }
    .vn-knoppen { display: flex; gap: 10px; }
    .vn-knoppen button { height: 48px; padding: 0 22px; border-radius: 16px; font: 700 15.5px var(--romp); cursor: pointer; white-space: nowrap; }
    .vn-licht { border: 1px solid var(--glas-rand); background: rgb(var(--wit) / 0.05); color: var(--tekst); }
    .vn-hoofd { border: 0; background: var(--accent); color: var(--op-accent); box-shadow: 0 8px 24px rgb(var(--ijs-k) / 0.25); }
    .vn-laag button:focus-visible { outline: 3px solid var(--tekst); outline-offset: 3px; }
    .vn-beeld { position: relative; display: grid; place-items: center; overflow: hidden; padding: 40px 0 40px 40px; }
    .vn-beeld::before { content: ''; position: absolute; width: 70%; aspect-ratio: 1; border-radius: 50%; filter: blur(60px); opacity: 0.35; background: var(--zon); }
    .vn-lijst { position: relative; width: min(600px, 100%); aspect-ratio: 16 / 10; border-radius: 18px; overflow: hidden; border: 1px solid rgb(var(--wit) / 0.16); box-shadow: 0 30px 70px rgb(0 0 0 / 0.5), 0 0 0 8px rgb(var(--wit) / 0.03); transform: perspective(1400px) rotateY(12deg) rotateX(3deg) translateX(10px); }
    .vn-lijst img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: top left; }
    .vn-tegels { list-style: none; margin: 24px 0 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
    .vn-tegel { display: grid; grid-template-columns: 34px minmax(0, 1fr); grid-template-rows: auto 1fr; column-gap: 11px; row-gap: 9px; align-items: center; padding: 15px 16px; border-radius: 18px; background: rgb(var(--nacht) / 0.5); border: 1px solid var(--glas-rand); }
    .vn-ic { width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; background: rgb(var(--wit) / 0.06); color: var(--mint); }
    .vn-ic svg { width: 20px; height: 20px; }
    .vn-tegel .vn-ic { width: 34px; height: 34px; border-radius: 11px; }
    .vn-tegel b { font: 700 15.5px/1.2 var(--romp); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .vn-tegel small { grid-column: 1 / -1; align-self: start; font: 500 13.5px/1.42 var(--romp); color: var(--zacht); }
    .vn-tegel.vn-rest { grid-column: 1 / -1; grid-template-rows: auto auto; background: rgb(var(--zon-k) / 0.08); border-color: rgb(var(--zon-k) / 0.35); }
    .vn-tegel.vn-rest small { grid-column: 2; }
    .vn-tegel:nth-child(1) .vn-ic, .vn-tegel:nth-child(7) .vn-ic { color: var(--violet); }
    .vn-tegel:nth-child(2) .vn-ic, .vn-tegel:nth-child(4) .vn-ic, .vn-tegel.vn-rest .vn-ic { color: var(--zon); }
    .vn-tegel:nth-child(3) .vn-ic { color: var(--gloed); }
    .vn-tegel:nth-child(5) .vn-ic, .vn-tegel:nth-child(8) .vn-ic { color: var(--ijs); }
    .vn-keuzes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: 24px; }
    .vn-keuze { display: grid; grid-template-columns: 38px minmax(0, 1fr); gap: 12px; align-items: start; padding: 18px; border-radius: 20px; border: 1px solid var(--glas-rand); background: rgb(var(--nacht) / 0.55); color: var(--tekst); text-align: left; font: inherit; cursor: pointer; }
    .vn-keuze.aan { border-color: rgb(var(--zon-k) / 0.6); background: rgb(var(--zon-k) / 0.1); }
    .vn-keuze b { display: block; font: 700 17px var(--romp); }
    .vn-keuze small { display: block; margin-top: 4px; font: 500 13.5px/1.4 var(--romp); color: var(--zacht); }
    .vn-stappen { list-style: none; margin: 18px 0 0; padding: 14px 16px; border-radius: 16px; background: rgb(var(--nacht) / 0.35); display: grid; gap: 8px; }
    .vn-stappen li { display: flex; justify-content: space-between; gap: 12px; font: 600 14.5px var(--romp); }
    .vn-stappen small { color: var(--gedempt); font: 500 13px var(--romp); text-align: right; }
    .vn-klein { margin: 14px 0 0; font: 500 13px var(--romp); color: var(--gedempt); }
    .vn-koppel { margin-top: 20px; }
    .vn-melden { margin-top: 18px; }
    .vn-melden .soort .label { display: inline-flex; height: 22px; padding: 0 9px; border-radius: 999px; align-items: center; font-size: 12px; font-weight: 700; color: var(--mint-t); background: rgb(var(--mint-k) / 0.12); }
    .vn-melden ul { margin: 10px 0 0; padding-left: 18px; display: flex; flex-direction: column; gap: 8px; font-size: 15px; line-height: 1.45; color: var(--zacht); }
    html.tel-stand .vn-laag { place-items: stretch; background: rgb(var(--nacht)); }
    html.tel-stand .vn-blad { width: 100%; height: 100%; border-radius: 0; border: 0; grid-template-columns: minmax(0, 1fr); grid-template-rows: 300px minmax(0, 1fr); }
    html.tel-stand .vn-blad.vn-vol { grid-template-rows: minmax(0, 1fr); }
    html.tel-stand .vn-tekst, html.tel-stand .vn-vol .vn-tekst { padding: 22px 22px calc(22px + env(safe-area-inset-bottom)); overflow-y: auto; }
    html.tel-stand .vn-held .vn-tekst { padding-top: 6px; }
    html.tel-stand .vn-beeld { padding: 36px 22px 10px; }
    html.tel-stand .vn-lijst { width: 180px; aspect-ratio: 390 / 600; border-radius: 22px; transform: perspective(900px) rotateX(6deg); }
    html.tel-stand .vn-kop { font-size: 30px; }
    html.tel-stand .vn-held .vn-kop { font-size: 42px; }
    html.tel-stand .vn-zin { font-size: 15.5px; margin-top: 10px; }
    html.tel-stand .vn-cijfers { margin-top: 18px; gap: 8px; }
    html.tel-stand .vn-cijfers span { min-width: 0; flex: 1; padding: 12px; }
    html.tel-stand .vn-cijfers b { font-size: 26px; }
    html.tel-stand .vn-onder { flex-direction: column; align-items: stretch; gap: 14px; }
    html.tel-stand .vn-stippen { justify-content: center; }
    html.tel-stand .vn-knoppen button { flex: 1; padding: 0 12px; }
    html.tel-stand .vn-tegels { grid-template-columns: 1fr 1fr; gap: 7px; margin-top: 14px; }
    html.tel-stand .vn-tegel { grid-template-columns: 24px minmax(0, 1fr); column-gap: 7px; row-gap: 5px; padding: 10px 11px; border-radius: 14px; }
    html.tel-stand .vn-tegel .vn-ic { width: 24px; height: 24px; border-radius: 8px; background: none; }
    html.tel-stand .vn-tegel b { font-size: 13.5px; white-space: normal; overflow: visible; }
    html.tel-stand .vn-tegel small { font-size: 12px; line-height: 1.34; }
    html.tel-stand .vn-tegel.vn-rest small { grid-column: 1 / -1; }
    html.tel-stand .vn-keuzes { grid-template-columns: 1fr; gap: 9px; margin-top: 16px; }
    html.tel-stand .vn-keuze { padding: 13px 14px; }
    html.tel-stand .vn-stappen li { flex-direction: column; gap: 0; }
    html.tel-stand .vn-stappen small { text-align: left; }
    @media (prefers-reduced-motion: reduce) { .vn-laag, .vn-blad { animation: none; } }
  `;

  /** Een kop met het laatste deel in kleur: in de tekst tussen `**`. */
  const kop = (sleutel, p) => esc(t(sleutel, p)).replace(/\*\*(.+?)\*\*/, '<em>$1</em>');

  /**
   * Opent het blad. `v` is het antwoord van api/versie (met `vernieuwd`, de telling sinds 0.178.2); `koppeling`
   * het antwoord van api/integratie of null;
   * `eigen` de uitkomsten van je eigen meldingen als HTML (basis-meldingen.js), of leeg.
   */
  function open(v, koppeling = null, eigen = '') {
    if (document.querySelector('[data-vernieuwd]')) return;
    if (!document.getElementById('vn-stijl')) {
      const st = document.createElement('style');
      st.id = 'vn-stijl';
      st.textContent = STIJL;
      document.head.append(st);
    }
    const telling = v.vernieuwd;
    const kp = koppeling && kpl() && NODIG.includes(kpl().stand(koppeling)) ? koppeling : null;
    let integratie = kp;
    const BLADEN = ['start', 'beter', ...(eigen ? ['meldingen'] : []), ...(kp ? ['koppeling'] : []), 'verder'];
    let nu = 0;
    let keuze = 'rondleiding';

    const laag = document.createElement('div');
    laag.className = 'vn-laag';
    laag.dataset.vernieuwd = '';
    laag.setAttribute('role', 'dialog');
    laag.setAttribute('aria-modal', 'true');
    laag.setAttribute('aria-label', t('vn.label'));
    document.body.append(laag);
    const vorigeFocus = document.activeElement;

    const inhoud = {
      start: () => ({
        soort: 'held',
        beeld: `<div class="vn-beeld"><div class="vn-lijst"><img src="vernieuwd-${tel() ? 'tel' : 'wand'}.webp" alt=""></div></div>`,
        tekst: `<span class="vn-kicker">${esc(t('vn.start.kicker'))}</span><h1 class="vn-kop">${kop('vn.start.kop')}</h1><p class="vn-zin">${esc(t('vn.start.zin'))}</p>
          <div class="vn-cijfers" data-vn-cijfers><span><b>${global.taal.getal(telling.versies, 0)}</b>${esc(t('vn.cijfer.versies'))}</span><span><b>${global.taal.getal(telling.nieuwOfBeter, 0)}</b>${esc(t('vn.cijfer.beter'))}</span><span><b>${global.taal.getal(telling.opgelost, 0)}</b>${esc(t('vn.cijfer.opgelost'))}</span></div>`,
      }),
      beter: () => {
        const tegel = (ic, k, z, rest = false) => `<li class="vn-tegel${rest ? ' vn-rest' : ''}"><span class="vn-ic">${svg(ic)}</span><b>${esc(k)}</b><small>${esc(z)}</small></li>`;
        return {
          soort: 'vol',
          tekst: `<span class="vn-kicker">${esc(t('vn.beter.kicker', { versie: telling.sinds }))}</span><h1 class="vn-kop">${kop('vn.beter.kop')}</h1>
            <ul class="vn-tegels" data-vn-tegels>${BETER.map((id) => tegel(id, t(`vn.t.${id}.kop`), t(`vn.t.${id}.zin`))).join('')}${tegel('plus', t('vn.rest.kop'), t('vn.rest.zin', { beter: global.taal.getal(telling.nieuwOfBeter, 0), opgelost: global.taal.getal(telling.opgelost, 0) }), true)}</ul>`,
        };
      },
      meldingen: () => ({
        soort: 'vol smal',
        tekst: `<span class="vn-kicker">${esc(t('vn.mld.kicker'))}</span><h1 class="vn-kop">${kop('vn.mld.kop')}</h1><div class="vn-melden">${eigen}</div>`,
      }),
      koppeling: () => ({
        soort: 'vol smal',
        tekst: `<span class="vn-kicker">${esc(t('vn.kp.kicker'))}</span><h1 class="vn-kop">${esc(kpl().kop(integratie))}</h1><p class="vn-zin">${esc(t('vn.kp.zin'))}</p><div class="vn-koppel" data-vn-koppel>${kpl().inhoud(integratie)}</div>`,
      }),
      verder: () => ({
        soort: 'vol smal',
        tekst: `<span class="vn-kicker">${esc(t('vn.verder.kicker'))}</span><h1 class="vn-kop">${kop('vn.verder.kop')}</h1><p class="vn-zin">${esc(t('vn.verder.zin'))}</p>
          <div class="vn-keuzes" role="radiogroup" aria-label="${esc(t('vn.verder.hoe'))}">${KEUZES.map(([id, ic]) => `<button type="button" class="vn-keuze${keuze === id ? ' aan' : ''}" role="radio" aria-checked="${keuze === id}" data-vn-keuze="${id}"><span class="vn-ic">${svg(ic)}</span><span><b>${esc(t(`vn.k.${id}.kop`))}</b><small>${esc(t(`vn.k.${id}.zin`))}</small></span></button>`).join('')}</div>
          <ul class="vn-stappen">${STAPPEN.map((id) => `<li><b>${esc(t(`vn.stap.${id}.kop`))}</b><small>${esc(t(`vn.stap.${id}.zin`))}</small></li>`).join('')}</ul>
          <p class="vn-klein">${esc(t('vn.verder.opnieuw'))}</p>`,
      }),
    };

    function knoppen(id, i) {
      const laatste = i === BLADEN.length - 1;
      const eerst = i === 0 ? `<button type="button" class="vn-licht" data-vn-sluit>${esc(t('vn.slaOver'))}</button>` : `<button type="button" class="vn-licht" data-vn-vorige>${esc(t('vn.vorige'))}</button>`;
      const verder = laatste && id === 'verder' ? t(`vn.k.${keuze}.knop`) : t(i === 0 ? 'vn.laatZien' : 'inr.volgende');
      return `${eerst}<button type="button" class="vn-hoofd" data-vn-volgende>${esc(verder)}</button>`;
    }

    function teken(richting = 0) {
      const id = BLADEN[nu];
      const b = inhoud[id]();
      const stippen = `<div class="vn-stippen" aria-hidden="true">${BLADEN.map((_, n) => `<i class="${n === nu ? 'nu' : ''}"></i>`).join('')}</div>`;
      laag.innerHTML = `<article class="vn-blad ${b.soort.split(' ').map((s) => `vn-${s}`).join(' ')}${richting ? (richting > 0 ? ' van-rechts' : ' van-links') : ''}" data-vn-blad="${id}" aria-roledescription="${esc(t('vn.bladzijde'))}" aria-label="${esc(t('vandaag.vanDe', { nr: nu + 1, van: BLADEN.length }))}">
        ${b.beeld ?? ''}<div class="vn-tekst">${b.tekst}<div class="vn-onder">${stippen}<div class="vn-knoppen">${knoppen(id, nu)}</div></div></div></article>`;
      laag.querySelector('.vn-hoofd')?.focus({ preventScroll: true });
      if (id === 'koppeling') kpl().volg(integratie, (n) => { integratie = n; if (BLADEN[nu] === 'koppeling') teken(); });
    }

    const ga = (n) => {
      const naar = Math.max(0, Math.min(BLADEN.length - 1, n));
      if (naar === nu) return;
      const r = naar - nu;
      nu = naar;
      teken(r);
    };

    function dicht() {
      laag.remove();
      removeEventListener('keydown', toets);
      vorigeFocus?.focus?.({ preventScroll: true });
    }

    /** Na het blad: de rondleiding, Inrichten of verder. Wie verder gaat of gaat inrichten, krijgt de rondleiding niet meer vanzelf. */
    function naKeuze() {
      dicht();
      if (keuze === 'rondleiding') {
        if (global.rondleiding && /thuis\.html$/.test(location.pathname)) global.rondleiding.start();
        else location.href = 'thuis.html#rondleiding';
        return;
      }
      try {
        localStorage.setItem('sc-rondleiding-gezien', '2');
      } catch {
        // Dan komt de rondleiding de volgende keer op Thuis nog eens.
      }
      if (keuze === 'inrichten') location.href = 'inrichten.html';
    }

    function toets(e) {
      if (e.key === 'Escape') dicht();
      else if (e.key === 'ArrowRight' && !e.target.closest?.('input, textarea')) ga(nu + 1);
      else if (e.key === 'ArrowLeft' && !e.target.closest?.('input, textarea')) ga(nu - 1);
    }
    addEventListener('keydown', toets);

    laag.addEventListener('click', async (e) => {
      const k = e.target.closest('button');
      if (!k) return;
      if (k.hasAttribute('data-vn-sluit')) dicht();
      else if (k.hasAttribute('data-vn-vorige')) ga(nu - 1);
      else if (k.hasAttribute('data-vn-volgende')) {
        if (nu === BLADEN.length - 1) naKeuze();
        else ga(nu + 1);
      } else if (k.hasAttribute('data-vn-keuze')) {
        keuze = k.dataset.vnKeuze;
        teken();
        laag.querySelector(`[data-vn-keuze="${keuze}"]`)?.focus();
      } else if (k.hasAttribute('data-koppel')) {
        k.disabled = true;
        integratie = (await kpl().start()) ?? integratie;
        teken();
      }
    });

    // Vegen met een vinger.
    let x0 = null;
    laag.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') x0 = e.clientX;
    });
    laag.addEventListener('pointerup', (e) => {
      if (x0 == null) return;
      const dx = e.clientX - x0;
      x0 = null;
      if (Math.abs(dx) > 60) ga(nu + (dx < 0 ? 1 : -1));
    });

    teken();
  }

  global.vernieuwd = { open };
})(window);
