/*
 * De eerste inlog (besluit 147, schets Wand-Eerste-inlog). De dienst stuurt je
 * hierheen na je eerste inlog:
 *
 * - #welkom: je bent bewoner geworden. Je naam bevestigen, en zien hoe het huis
 *   weet of je thuis bent.
 * - #gast: je account heeft geen persoon in Home Assistant, en er woont al
 *   iemand (besluit 151). Dezelfde keuze als bij Inrichten (besluit 433): op
 *   bezoek, een tablet aan de wand, of je woont hier. Dat laatste vraag je aan
 *   de hoofdgebruiker; de andere twee kies je zelf.
 * - #vraag: het allereerste account, zonder persoon in Home Assistant. Woon je
 *   hier, of is dit een scherm? Wie hier woont, kiest daarna wat hem volgt.
 *
 * Daarna gaat het verder naar waar je heen wilde (`?terug=`).
 */
'use strict';

const { esc, haal } = app;

// Een pad op deze dienst, of achter Ingress een pagina naast deze (besluit 154): nooit een andere site.
const terug = (() => {
  const pad = new URLSearchParams(location.search).get('terug') || 'thuis.html';
  return (pad.startsWith('/') && !pad.startsWith('//')) || /^[a-z-]+\.html([?#][^/\\]*)?$/.test(pad) ? pad : 'thuis.html';
})();
const kaart = document.querySelector('[data-kaart]');
let bewoners = null;
let stap = ['vraag', 'gast'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'welkom';
let keuze = null;
let bron = null;

const merk = '<span class="merk"><i aria-hidden="true"></i>SunArc</span>';
const ICOON_IK = iconen.svg('persoon');
const ICOON_SCHERM = iconen.svg('wand');
const ICOON_HUIS = iconen.svg('thuis');

async function stuur(body) {
  const res = await fetch('api/bewoners', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.fout ?? t('w.datLukteNiet'));
  bewoners = data;
  return data;
}

function fout(tekst) {
  const el = kaart.querySelector('[data-fout]');
  if (el) el.textContent = tekst;
}

function welkom() {
  const ik = bewoners?.bewoners.find((b) => b.ik);
  if (!ik) return vraag();
  const hoofd = bewoners.bewoners.find((b) => b.hoofd);
  const comfort = ik.hoofd ? t('welkom.hoofd') : t('welkom.woont', { naam: hoofd?.naam ?? t('jij.deHoofdgebruiker') });
  const thuis = ik.aanwezigheidNaam
    ? `<div class="bron" aria-pressed="true" style="cursor: default">${esc(ik.gekoppeld ? t('bewoners.inHANaam', { naam: ik.aanwezigheidNaam }) : ik.aanwezigheidNaam)}<span class="${ik.thuis ? 'thuis' : ''}">${ik.thuis == null ? '' : esc(t(ik.thuis ? 'w.thuis' : 'w.weg'))}</span></div>${ik.gekoppeld ? `<span class="hint">${esc(t('bewoners.gekoppeld.ik'))}</span>` : ''}`
    : `<p class="hint">${esc(t('welkom.nogNiet'))}</p>`;
  // Klopt iets niet (besluit 158): per regel waar je het verandert.
  const nietGoed = [
    t(ik.hoofd ? 'welkom.nietHoofd' : 'welkom.wieHoofd'),
    ik.gekoppeld ? t('welkom.verkeerdPersoon', { naam: ik.aanwezigheidNaam ?? '' }) : t('welkom.verkeerdSensor'),
  ];
  kaart.innerHTML = `${merk}
    <h1>${esc(t('welkom.kop', { naam: ik.naam }))}</h1>
    <p>${esc(comfort)}</p>
    <div class="vak"><label for="naam">${esc(t('bewoners.noemt.ik'))}</label><input class="invoer" id="naam" data-naam value="${esc(ik.naam)}" maxlength="40" autocomplete="nickname"><span class="hint">${esc(t('welkom.uitHA', { naam: ik.haNaam }))}</span></div>
    <div class="vak"><span>${esc(t('w.thuisVolgens'))}</span>${thuis}</div>
    <span class="fout" data-fout></span>
    <div class="voet"><a class="zacht" href="${esc(terug)}">${esc(t('basis.versie.later'))}</a><button type="button" class="knop knop-licht" data-klopt>${esc(t('welkom.klopt'))}</button></div>
    <details class="nietgoed"><summary>${esc(t('welkom.kloptNiet'))}</summary>${nietGoed.map((z) => `<p class="hint">${esc(z)}</p>`).join('')}<a class="knop" href="bewoners.html">${esc(t('toegang.naarBewoners'))}</a></details>
    <p class="hint geen-marge">${esc(t('welkom.tablet'))} <button type="button" class="zacht" data-wordt-scherm style="font-size: 12.5px; color: var(--ijs-t); padding: 0">${esc(t('welkom.scherm'))}</button></p>`;
}

/** Een keuze met wat hij doet: dezelfde drie woorden als bij Inrichten › Wie woont hier. */
const keus = (soort, kop, zin) => `<button type="button" class="keus" data-keus="${soort}" aria-pressed="${keuze === soort}"><span class="ik">${{ scherm: ICOON_SCHERM, bewoner: ICOON_HUIS }[soort] ?? ICOON_IK}</span><span><b>${esc(kop)}</b><span>${esc(zin)}</span></span></button>`;

/** Een gast (besluit 151): kijkt mee, tot de hoofdgebruiker er een bewoner van maakt. */
function gast() {
  const hoofd = bewoners?.bewoners.find((b) => b.hoofd);
  keuze ??= 'gast';
  const naam = hoofd?.naam ?? t('jij.deHoofdgebruiker');
  kaart.innerHTML = `${merk}
    <h1>${esc(t('welkom.watBenJe'))}</h1>
    ${keus('gast', t('welkom.opBezoek'), t('welkom.gastZin'))}
    ${keus('bewoner', t('welkom.ikWoon'), keuze === 'bewoner' ? t('welkom.vraagHoofd', { naam }) : t('welkom.ikWoonZin'))}
    ${keus('scherm', t('welkom.schermWand'), t('welkom.schermZin'))}
    <span class="fout" data-fout></span>
    <div class="voet"><span></span><button type="button" class="knop knop-licht" data-verder>${esc(t(keuze === 'bewoner' ? 'welkom.totDan' : 'pl.verder'))}</button></div>`;
}

function vraag() {
  kaart.innerHTML = `${merk}
    <h1>${esc(t('welkom.vraag'))}</h1>
    ${keus('bewoner', t('welkom.ikWoon'), t('welkom.ikWoonZin'))}
    ${keus('scherm', t('welkom.schermWand'), t('welkom.schermZin'))}
    <span class="fout" data-fout></span>
    <div class="voet"><span></span><button type="button" class="knop knop-licht" data-verder ${keuze ? '' : 'disabled'}>${esc(t('pl.verder'))}</button></div>`;
}

function waarThuis() {
  // Wat jou kan volgen: geen persoon van een ander account, en niets wat al bij een ander hoort.
  const vrij = bewoners?.kiesbaarVoorMij ?? [];
  const knop = (id, naam, rechts, klasse = '') => `<button type="button" class="bron" data-bron="${esc(id)}" aria-pressed="${bron === id}">${esc(naam)}<span class="${klasse}">${esc(rechts)}</span></button>`;
  kaart.innerHTML = `${merk}
    <h1>${esc(t('bewoners.welkeSensor.ik'))}</h1>
    <p>${esc(t('welkom.sensorZin'))}</p>
    ${vrij.map((b) => knop(b.id, b.naam, `${t(b.soort === 'persoon' ? 'inr.persoon' : 'bewoners.sensor')}${b.thuis == null ? '' : t(b.thuis ? 'toegang.thuis' : 'toegang.weg')}`, b.thuis ? 'thuis' : '')).join('')}
    ${knop('', t('welkom.nogNietKnop'), t('welkom.alleenNaam'))}
    <span class="fout" data-fout></span>
    <div class="voet"><button type="button" class="zacht" data-terug-vraag>${esc(t('w.terug'))}</button><button type="button" class="knop knop-licht" data-klaar>${esc(t('algemeen.klaar'))}</button></div>`;
}

function teken() {
  if (stap === 'vraag') vraag();
  else if (stap === 'gast') gast();
  else if (stap === 'thuis') waarThuis();
  else welkom();
}

kaart.addEventListener('click', async (e) => {
  const el = e.target.closest('button');
  if (!el) return;
  try {
    if (el.dataset.keus) {
      keuze = el.dataset.keus;
      teken();
    } else if (el.hasAttribute('data-verder')) {
      if (keuze === 'scherm') {
        await stuur({ actie: 'ik', soort: 'scherm' });
        location.href = terug;
      } else if (stap === 'gast') {
        // Op bezoek, of wachten tot de hoofdgebruiker je bewoner maakt: verder als gast.
        location.href = terug;
      } else {
        stap = 'thuis';
        teken();
      }
    } else if (el.hasAttribute('data-terug-vraag')) {
      stap = 'vraag';
      teken();
    } else if (el.dataset.bron !== undefined) {
      bron = el.dataset.bron;
      waarThuis();
    } else if (el.hasAttribute('data-klaar')) {
      await stuur({ actie: 'ik', soort: 'bewoner', ...(bron ? { aanwezigheid: bron } : {}) });
      stap = 'welkom';
      teken();
    } else if (el.hasAttribute('data-wordt-scherm')) {
      await stuur({ actie: 'scherm' });
      location.href = terug;
    } else if (el.hasAttribute('data-klopt')) {
      const ik = bewoners?.bewoners.find((b) => b.ik);
      const naam = kaart.querySelector('[data-naam]')?.value.trim();
      if (ik && naam && naam !== ik.naam) await stuur({ actie: 'naam', id: ik.id, naam });
      location.href = terug;
    }
  } catch (err) {
    fout(err.message);
  }
});

(async () => {
  try {
    bewoners = await haal('api/bewoners');
  } catch {
    // Zonder bewoners (geen logmap): gewoon verder.
    location.href = terug;
    return;
  }
  if (bewoners.ik.soort === 'scherm') {
    location.href = terug;
    return;
  }
  if (bewoners.ik.soort === 'gast') stap = 'gast';
  else if (bewoners.ik.soort === 'onbekend') stap = 'vraag';
  teken();
})();
