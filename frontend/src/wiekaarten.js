/*
 * De telefoon en de wand in het klein, en de drie kaarten Bewoner, Scherm en
 * Gast (besluit 433). Gedeeld door Inrichten (inrichten-bewoners.js) en Iemand
 * toevoegen (erbij.js, besluit 441), zodat ze op beide plekken gelijk zijn. De
 * vormgeving staat in inrichten-bewoners.css.
 */
'use strict';
/* global esc */
/* exported WIE_SOORTEN, wieGezicht, wieGraden, wieHuizen, wieKaarten, wieT, wieTel, wieWand */

/** Per bewoner het doel overdag, in graden; undefined is nog niet gevraagd. */
const wieGraden = {};

const wieLijn = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const WIE_IK = {
  graden: wieLijn('<path d="M10 13.5V5.5a2.5 2.5 0 0 1 5 0v8a4.5 4.5 0 1 1-5 0z"/><path d="M12.5 9v8"/>'),
  kaarten: wieLijn('<rect x="4" y="4" width="7" height="9" rx="2"/><rect x="13" y="4" width="7" height="5" rx="2"/><rect x="4" y="15" width="7" height="5" rx="2"/><rect x="13" y="11" width="7" height="9" rx="2"/>'),
  bel: wieLijn('<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 21h4"/>'),
  groet: wieLijn('<path d="M4 6.5a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z"/>'),
  samen: wieLijn('<circle cx="9" cy="8" r="3"/><path d="M3.5 19c.5-3.3 2.7-5 5.5-5s5 1.7 5.5 5"/><path d="M15.5 5.3a3 3 0 0 1 0 5.4M17.5 14.5c1.7.7 2.7 2.2 3 4.5"/>'),
  huis: wieLijn('<path d="M4 11l8-7 8 7v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/><path d="M10 20.5V14h4v6.5"/>'),
  knop: wieLijn('<path d="M9 17.5h6M10 20.5h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2v.6h5v-.6c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>'),
  wis: wieLijn('<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>'),
  sleutel: wieLijn('<circle cx="8.5" cy="15.5" r="4"/><path d="M11.5 12.5L20 4M16 8l3 3"/>'),
  praten: wieLijn('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>'),
  tablet: wieLijn('<rect x="3" y="5" width="18" height="13" rx="2.5"/>'),
  wel: wieLijn('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  niet: wieLijn('<path d="M7 12h10"/>'),
};
/** Wat een soort heeft, om de drie naast elkaar te leggen. */
const WIE_HEEFT = [['graden', ['bewoner']], ['kaarten', ['bewoner']], ['thuis', ['bewoner', 'gast']]];
const WIE_SOORTEN = ['bewoner', 'scherm', 'gast'];

const wieT = (sleutel, p, extra = {}) => esc(t(`inr.wie.${sleutel}`, { naam: p.naam, ...extra }));
const wieGezicht = (p) => `<i class="tw-g"${p.soort === 'bewoner' ? ` data-kleur="${esc(app.kleurVan(p.id))}"` : ''}>${p.soort === 'scherm' ? WIE_IK.tablet : esc(p.naam.charAt(0).toUpperCase())}</i>`;

const wieGroet = () => {
  const uur = new Date().getHours();
  return t(`thuis.groet.${uur < 6 ? 'nacht' : uur < 12 ? 'morgen' : uur < 18 ? 'middag' : 'avond'}`);
};
const wieNamen = (wie) => wie.map((p) => `<b${p.soort === 'bewoner' ? ` data-kleur="${esc(app.kleurVan(p.id))}"` : ''}>${esc(p.naam)}</b>`).join(` ${esc(t('tk.en'))} `);
const wieKleur = (p) => (p?.soort === 'bewoner' ? ` data-kleur="${esc(app.kleurVan(p.id))}"` : '');
const wieGraad = (p) => {
  const c = wieGraden[p?.id];
  return typeof c === 'number' ? `${app.nl(c, Number.isInteger(c) ? 0 : 1)}°` : null;
};
/** De tegels in beeld: met een eigen temperatuur, of alleen wat iedereen heeft. */
const wieTegels = (p, vol) => {
  const c = vol ? wieGraad(p) : null;
  return `<span class="tw-tegels">${vol ? `<span class="eigen">${WIE_IK.graden}${c ? `<b>${esc(c)}</b>` : ''}</span>` : ''}<span>${WIE_IK.knop}</span>${vol ? `<span class="eigen">${WIE_IK.bel}</span>` : ''}<span>${WIE_IK.kaarten}</span></span>`;
};
/** Een telefoon in het klein: de begroeting, het huis en de tegels van wie hem heeft. */
const wieTel = (p, { onder = '', klasse = '' } = {}) => `<div class="tw-tel ${klasse}" data-tw-tel${wieKleur(p)}><div class="tw-glas" aria-hidden="true"><span class="tw-klok">${esc(taal.klok(Date.now()))}</span><span class="tw-groet">${esc(wieGroet())},<br>${wieNamen([p])}</span><span class="tw-huis" data-tw-huis></span>${wieTegels(p, p.soort === 'bewoner')}<span class="tw-menu"><i class="aan"></i><i></i><i></i><i></i></span></div>${onder ? `<p>${esc(onder)}</p>` : ''}</div>`;
/** De wand in het klein, van wie er thuis is; `van` geeft de kleur en de tegels. */
const wieWand = (van, namen) => `<div class="tw-tablet"${wieKleur(van)} data-tw-wand><div class="tw-glas" aria-hidden="true"><span class="tw-rail"><i class="aan"></i><i></i><i></i><i></i></span><span class="tw-klok">${esc(taal.klok(Date.now()))}</span><span class="tw-groet">${esc(wieGroet())}${namen.length ? `, ${wieNamen(namen)}` : ''}</span><span class="tw-huis" data-tw-huis></span>${wieTegels(van, van?.soort === 'bewoner')}</div></div>`;

/** De drie keuzes naast elkaar, ook bij de eerste keer inloggen gebruikt als voorbeeld van hoe het eruitziet. */
function wieKaarten(p, { voorstel = null, hoofd = null, mag = true } = {}) {
  const beeld = (s) => (s === 'scherm' ? wieWand(hoofd, hoofd ? [hoofd] : []) : wieTel({ ...p, soort: s, id: p.id }));
  const heeft = (s) => `<ul>${WIE_HEEFT.map(([k, wie]) => `<li class="${wie.includes(s) ? 'wel' : 'niet'}">${wie.includes(s) ? WIE_IK.wel : WIE_IK.niet}<span>${esc(t(`inr.wie.heeft.${k}${wie.includes(s) ? '' : '.niet'}`))}</span></li>`).join('')}</ul>`;
  return `<div class="tw-kies">${WIE_SOORTEN.map((s) => `<button type="button" class="tw-kaart${voorstel === s ? ' voorstel' : ''}" data-wie-soort="${s}" ${mag ? '' : 'disabled'}><span class="tw-beeld">${beeld(s)}</span><b>${esc(t(`inr.wie.soort.${s}`))}${voorstel === s ? ` <em>${esc(t('inr.wie.voorstel'))}</em>` : ''}</b><strong>${esc(t(`inr.wie.kies.${s}`))}</strong><span>${esc(t(`inr.wie.kies.${s}.zin`))}</span>${heeft(s)}</button>`).join('')}</div>`;
}

/** Het eigen huis in elke telefoon en wand van `vak`; `m` is de tekening uit huismodel. */
function wieHuizen(vak, m, huisData, zonData, opnieuw) {
  const stil = { ...m, etages: m.etages.map((e) => ({ ...e, kamers: e.kamers.map((k) => ({ ...k, stil: true, temp: null })) })) };
  vak.querySelectorAll('[data-tw-huis]').forEach((el) => {
    const [breedte, hoogte] = [420, 300];
    if (!window.huisThuis?.teken(el, stil, { soort: 'inrichten', tel: true, breedte, hoogte, huisData, zonData, opnieuw })) huis.teken(el, stil, { breedte, hoogte, marge: 0.03, zoom: 1 });
    const svg = el.querySelector('svg');
    svg?.removeAttribute('width');
    svg?.removeAttribute('height');
  });
}
