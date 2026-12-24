/*
 * Deel van inrichten.js: Wie woont hier (besluit 433, schetsen Wand-Telefoon-Wand
 * en Tel-Telefoon-Wand). Een gewoon script dat na inrichten-voorstellen.js laadt;
 * de telefoon, de wand en de drie kaarten staan in wiekaarten.js.
 *
 * Eerst een profiel kiezen, dan wat het is (bewoner, scherm of gast), en meteen
 * zien wat dat op de telefoon en op de wand doet. De telefoon en de wand zijn
 * getekend met het eigen huis, de eigen namen en de eigen kleuren.
 */
'use strict';
/* global WIE_IK, WIE_SOORTEN, bewonersHoofd, d, deur, esc, haal, melding, model, teken, terugKnop, wieGezicht, wieGraad, wieGraden, wieHuizen, wieKaarten, wieT, wieTel, wieWand, zeg */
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
};

/** Wat elke soort doet: links op de telefoon, rechts op de wand. De teksten staan bij `inr.wie.<soort>.<kolom><nr>`. */
const WIE_UITLEG = {
  bewoner: [['graden', 'kaarten', 'bel'], ['groet', 'kaarten', 'samen']],
  scherm: [['huis', 'graden', 'sleutel'], ['groet', 'bel', 'praten']],
  gast: [['knop', 'graden', 'wis'], ['groet', 'kaarten', 'huis']],
};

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

function wieLijst(nu) {
  const rij = (p) => `<button type="button" class="tw-rijtje" data-wie-kies="${esc(p.id)}" aria-pressed="${p.id === nu?.id}">${wieGezicht(p)}<span><b>${esc(p.naam)}${p.ik ? ` <small>${esc(t('inr.wie.jij'))}</small>` : ''}</b><em class="${p.soort ? '' : 'mist'}">${esc(t(`inr.wie.soort.${p.soort ?? 'geen'}`))}</em></span></button>`;
  const erbij = d.bewoners?.ik?.soort === 'gast' ? '' : `<a class="tw-rijtje nieuw" href="erbij.html"><i class="tw-g">+</i><span><b>${esc(t('bewoners.toevoegen'))}</b></span></a>`;
  return `<div class="tw-lijst rijen">${wieProfielen().map(rij).join('')}${erbij}</div>`;
}

/* -------------------------------------------------------- telefoon en wand */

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

const wiePaneel = (p) => (p.soort ? `${wieKop(p)}<div class="tw-toneel" data-tw-toneel><svg class="tw-draad" data-tw-draad aria-hidden="true"></svg>${wieToneel(p)}</div><div class="tw-twee">${wieUitleg(p)}</div>` : `${wieKop(p)}${wieKaarten(p, { voorstel: wieVoorstel(p), hoofd: wieHoofd(), mag: wieMag(p) })}`);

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
  wieHuizen(kaart, model('bewoners'), d.huis, d.zon, teken);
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
  if (wieGraden[p.id] !== undefined) return;
  wieGraden[p.id] = null;
  try {
    const c = await haal(`api/comfort?bewoner=${encodeURIComponent(p.id)}`);
    const k = (c?.kamers ?? []).find((x) => x.kanVerwarmen) ?? c?.kamers?.[0];
    wieGraden[p.id] = k?.modi?.dag?.heat ?? null;
    if (wieGraden[p.id] != null) teken();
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
