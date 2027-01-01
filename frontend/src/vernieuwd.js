/*
 * SunArc is vernieuwd (besluit 396, kwaliteitsronde 3 blok 9; schets design/app2/Wand-Vernieuwd.html en
 * Tel-Vernieuwd.html). Eén keer, over de pagina, voor wie de app het laatst op 0.178.2 (of ouder) zag: de eerste
 * main na de wintertest. Bladzijden om door te vegen, op de wand en de telefoon hetzelfde (niet dubbel):
 *
 * 1. SunArc is vernieuwd, met de getallen sinds 0.178.2 (de dienst telt ze uit nieuw.json).
 * 2. Dit werd veel beter: de acht grootste verbeteringen, de rest als één punt.
 * 2b. Jouw meldingen: wat er gebeurde met wat je meldde, alleen als er iets is (zoals in de lijst van Wat is er nieuw).
 * 3. Nog één ding: de koppeling bijwerken, alleen als dat nodig is (koppelen.js, rapport 3 blok 2c).
 * 4. SunArc mag nu regelen: elke kamer met wat hij nog nodig heeft, en een knop naar Automatisch regelen. Zonder
 *    schakelaars: vlak na de update is het vangnet nog niet getest, dus kan er nog geen kamer aan.
 * 5. Alles staat er nog: Doe de rondleiding, Ga verder of Loop het inrichten door. De rondleiding
 *    komt na een update niet meer vanzelf; hier kies je hem, en anders staat hij achter het vraagteken.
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
  /* regelt.js, net zo: welke kamers SunArc zelf mag regelen. */
  const wie = () => (typeof wieRegelt === 'undefined' || !wieRegelt.er() ? null : wieRegelt);

  const ICOON = {
    oog: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    pijl: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    lijst: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/>',
    huis: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    klok: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    klimaat: '<path d="M10 14V5a2 2 0 1 1 4 0v9a4 4 0 1 1-4 0z"/><path d="M12 9v6"/>',
    energie: '<path d="M13 3 5 14h6l-1 7 8-11h-6l1-7z"/>',
    apparaten: '<rect x="3" y="7" width="8" height="13" rx="2"/><circle cx="7" cy="15" r="2"/><path d="M15 4h3l1 4h-5z"/><path d="M16.5 8v5"/><path d="M14 20h5"/>',
    tel: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    stem: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/>',
    boek: '<path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5z"/><path d="M12 6.5v13"/>',
    hand: '<path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12m0-6.5v-1a1.5 1.5 0 0 1 3 0V12m0-6a1.5 1.5 0 0 1 3 0v6m0-3.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1.5a6 6 0 0 1-4.6-2.2L5 15.5a1.5 1.5 0 0 1 2.3-1.9L8 14.5"/>',
    terug: '<path d="M9 7 4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 6 6v1"/>',
    vangnet: '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z"/><path d="m9 12 2 2 4-4"/>',
    plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  };
  const svg = (naam) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICOON[naam]}</svg>`;

  /** De acht grootste verbeteringen sinds 0.178.2 (uit nieuw.json, 0.179.0 en later), in deze volgorde. */
  const BETER = ['huis', 'klok', 'klimaat', 'energie', 'apparaten', 'stem', 'tel', 'boek'];
  /** Wat er na het blad kan; de rondleiding staat voorop. */
  const KEUZES = [['rondleiding', 'oog'], ['verder', 'pijl'], ['inrichten', 'lijst']];
  /** De stappen van Inrichten die er sinds 0.178.2 bij kwamen. */
  const STAPPEN = ['huis', 'wie', 'koppelen'];
  /** Waarom het veilig is om een kamer aan te zetten. */
  const VEILIG = ['hand', 'terug', 'vangnet'];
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
    .vn-vol .vn-tekst { padding: 40px 56px 32px; }
    .vn-smal .vn-tekst { width: 100%; max-width: 820px; margin: 0 auto; }
    .vn-kicker { font: 700 12.5px var(--romp); letter-spacing: 0.12em; text-transform: uppercase; color: var(--zon-t); }
    .vn-kop { margin: 10px 0 0; font: 700 44px/1.05 var(--kop); letter-spacing: -0.02em; }
    .vn-held .vn-kop { font-size: 62px; }
    .vn-kop em { font-style: normal; background: linear-gradient(90deg, #f7b548, #ff7a4d 50%, #8f86ff); -webkit-background-clip: text; background-clip: text; color: transparent; }
    .vn-zin { margin: 14px 0 0; font: 500 17px/1.5 var(--romp); color: var(--zacht); }
    .vn-cijfers { display: flex; gap: 12px; margin-top: 26px; }
    .vn-cijfers span { display: grid; gap: 2px; padding: 14px 18px; min-width: 92px; border-radius: 18px; background: rgb(var(--wit) / 0.06); border: 1px solid var(--glas-rand); font: 600 13px var(--romp); color: var(--zacht); }
    .vn-cijfers b { font: 700 32px/1 var(--kop); color: var(--tekst); }
    .vn-cijfers span:nth-child(1) b { color: var(--zon-t); }
    .vn-cijfers span:nth-child(2) b { color: var(--mint-t); }
    .vn-cijfers span:nth-child(3) b { color: var(--ijs-t); }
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
    .vn-zon { position: absolute; top: 44px; left: calc(50% + 20px); width: 92px; height: 92px; margin-left: -46px; border-radius: 50%; background: radial-gradient(circle, #ffd889, #f7b548 55%, #ff7a4d); box-shadow: 0 0 80px 20px rgb(var(--zon-k) / 0.45); }
    .vn-regelen .vn-beeld { align-content: start; padding-top: 168px; }
    .vn-kamers { position: relative; list-style: none; margin: 0; padding: 0; display: grid; gap: 9px; width: 100%; max-width: 420px; }
    .vn-kamers li { display: grid; gap: 2px; padding: 12px 16px; border-radius: 16px; border: 1px solid var(--glas-rand); background: rgb(var(--nacht) / 0.6); }
    .vn-kamers li.is-regelt { border-color: rgb(var(--mint-k) / 0.5); }
    .vn-kamers b { font: 700 16px var(--romp); }
    .vn-kamers small { font: 500 13.5px/1.35 var(--romp); color: var(--zacht); }
    .vn-kamers :is(.is-regelt, .is-klaar) small { color: var(--mint-t); }
    .vn-veilig { list-style: none; margin: 20px 0 0; padding: 0; display: grid; gap: 12px; }
    .vn-veilig li { display: grid; grid-template-columns: 38px minmax(0, 1fr); gap: 12px; align-items: center; }
    .vn-veilig b { display: block; font: 700 15px var(--romp); }
    .vn-veilig small { display: block; margin-top: 2px; font: 500 13.5px/1.4 var(--romp); color: var(--zacht); }
    .vn-naar { justify-self: start; align-self: flex-start; margin-top: 18px; padding: 8px 0; border: 0; background: none; color: var(--accent); font: 700 15px var(--romp); cursor: pointer; }
    .vn-tegels { list-style: none; margin: 18px 0 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
    .vn-tegel { display: grid; grid-template-columns: 34px minmax(0, 1fr); grid-template-rows: auto 1fr; column-gap: 11px; row-gap: 9px; align-items: center; padding: 15px 16px; border-radius: 18px; background: rgb(var(--nacht) / 0.5); border: 1px solid var(--glas-rand); }
    .vn-ic { width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; background: rgb(var(--wit) / 0.06); color: var(--mint-t); }
    .vn-ic svg { width: 20px; height: 20px; }
    .vn-tegel .vn-ic { width: 34px; height: 34px; border-radius: 11px; }
    .vn-tegel b { font: 700 15.5px/1.2 var(--romp); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .vn-tegel small { grid-column: 1 / -1; align-self: start; font: 500 13.5px/1.42 var(--romp); color: var(--zacht); }
    .vn-tegel.vn-rest { grid-column: 1 / -1; grid-template-rows: auto auto; background: rgb(var(--zon-k) / 0.08); border-color: rgb(var(--zon-k) / 0.35); }
    .vn-tegel.vn-rest small { grid-column: 2; }
    .vn-tegel:nth-child(1) .vn-ic, .vn-tegel:nth-child(7) .vn-ic { color: var(--violet); }
    .vn-tegel:nth-child(2) .vn-ic, .vn-tegel:nth-child(4) .vn-ic, .vn-tegel.vn-rest .vn-ic { color: var(--zon-t); }
    .vn-tegel:nth-child(3) .vn-ic { color: var(--gloed-t); }
    .vn-tegel:nth-child(5) .vn-ic, .vn-tegel:nth-child(8) .vn-ic { color: var(--ijs-t); }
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
    html.tel-stand .vn-tekst, html.tel-stand .vn-vol .vn-tekst { padding: 22px 22px calc(22px + var(--veilig-onder, 0px)); overflow-y: auto; }
    html.tel-stand .vn-held .vn-tekst { padding-top: 6px; }
    html.tel-stand .vn-beeld { padding: 36px 22px 10px; }
    html.tel-stand .vn-lijst { width: 180px; aspect-ratio: 390 / 600; border-radius: 22px; transform: perspective(900px) rotateX(6deg); }
    html.tel-stand .vn-regelen { grid-template-rows: auto minmax(0, 1fr); }
    html.tel-stand .vn-regelen .vn-beeld { padding: 84px 22px 8px; }
    html.tel-stand .vn-zon { top: 24px; left: 50%; width: 44px; height: 44px; margin-left: -22px; box-shadow: 0 0 50px 12px rgb(var(--zon-k) / 0.4); }
    html.tel-stand .vn-kamers { gap: 6px; max-width: none; }
    html.tel-stand .vn-kamers li { padding: 8px 14px; border-radius: 13px; }
    html.tel-stand .vn-kamers b { font-size: 15px; }
    html.tel-stand .vn-kamers small { font-size: 13px; }
    html.tel-stand .vn-veilig { margin-top: 12px; gap: 8px; }
    html.tel-stand .vn-veilig li { grid-template-columns: 30px minmax(0, 1fr); gap: 10px; }
    html.tel-stand .vn-veilig .vn-ic { width: 30px; height: 30px; border-radius: 10px; }
    html.tel-stand .vn-naar { margin-top: 8px; }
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
    const BLADEN = ['start', 'beter', ...(eigen ? ['meldingen'] : []), ...(kp ? ['koppeling'] : []), ...(wie() ? ['regelen'] : []), 'verder'];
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
        beeld: `<div class="vn-beeld"><div class="vn-lijst"><img src="vernieuwd-${tel() ? 'tel' : 'wand'}-${global.taal.code === 'nl' ? 'nl' : 'en'}.webp" alt=""></div></div>`,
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
      regelen: () => ({
        soort: 'regelen',
        beeld: `<div class="vn-beeld"><span class="vn-zon" aria-hidden="true"></span><ul class="vn-kamers" data-vn-kamers>${kamers()}</ul></div>`,
        tekst: `<span class="vn-kicker">${esc(t('vn.rg.kicker'))}</span><h1 class="vn-kop">${kop('vn.rg.kop')}</h1><p class="vn-zin">${esc(t('vn.rg.zin'))}</p>
          <ul class="vn-veilig">${VEILIG.map((id) => `<li><span class="vn-ic">${svg(id)}</span><span><b>${esc(t(`vn.rg.${id}.kop`))}</b><small>${esc(t(`vn.rg.${id}.zin`))}</small></span></li>`).join('')}</ul>
          <button type="button" class="vn-naar" data-vn-regelt>${esc(t('vn.rg.naar'))} ›</button>`,
      }),
      verder: () => ({
        soort: 'vol smal',
        tekst: `<span class="vn-kicker">${esc(t('vn.verder.kicker'))}</span><h1 class="vn-kop">${kop('vn.verder.kop')}</h1><p class="vn-zin">${esc(t('vn.verder.zin'))}</p>
          <div class="vn-keuzes" role="radiogroup" aria-label="${esc(t('vn.verder.hoe'))}">${KEUZES.map(([id, ic]) => `<button type="button" class="vn-keuze${keuze === id ? ' aan' : ''}" role="radio" aria-checked="${keuze === id}" data-vn-keuze="${id}"><span class="vn-ic">${svg(ic)}</span><span><b>${esc(t(`vn.k.${id}.kop`))}</b><small>${esc(t(`vn.k.${id}.zin`))}</small></span></button>`).join('')}</div>
          <ul class="vn-stappen">${STAPPEN.map((id) => `<li><b>${esc(t(`vn.stap.${id}.kop`))}</b><small>${esc(t(`vn.stap.${id}.zin`))}</small></li>`).join('')}</ul>
          <p class="vn-klein">${esc(t('vn.verder.opnieuw'))}</p>`,
      }),
    };

    /** Elke kamer met hoe hij ervoor staat; bij veel kamers de eerste vijf, en hoeveel er nog zijn. */
    function kamers() {
      const alle = wie()?.kamers() ?? [];
      const toon = alle.length > 5 ? alle.slice(0, 4) : alle;
      const rest = alle.length - toon.length;
      return toon.map((k) => `<li class="is-${k.soort}"><b>${esc(k.naam)}</b><small>${esc(k.zin)}</small></li>`).join('') + (rest ? `<li><small>${esc(t('vn.rg.meer', { n: rest }))}</small></li>` : '');
    }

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

    function rondleidingGezien() {
      try {
        localStorage.setItem('sc-rondleiding-gezien', '2');
      } catch {
        // Dan komt de rondleiding de volgende keer op Thuis nog eens.
      }
    }

    /** Na het blad: de rondleiding, Inrichten of verder. Wie verder gaat of gaat inrichten, krijgt de rondleiding niet meer vanzelf. */
    function naKeuze() {
      dicht();
      if (keuze === 'rondleiding') {
        if (global.rondleiding && /thuis\.html$/.test(location.pathname)) global.rondleiding.start();
        else location.href = 'thuis.html#rondleiding';
        return;
      }
      rondleidingGezien();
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
      else if (k.hasAttribute('data-vn-regelt')) {
        // Wie hierheen gaat, slaat de keuze van het laatste blad over: de rondleiding komt dan niet vanzelf.
        rondleidingGezien();
        location.href = 'comfort.html#regelt';
      }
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
