/*
 * Schets (22 december 2026, vraag van Ricardo): op de telefoon een menuknop
 * linksboven die een zijbalk vanaf links opent. In de bovenbalk blijven alleen
 * de klok, het weer (op Thuis) en de bel; het tandwiel, de hulp, Meld een
 * probleem en Naar Home Assistant staan met hun naam in de zijbalk. De zes
 * tabs onderaan blijven. Draait op de echte pagina's van het voorbeeldhuis.
 */
'use strict';
window.menuSchets = (open) => {
  const tel = document.getElementById('tel');
  const $ = (s) => tel.querySelector(s);
  const ik = (naam) => window.iconen.svg(naam);
  const knop = document.createElement('button');
  knop.type = 'button';
  knop.className = 'ms-knop';
  knop.setAttribute('aria-label', 'Menu');
  knop.setAttribute('aria-expanded', String(!!open));
  knop.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg>';

  const weer = $('[data-buiten]');
  const links = $('.kloklinks');
  if (links) {
    // Thuis: menu, klok, weer als gewone tekst.
    links.querySelector('.merkje')?.remove();
    links.prepend(knop);
    weer.removeAttribute('style');
    weer.className = 'ms-weer';
    links.append(weer);
  } else {
    const h1 = $('h1.kop-1');
    const vak = document.createElement('span');
    vak.className = 'ms-titel';
    h1.before(vak);
    vak.append(knop, h1);
  }
  for (const s of ['.uitlegknop', '.telmelden', '[data-naar-ha-knop]', '[data-tandwiel]']) $(s)?.remove();

  const rij = (naam, tekst, extra = '') => `<button type="button"><i>${ik(naam)}</i><b>${tekst}</b>${extra}</button>`;
  const la = document.createElement('div');
  la.className = 'ms-la';
  la.hidden = !open;
  la.innerHTML = `<div class="ms-waas"></div>
    <aside role="dialog" aria-label="Menu">
      <header><img src="kit/merk.svg" alt=""><span><b>SunArc</b><small>0.323.1 beta</small></span><button type="button" class="ms-dicht" aria-label="Sluiten"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
      <div class="ms-midden">
        <button type="button" class="ms-ik"><span class="ms-gezicht">S</span><span><b>Sam</b><small>Je profiel en dit scherm</small></span></button>
        <h2>Instellingen</h2>
        ${rij('thuis', 'Je huis')}${rij('comfort', 'Klimaat')}${rij('zon', 'Energie')}${rij('inloggen', 'App en bewoners')}
        ${rij('nieuw', 'Apparaat toevoegen', '<em>3 nieuw</em>')}
        <h2>Hulp</h2>
        ${rij('kaarten', 'Zo werkt het huis')}${rij('melden', 'Meld een probleem')}
      </div>
      <footer><button type="button"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11.5 12 4l9 7.5M6 10v9h5M14 16h7M18 13l3 3-3 3"/></svg></i><b>Naar Home Assistant</b></button></footer>
    </aside>`;
  document.body.append(la);

  const stijl = document.createElement('style');
  stijl.textContent = `
    #tel .kopregel { justify-content: space-between; }
    #tel .kloklinks .tijd { font-size: 40px !important; }
    #tel .ms-knop { width: 44px; height: 44px; flex: none; margin-left: -10px; padding: 0; border: 0; background: none; color: var(--tekst); display: grid; place-items: center; }
    #tel .ms-knop svg { width: 27px; height: 27px; }
    #tel .ms-titel { display: inline-flex; align-items: center; gap: 4px; min-width: 0; }
    #tel .ms-titel h1 { margin: 0; }
    #tel .ms-weer { display: inline-flex; align-items: center; gap: 7px; margin-left: 14px; padding: 0; border: 0; background: none; color: var(--tekst); font: 600 19px var(--romp); }
    #tel .ms-weer svg { width: 24px; height: 24px; }
    .ms-la[hidden] { display: none; }
    .ms-waas { position: fixed; inset: 0; z-index: 90; background: rgb(4 8 16 / 0.62); }
    .ms-la aside { position: fixed; z-index: 91; left: 0; top: 0; bottom: 0; width: min(312px, 84vw); display: flex; flex-direction: column; background: #131c2d; border-right: 1px solid rgb(var(--wit) / 0.1); border-radius: 0 26px 26px 0; box-shadow: 24px 0 70px rgb(0 0 0 / 0.55); color: var(--tekst); }
    .ms-la button { font: inherit; color: inherit; border: 0; background: none; text-align: left; }
    .ms-la header { display: flex; align-items: center; gap: 12px; padding: 20px 12px 14px 20px; }
    .ms-la header img { width: 40px; }
    .ms-la header span { flex: 1; display: grid; line-height: 1.2; }
    .ms-la header b { font-family: var(--kop); font-size: 21px; font-weight: 600; }
    .ms-la small { font-size: 12.5px; color: var(--zacht); }
    .ms-dicht { width: 44px; height: 44px; display: grid; place-items: center; }
    .ms-dicht svg { width: 22px; height: 22px; }
    .ms-midden { flex: 1; min-height: 0; overflow-y: auto; padding: 0 12px 12px; }
    .ms-ik { width: 100%; display: flex; align-items: center; gap: 12px; padding: 11px 12px; border-radius: 18px; background: rgb(var(--wit) / 0.06) !important; }
    .ms-ik > span:last-child { display: grid; }
    .ms-gezicht { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; background: var(--ijs-t); color: #0b1424; font-weight: 800; }
    .ms-la h2 { margin: 18px 8px 4px; font: 700 12.5px var(--romp); color: var(--gedempt); }
    .ms-midden > button:not(.ms-ik), .ms-la footer button { width: 100%; display: flex; align-items: center; gap: 14px; min-height: 50px; padding: 0 8px; border-radius: 14px; }
    .ms-la i { width: 30px; height: 30px; flex: none; display: grid; place-items: center; }
    .ms-la i svg { width: 23px; height: 23px; }
    .ms-la button > b { flex: 1; font-size: 16px; font-weight: 600; }
    .ms-la em { font: 700 12.5px var(--romp); color: var(--gloed); }
    .ms-la footer { padding: 8px 12px calc(14px + env(safe-area-inset-bottom)); border-top: 1px solid rgb(var(--wit) / 0.08); }`;
  document.head.append(stijl);
};
