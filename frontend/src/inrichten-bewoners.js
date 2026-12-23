/*
 * Deel van inrichten.js: Wie woont hier (besluit 433, schetsen Wand-Telefoon-Wand
 * en Tel-Telefoon-Wand). Een gewoon script dat na inrichten-voorstellen.js laadt.
 *
 * Eerst een profiel kiezen, dan wat het is (bewoner, scherm of gast), en meteen
 * zien wat dat op de telefoon en op de wand doet. De telefoon en de wand zijn
 * getekend met het eigen huis, de eigen namen en de eigen kleuren.
 */
'use strict';
/* global bewonersHoofd, d, deur, esc, haal, melding, model, teken, terugKnop, zeg */
/* exported bewonersStap, tekenBewonersBeeld */

const wieHier = {
  /** Het gekozen profiel; op de telefoon null zolang de lijst er staat. */
  id: null,
  open: false,
  /** Het voorbeeld "als Noa weg is" in plaats van thuis. */
  weg: false,
  /** Een keuze die iets weggooit, en nog een ja wil: { id, soort }. */
  zeker: null,
  bezig: false,
  /** Per bewoner het doel overdag, in graden; undefined is nog niet gevraagd. */
  graden: {},
};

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
/** Wat elke soort doet: links op de telefoon, rechts op de wand. De teksten staan bij `inr.wie.<soort>.<kolom><nr>`. */
const WIE_UITLEG = {
  bewoner: [['graden', 'kaarten', 'bel'], ['groet', 'kaarten', 'samen']],
  scherm: [['huis', 'graden', 'sleutel'], ['groet', 'bel', 'praten']],
  gast: [['knop', 'graden', 'wis'], ['groet', 'kaarten', 'huis']],
};
/** Wat een soort heeft, om de drie naast elkaar te leggen. */
const WIE_HEEFT = [['graden', ['bewoner']], ['kaarten', ['bewoner']], ['thuis', ['bewoner', 'gast']]];
const WIE_SOORTEN = ['bewoner', 'scherm', 'gast'];

/* ------------------------------------------------------------ de profielen */

/** Iedereen in één lijst: bewoners, gasten, schermen, en de accounts die nog niets zijn. */
function wieProfielen() {
  const b = d.bewoners;
  if (!b) return [];
  return [
    ...(b.bewoners ?? []).map((x) => ({ id: x.id, naam: x.naam, soort: 'bewoner', ik: x.ik, hoofd: x.hoofd, account: true, x })),
    ...(b.gasten ?? []).map((x) => ({ id: x.id, naam: x.naam, soort: 'gast', ik: x.ik, hoofd: false, account: x.account, x })),
    ...(b.schermen ?? []).map((x) => ({ id: x.id, naam: x.naam, soort: 'scherm', ik: x.ik, hoofd: false, account: true, x })),
    ...(b.accounts ?? []).map((x) => ({ id: x.id, naam: x.naam, soort: null, ik: false, hoofd: false, account: true, x })),
  ];
}
const wieNu = () => {
  const alle = wieProfielen();
  return alle.find((p) => p.id === wieHier.id) ?? alle.find((p) => p.ik) ?? alle[0] ?? null;
};
/** Wat het waarschijnlijk is, uit wat Home Assistant zegt; null als het allebei kan. */
const wieVoorstel = (p) => (p.soort ? null : p.x.persoon ? 'bewoner' : p.x.lokaal ? 'scherm' : null);
/** Alleen de hoofdgebruiker zegt wat een ander is (besluit 151), en nooit van zichzelf. */
const wieMag = (p) => d.bewoners?.ik?.hoofd === true && !p.hoofd && p.account;

const wieT = (sleutel, p, extra = {}) => esc(t(`inr.wie.${sleutel}`, { naam: p.naam, ...extra }));
const wieGezicht = (p) => `<i class="tw-g"${p.soort === 'bewoner' ? ` data-kleur="${esc(app.kleurVan(p.id))}"` : ''}>${p.soort === 'scherm' ? WIE_IK.tablet : esc(p.naam.charAt(0).toUpperCase())}</i>`;

function wieLijst(nu) {
  const rij = (p) => `<button type="button" class="tw-rijtje" data-wie-kies="${esc(p.id)}" aria-pressed="${p.id === nu?.id}">${wieGezicht(p)}<span><b>${esc(p.naam)}${p.ik ? ` <small>${esc(t('inr.wie.jij'))}</small>` : ''}</b><em class="${p.soort ? '' : 'mist'}">${esc(t(`inr.wie.soort.${p.soort ?? 'geen'}`))}</em></span></button>`;
  const erbij = d.bewoners?.ik?.soort === 'gast' ? '' : `<a class="tw-rijtje nieuw" href="bewoners.html#toevoegen"><i class="tw-g">+</i><span><b>${esc(t('bewoners.toevoegen'))}</b></span></a>`;
  return `<div class="tw-lijst rijen">${wieProfielen().map(rij).join('')}${erbij}</div>`;
}

/* -------------------------------------------------------- telefoon en wand */

const wieGroet = () => {
  const uur = new Date().getHours();
  return t(`thuis.groet.${uur < 6 ? 'nacht' : uur < 12 ? 'morgen' : uur < 18 ? 'middag' : 'avond'}`);
};
const wieNamen = (wie) => wie.map((p) => `<b${p.soort === 'bewoner' ? ` data-kleur="${esc(app.kleurVan(p.id))}"` : ''}>${esc(p.naam)}</b>`).join(` ${esc(t('tk.en'))} `);
const wieKleur = (p) => (p?.soort === 'bewoner' ? ` data-kleur="${esc(app.kleurVan(p.id))}"` : '');
const wieGraad = (p) => {
  const c = wieHier.graden[p?.id];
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

/** Wie de wand volgt als `p` er niet is: de eerste andere bewoner. */
const wieAnder = (p) => wieProfielen().find((x) => x.soort === 'bewoner' && x.id !== p.id) ?? null;
const wieHoofd = () => wieProfielen().find((x) => x.hoofd) ?? null;

function wieToneel(p) {
  const hoofd = wieHoofd();
  if (p.soort === 'bewoner') {
    if (!p.x.aanwezigheid) {
      // Zonder aanwezigheid weet het huis niet wanneer iemand thuis is: hier meteen te kiezen.
      const bronnen = p.x.kiesbaar ?? [];
      const mag = d.bewoners?.ik?.magBeheren || p.ik;
      const kies = mag && bronnen.length
        ? `<select class="invoer" data-wie-bron aria-label="${wieT(p.ik ? 'welke.ik' : 'welke', p)}"><option value="">${esc(t('inr.wie.kiesTelefoon'))}</option>${bronnen.map((x) => `<option value="${esc(x.id)}">${esc(x.naam)}</option>`).join('')}</select>`
        : '';
      return `${wieTel(p)}<div class="tw-thuis"><b>${wieT(p.ik ? 'welke.ik' : 'welke', p)}</b><span>${wieT(kies ? (p.ik ? 'welkeZin.ik' : 'welkeZin') : 'geenTelefoon', p)}</span>${kies}</div>${wieWand(p, [p])}`;
    }
    const ander = wieAnder(p);
    const weg = wieHier.weg;
    const kant = p.ik ? '.ik' : '';
    const zin = weg ? (ander ? wieT('wandVan', ander) : wieT('wandNiemand', p)) : wieT(`wandVan${kant}`, p);
    const knop = (w) => `<button type="button" data-wie-weg="${w ? '1' : ''}" aria-pressed="${weg === w}">${wieT(w ? 'weg' : 'thuis', p)}</button>`;
    return `${wieTel(p, { klasse: weg ? 'weg' : '' })}<div class="tw-thuis"><b>${wieT(`als${kant}`, p)}</b><div class="tw-soort kort" role="group" aria-label="${wieT(`als${kant}`, p)}">${knop(false)}${knop(true)}</div><span aria-live="polite">${zin}</span></div>${weg ? wieWand(ander, ander ? [ander] : []) : wieWand(p, [p])}`;
  }
  if (p.soort === 'scherm') {
    const twee = wieProfielen().filter((x) => x.soort === 'bewoner').slice(0, 2);
    const kop = twee.length > 1 ? esc(t('inr.wie.tweeThuis', { een: twee[0].naam, twee: twee[1].naam })) : twee.length ? wieT('eenThuis', twee[0]) : '';
    return `<div class="tw-duo${twee.length < 2 ? ' een' : ''}">${twee.map((x) => wieTel(x, { onder: x.naam })).join('')}</div><div class="tw-thuis"><b>${kop}</b><span>${esc(t(twee.length > 1 ? 'inr.wie.begroetTwee' : 'inr.wie.begroetEen'))}</span></div>${wieWand(twee[0] ?? null, twee)}`;
  }
  return `${wieTel(p)}<div class="tw-thuis"><b>${wieT('opBezoek', p)}</b><span>${hoofd ? esc(t('inr.wie.bezoekZin', { hoofd: hoofd.naam, naam: p.naam })) : ''}</span></div>${wieWand(hoofd, [...(hoofd ? [hoofd] : []), p])}`;
}

/* ------------------------------------------------------------- het paneel */

function wieKop(p) {
  const zeker = wieHier.zeker?.id === p.id ? wieHier.zeker : null;
  const titel = p.soort ? wieT(`kop.${p.soort}${p.ik ? '.ik' : ''}`, p) : wieT('kop.geen', p);
  const waarom = zeker
    ? wieT('zeker', p)
    : !p.soort
      ? wieT(p.x.persoon ? 'omdat.persoon' : p.x.lokaal ? 'omdat.lokaal' : 'omdat.geenPersoon', p)
      : !p.account
        ? wieT('omdat.tracker', p)
        : p.hoofd
          ? wieT(p.ik ? 'omdat.hoofd.ik' : 'omdat.hoofd', p)
          : d.bewoners?.ik?.hoofd
            ? esc(t('inr.wie.omdat.altijd'))
            : esc(t('inr.wie.omdat.nietJij', { naam: wieHoofd()?.naam ?? t('jij.deHoofdgebruiker') }));
  const keus = zeker ? `<div class="tw-ja"><button type="button" class="tw-knop" data-wie-niet>${esc(t('inr.wie.niet'))}</button><button type="button" class="tw-knop" data-wie-soort="${zeker.soort}" data-wie-zeker>${esc(t('inr.wie.toch'))}</button></div>` : p.soort && wieMag(p) ? `<div class="tw-soort" role="group" aria-label="${wieT('kop.geen', p)}">${WIE_SOORTEN.map((s) => `<button type="button" data-wie-soort="${s}" aria-pressed="${p.soort === s}">${esc(t(`inr.wie.soort.${s}`))}</button>`).join('')}</div>` : '';
  return `<header class="tw-kop">${wieGezicht(p)}<div><h2>${titel}</h2><p>${waarom}</p></div>${keus}</header>`;
}

function wieUitleg(p) {
  const graden = p.soort === 'bewoner' ? wieGraad(p) : null;
  const zin = (kolom, i) => {
    const basis = `${p.soort}.${kolom}${i + 1}`;
    // Is het doel bekend, dan staat het erbij: "verwarmt het dan naar 21°".
    if (basis === 'bewoner.t1' && graden && !p.ik) return wieT('bewoner.t1.zinGraden', p, { graden });
    return wieT(`${basis}.zin${p.soort === 'bewoner' && p.ik && (kolom === 't' || i === 0) ? '.ik' : ''}`, p);
  };
  const naam = (kolom, i) => {
    const s = `${p.soort}.${kolom}${i + 1}`;
    return wieT(p.soort === 'bewoner' && p.ik && kolom === 'w' && i < 2 ? `${s}.ik` : s, p);
  };
  const kolommen = [['t', WIE_UITLEG[p.soort][0]], ['w', WIE_UITLEG[p.soort][1]]];
  return kolommen.map(([k, iks]) => `<section class="tw-uitleg"><h3>${wieT(`${p.soort}.${k}${p.soort === 'bewoner' && p.ik && k === 't' ? '.ik' : ''}`, p)}</h3>${iks.map((ik, i) => `<div class="tw-punt"><i>${WIE_IK[ik]}</i><div><b>${naam(k, i)}</b><span>${zin(k, i)}</span></div></div>`).join('')}</section>`).join('');
}

/** De drie keuzes naast elkaar, ook bij de eerste keer inloggen gebruikt als voorbeeld van hoe het eruitziet. */
function wieKaarten(p) {
  const voorstel = wieVoorstel(p);
  const hoofd = wieHoofd();
  const beeld = (s) => (s === 'scherm' ? wieWand(hoofd, hoofd ? [hoofd] : []) : wieTel({ ...p, soort: s, id: p.id }));
  const heeft = (s) => `<ul>${WIE_HEEFT.map(([k, wie]) => `<li class="${wie.includes(s) ? 'wel' : 'niet'}">${wie.includes(s) ? WIE_IK.wel : WIE_IK.niet}<span>${esc(t(`inr.wie.heeft.${k}${wie.includes(s) ? '' : '.niet'}`))}</span></li>`).join('')}</ul>`;
  const mag = wieMag(p);
  return `<div class="tw-kies">${WIE_SOORTEN.map((s) => `<button type="button" class="tw-kaart${voorstel === s ? ' voorstel' : ''}" data-wie-soort="${s}" ${mag ? '' : 'disabled'}><span class="tw-beeld">${beeld(s)}</span><b>${esc(t(`inr.wie.soort.${s}`))}${voorstel === s ? ` <em>${esc(t('inr.wie.voorstel'))}</em>` : ''}</b><strong>${esc(t(`inr.wie.kies.${s}`))}</strong><span>${esc(t(`inr.wie.kies.${s}.zin`))}</span>${heeft(s)}</button>`).join('')}</div>`;
}

const wiePaneel = (p) => (p.soort ? `${wieKop(p)}<div class="tw-toneel" data-tw-toneel><svg class="tw-draad" data-tw-draad aria-hidden="true"></svg>${wieToneel(p)}</div><div class="tw-twee">${wieUitleg(p)}</div>` : `${wieKop(p)}${wieKaarten(p)}`);

/** De stap: over de volle breedte, zonder het huis ernaast. Zonder bewoners het gewone voorstel. */
function bewonersStap() {
  if (!wieProfielen().some((p) => p.soort === 'bewoner')) return bewonersHoofd();
  const nu = wieNu();
  const nogOpen = wieProfielen().filter((p) => !p.soort).map((p) => p.naam);
  const let_ = nogOpen.length ? t(nogOpen.length > 1 ? 'inr.wie.nogMeer' : 'inr.wie.nogEen', { naam: nogOpen[0], n: nogOpen.length }) : '';
  const voet = (tekst) => `<div class="voet">${terugKnop()}<p class="tw-let">${esc(tekst)}</p><span class="rechts"><button type="button" class="zachtknop" data-aanpassen>${esc(t('inr.wie.namen'))}</button><button type="button" class="knop knop-licht" data-ja>${esc(t('inr.volgende'))}</button></span></div>`;
  const kop = `<h1 class="kop-2">${esc(t('inr.k.bewKop'))}</h1><p class="uitleg">${esc(t(d.bewoners?.ik?.hoofd ? 'inr.wie.zin' : 'inr.wie.zinKijk'))}</p>`;
  const fout = `<span class="melding-inr${melding.fout ? ' fout' : ''}" data-melding>${esc(melding.tekst)}</span>`;
  return {
    vol: (tel) => {
      if (tel && !wieHier.open) return `${kop}${wieLijst(null)}${fout}${voet(let_)}`;
      if (tel) return `<button type="button" class="zachtknop tw-terug" data-wie-lijst>‹ ${esc(t('inr.k.bewKop'))}</button>${wiePaneel(nu)}${fout}${voet('')}`;
      return `<div class="tw-links">${kop}${wieLijst(nu)}</div><div class="tw-rechts">${wiePaneel(nu)}${fout}</div>${voet(let_)}`;
    },
  };
}

/* ---------------------------------------------------- het huis en de draad */

/** Het eigen huis in elke telefoon en wand, en de draad van wie thuis is naar de wand. */
function tekenBewonersBeeld() {
  const kaart = document.querySelector(`${app.zicht()} [data-kaart]`);
  if (!kaart) return;
  const m = model('bewoners');
  const stil = { ...m, etages: m.etages.map((e) => ({ ...e, kamers: e.kamers.map((k) => ({ ...k, stil: true, temp: null })) })) };
  kaart.querySelectorAll('[data-tw-huis]').forEach((el) => {
    const [breedte, hoogte] = [420, 300];
    if (!window.huisThuis?.teken(el, stil, { soort: 'inrichten', tel: true, breedte, hoogte, huisData: d.huis, zonData: d.zon, opnieuw: teken })) huis.teken(el, stil, { breedte, hoogte, marge: 0.03, zoom: 1 });
    const svg = el.querySelector('svg');
    svg?.removeAttribute('width');
    svg?.removeAttribute('height');
  });
  tekenDraad(kaart);
  const p = wieNu();
  if (p?.soort === 'bewoner') void haalGraden(p);
}

function tekenDraad(kaart) {
  const vak = kaart.querySelector('[data-tw-toneel]');
  const wand = vak?.querySelector('[data-tw-wand]');
  const svg = vak?.querySelector('[data-tw-draad]');
  const p = wieNu();
  if (!vak || !wand || !svg || !p) return;
  // De wand is op een scherm verkleind: de maten in de tekening zijn die van voor het verkleinen.
  const r = vak.getBoundingClientRect();
  const schaal = r.width / (vak.offsetWidth || r.width) || 1;
  const op = (el) => {
    const x = el.getBoundingClientRect();
    return { links: (x.left - r.left) / schaal, boven: (x.top - r.top) / schaal, breed: x.width / schaal };
  };
  const w = op(wand);
  svg.setAttribute('viewBox', `0 0 ${vak.offsetWidth} ${vak.offsetHeight}`);
  // Een gast laat de wand zoals hij is, en zonder telefoon is er nog niets te volgen.
  const geen = p.soort === 'gast' || (p.soort === 'bewoner' && !p.x.aanwezigheid);
  svg.innerHTML = geen ? '' : [...vak.querySelectorAll('[data-tw-tel]:not(.weg)')].map((el, i) => {
    const g = op(el.querySelector('.tw-glas'));
    const [x1, y1, x2, y2] = [g.links + g.breed / 2, g.boven, w.links + w.breed * (0.3 - i * 0.12), w.boven];
    const top = Math.min(y1, y2) - Math.min(30, vak.offsetWidth * 0.05);
    const pad = `M${x1} ${y1} C${x1 + (x2 - x1) * 0.25} ${top} ${x1 + (x2 - x1) * 0.75} ${top} ${x2} ${y2}`;
    return `<g data-kleur="${esc(el.dataset.kleur ?? 'lucht')}"><path d="${pad}" class="licht"/><path d="${pad}" class="stip"/><circle cx="${x2}" cy="${y2}" r="4"/></g>`;
  }).join('');
}

/** Hoe warm deze bewoner het overdag wil, in de eerste kamer die verwarmt. */
async function haalGraden(p) {
  if (wieHier.graden[p.id] !== undefined) return;
  wieHier.graden[p.id] = null;
  try {
    const c = await haal(`api/comfort?bewoner=${encodeURIComponent(p.id)}`);
    const k = (c?.kamers ?? []).find((x) => x.kanVerwarmen) ?? c?.kamers?.[0];
    wieHier.graden[p.id] = k?.modi?.dag?.heat ?? null;
    if (wieHier.graden[p.id] != null) teken();
  } catch {
    // Zonder comfort blijft de zin zonder getal staan.
  }
}

/* ------------------------------------------------------------------ doen */

async function wieStuur(body) {
  if (wieHier.bezig) return false;
  wieHier.bezig = true;
  try {
    const res = await deur('api/bewoners', body);
    const uit = await res.json().catch(() => ({}));
    if (!res.ok) {
      zeg(uit.fout ?? t('w.datLukteNiet'), true);
      return false;
    }
    d.bewoners = uit;
    zeg('');
    return true;
  } catch {
    zeg(t('w.datLukteNiet'), true);
    return false;
  } finally {
    wieHier.bezig = false;
  }
}

async function wieWordt(p, soort, zeker) {
  if (p.soort === soort) return;
  // Een eigen comfort gaat weg als iemand geen bewoner meer is: dat eerst zeggen.
  if (p.soort === 'bewoner' && p.x.comfort === 'eigen' && !zeker) {
    wieHier.zeker = { id: p.id, soort };
    return teken();
  }
  const account = p.naam;
  const waren = new Set(wieProfielen().map((x) => x.id));
  if (await wieStuur({ actie: 'wat', id: p.id, soort })) {
    // Een account krijgt als bewoner een eigen id: dan blijft hij het gekozen profiel.
    const na = wieProfielen();
    wieHier.id = (na.find((x) => x.id === p.id) ?? na.find((x) => !waren.has(x.id)) ?? na.find((x) => x.naam === account))?.id ?? null;
    wieHier.weg = false;
    wieHier.zeker = null;
  }
  teken();
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('button');
  if (!el) return;
  const p = wieNu();
  if (el.dataset.wieKies !== undefined) {
    Object.assign(wieHier, { id: el.dataset.wieKies, open: true, weg: false, zeker: null });
    zeg('');
    teken();
    if (app.telStand()) scrollTo(0, 0);
  } else if (el.hasAttribute('data-wie-lijst')) {
    Object.assign(wieHier, { open: false, zeker: null });
    teken();
  } else if (el.dataset.wieWeg !== undefined) {
    wieHier.weg = el.dataset.wieWeg === '1';
    teken();
  } else if (el.hasAttribute('data-wie-niet')) {
    wieHier.zeker = null;
    teken();
  } else if (el.dataset.wieSoort && p) {
    void wieWordt(p, el.dataset.wieSoort, el.hasAttribute('data-wie-zeker'));
  }
});
document.addEventListener('change', async (e) => {
  if (!e.target.matches?.('[data-wie-bron]') || !e.target.value) return;
  const p = wieNu();
  if (p && (await wieStuur({ actie: 'aanwezigheid', id: p.id, bron: e.target.value }))) teken();
});
