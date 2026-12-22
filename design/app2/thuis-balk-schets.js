/*
 * Schets (22 december 2026): een rustigere bovenbalk voor Thuis op de telefoon.
 * Draait op de echte Thuis uit het voorbeeldhuis en verzet alleen de kop.
 *   'klok'   het weer als gewone tekst naast de klok
 *   'lucht'  het weer in de lucht boven het huis
 * In beide blijven de bel en het tandwiel staan; de hulp, Meld een probleem en
 * Naar Home Assistant gaan samen onder een knop Meer. `open` toont die lijst.
 */
'use strict';
window.thuisBalkSchets = (keuze, open) => {
  const tel = document.getElementById('tel');
  const $ = (s) => tel.querySelector(s);
  const rij = $('.telrij');
  const weer = $('[data-buiten]');
  const meer = document.createElement('button');
  meer.type = 'button';
  meer.className = 'pil telknop sb-meerknop';
  meer.setAttribute('aria-label', 'Meer');
  meer.setAttribute('aria-expanded', String(!!open));
  meer.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>';
  const regels = [
    [$('.uitlegknop'), 'Zo werkt het huis', 'De rondleiding, vanaf hier', '<b class="sb-vraag">?</b>'],
    [$('.telmelden'), 'Meld een probleem', 'En je eigen meldingen', null],
    [$('[data-naar-ha-knop]'), 'Naar Home Assistant', 'SunArc blijft open', null],
  ];
  const blad = document.createElement('div');
  blad.className = 'sb-meer';
  blad.hidden = !open;
  for (const [knop, naam, onder, icoon] of regels) {
    if (!knop) continue;
    blad.insertAdjacentHTML('beforeend', `<button type="button"><i>${icoon ?? knop.querySelector('svg')?.outerHTML ?? ''}</i><span><b>${naam}</b><small>${onder}</small></span></button>`);
    knop.remove();
  }
  rij.append(meer);
  $('.boven').append(blad);

  const svg = weer.querySelector('svg')?.outerHTML ?? '';
  const graden = weer.textContent.trim();
  weer.removeAttribute('style');
  weer.className = `sb-weer sb-${keuze}`;
  weer.innerHTML = `${svg}<span><b>${graden}</b>${keuze === 'lucht' ? '<small>Bewolkt, vannacht 0°</small>' : ''}</span>`;
  if (keuze === 'klok') $('.kloklinks').append(weer);
  else $('.boven').append(weer);

  const stijl = document.createElement('style');
  stijl.textContent = `
    #tel .boven { position: relative; z-index: 6; }
    #tel .kopregel { justify-content: space-between; }
    #tel .telrij { gap: 8px; }
    #tel .kloklinks .tijd { font-size: 36px !important; }
    #tel .sb-weer { display: inline-flex; align-items: center; gap: 7px; border: 0; background: none; padding: 0; color: var(--tekst); font: inherit; text-align: left; }
    #tel .sb-weer svg { width: 24px; height: 24px; flex: none; }
    #tel .sb-weer span { display: grid; line-height: 1.15; }
    #tel .sb-weer b { font-size: 19px; font-weight: 600; }
    #tel .sb-weer small { font-size: 12px; color: var(--zacht); }
    #tel .sb-klok { margin-left: 14px; }
    #tel .sb-lucht { position: absolute; left: 20px; top: calc(100% + 16px); z-index: 3; }
    #tel .sb-lucht svg { width: 30px; height: 30px; }
    #tel .sb-lucht b { font-size: 20px; }
    #tel .sb-lucht small { font-size: 13px; }
    #tel .titel { z-index: 0; }
    #tel .sb-meerknop[aria-expanded='true'] { background: var(--tekst); color: var(--inkt); }
    #tel .sb-meer { z-index: 30; position: absolute; right: 18px; top: 62px; width: 270px; padding: 6px; border-radius: 20px; background: #1b2436; border: 1px solid rgb(var(--wit) / 0.14); box-shadow: 0 18px 50px rgb(0 0 0 / 0.55); display: grid; }
    #tel .sb-meer[hidden] { display: none; }
    #tel .sb-meer button { display: flex; align-items: center; gap: 12px; min-height: 58px; padding: 6px 10px; border: 0; background: none; color: var(--tekst); font: inherit; text-align: left; border-radius: 14px; }
    #tel .sb-meer button + button { border-top: 1px solid rgb(var(--wit) / 0.07); border-radius: 0; }
    #tel .sb-meer i { width: 38px; height: 38px; flex: none; display: grid; place-items: center; border-radius: 12px; background: rgb(var(--wit) / 0.08); font-style: normal; }
    #tel .sb-meer i svg { width: 20px; height: 20px; }
    #tel .sb-meer .sb-vraag { font-size: 17px; }
    #tel .sb-meer span { display: grid; }
    #tel .sb-meer span b { font-size: 15.5px; }
    #tel .sb-meer small { font-size: 12.5px; color: var(--zacht); }`;
  document.head.append(stijl);
};
