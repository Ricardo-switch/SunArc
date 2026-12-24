/*
 * SunArc op je telefoon (besluit 441, schets Wand-Losse-App en Tel-Losse-App):
 * een eigen icoon, zonder Home Assistant eromheen.
 *
 * De weg is altijd dezelfde drie stukken: in Home Assistant, een veilig adres,
 * op je telefoon. SunArc kijkt zelf wat er al staat (api/losse-app) en slaat
 * dat over. Zolang er iets mist, kijkt hij elke paar tellen opnieuw, zodat een
 * stap die je in Home Assistant doet hier vanzelf een vinkje krijgt.
 *
 * Het eerste stuk is de koppeling met één knop (koppelen.js). Bij het adres
 * kies je Nabu Casa of Tailscale. Alleen een beheerder doet die twee; een ander
 * ziet meteen de code, of wie het klaarzet.
 */
'use strict';
/* global koppelen, losseDelen */

const { haal, deur } = app;
const { esc, metHtml, pad, vul, letOp, punten, nummer } = losseDelen;

/** Wat de dienst zegt; undefined is nog niet gevraagd, null is niet te lezen. */
let v;
let koppeling = null;
let bewoners = null;
let sessie = null;
/** Nabu Casa of Tailscale, zolang er nog geen adres is. */
let gekozen = null;
/** De stap die de bezoeker zelf opende, en wat hij intypte of kreeg als fout. */
let openStap = null;
let getypt = '';
let fout = null;
let bezig = false;
let code = false;
/** Het blad Ander adres, als er al een is. */
let wijzig = false;
/** Staat Al een eigen adres open. */
let hebOpen = false;

/** Wat SunArc niet kan zien, zegt de bewoner zelf, per stap. */
const HTTPS_GEDAAN = 'sc-tailscale-https';
const DEEL_GEDAAN = 'sc-tailscale-deel';
const android = /android/i.test(navigator.userAgent);
const apple = /iphone|ipad/i.test(navigator.userAgent);

/** Het adres waarmee je Home Assistant nu opent, als dat er een met https is; anders null. */
function dezeHerkomst() {
  if (!app.inHA()) return null;
  try {
    const u = new URL(/** @type {Window} */ (window.top).location.origin);
    return u.protocol === 'https:' && u.hostname.includes('.') && !/\.(local|localhost)$/.test(u.hostname) ? u.origin : null;
  } catch {
    return null;
  }
}
const gedaan = (stap) => {
  try {
    return localStorage.getItem(stap) === '1';
  } catch {
    return false;
  }
};

/** Waar dit huis is: laden, ha (de koppeling), adres of klaar; een eigen server heeft zijn eigen adres. */
function plaats() {
  if (v === undefined) return 'laden';
  if (v === null) return 'mis';
  if (v.soort === 'eigen') return 'eigen';
  if (wijzig) return 'adres';
  if (v.url) return 'klaar';
  return v.klaar ? 'adres' : 'ha';
}

/* ------------------------------------------------------- in Home Assistant */

function haVorm() {
  const s = koppelen.stand(koppeling);
  if (s === 'hacs') return `<p class="la-lead">${esc(t('la.haLead'))}</p>${letOp(t('la.hacs'))}${kijkt()}`;
  // De koppeling klopt volgens de add-on, maar Home Assistant kent de bladzijde nog niet.
  if (s === 'klaar') return `<p class="la-lead">${esc(t('la.haLead'))}</p>${letOp(esc(t('la.haWacht')))}<div class="la-knoppen">${naarHA('/config/system')}${kijkt()}</div>`;
  return `<p class="la-lead">${esc(t('la.haLead'))}</p>${koppelen.inhoud(koppeling)}`;
}

/* -------------------------------------------------------- een veilig adres */

const kijkt = () => `<span class="la-kijkt"><i></i>${esc(t('la.kijkt'))}</span>`;
/** Een knop naar een scherm van Home Assistant; buiten Home Assistant zegt het pad genoeg. */
const naarHA = (padHA) => (app.inHA() ? `<button type="button" class="knop knop-licht" data-la-ha="${esc(padHA)}">${esc(t('la.openHA'))}</button>` : '');

function kiezen() {
  const kaart = (soort, rij) => `<button type="button" class="la-kaart" data-la-kies="${soort}"><h3>${esc(t(`la.via.${soort === 'ts' ? 'tailscale' : soort}`))}</h3><span class="voor">${esc(t(`la.${soort}.voor`))}</span>${punten(rij.map((goed, i) => [goed, `la.${soort}.${i + 1}`]))}<span class="knop${soort === 'nabu' ? ' knop-licht' : ''}">${esc(t(`la.${soort}.kies`))}</span></button>`;
  return `<p class="la-lead">${esc(t('la.geenLead'))}</p>
    <div class="la-keus">${kaart('nabu', [1, 1, 1, 0])}${kaart('ts', [1, 1, 0, 0])}</div>
    <details class="la-heb"${hebOpen ? ' open' : ''}><summary>${esc(t('la.heb.kop'))}</summary><p>${esc(t('la.heb.zin'))}</p>${adresVeld('https://thuis.jouwdomein.nl')}</details>`;
}

/** Het adres zelf geven: wat je nu gebruikt met één tik, of plakken. */
function adresVeld(voorbeeld) {
  const deze = dezeHerkomst();
  const mis = fout ? `<span class="fout" role="alert">${esc(t(`la.adres.${fout}`, { voorbeeld }))}</span>` : '';
  const meteen = deze ? `<p class="geen-marge">${metHtml('la.adres.deze', { adres: deze.replace('https://', '') })}</p><div class="la-knoppen"><button type="button" class="knop knop-licht" data-la-adres="${esc(deze)}" ${bezig ? 'disabled' : ''}>${esc(t('la.adres.bewaar'))}</button></div>` : '';
  return `${meteen}<div class="la-veld"><label for="la-adres">${esc(t('la.adres.label'))}</label><input class="invoer" id="la-adres" data-la-typ type="url" inputmode="url" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="${esc(voorbeeld)}" value="${esc(getypt)}"><button type="button" class="knop${deze ? '' : ' knop-licht'}" data-la-bewaar ${bezig ? 'disabled' : ''}>${esc(t('la.adres.bewaar'))}</button></div>${mis}`;
}

/** De stappen naar een adres: [kop, af, inhoud]. Wat SunArc zelf ziet, krijgt vanzelf een vinkje. */
function stappenVan(soort) {
  const zin = (k, p) => `<p>${metHtml(k, p)}</p>`;
  const knoppen = (...delen) => `<div class="la-knoppen">${delen.join('')}</div>`;
  if (soort === 'nabu') {
    return [
      ['la.s.cloud', v.nabu?.ingelogd === true, `${zin('la.s.cloudZin')}${pad('la.s.cloudPad')}${knoppen(naarHA('/config/cloud'), kijkt())}`],
      ['la.s.afstand', v.nabu?.opAfstand === true, `${zin('la.s.afstandZin')}${knoppen(naarHA('/config/cloud'), kijkt())}`],
    ];
  }
  const ts = v.tailscale;
  const poort = ts && ts.poort !== 443 ? ts.poort : null;
  // Deelt Tailscale al? Dat zegt de add-on, of je opent Home Assistant nu via dat adres, of je tikte op Gedaan.
  const deelt = ts?.deelt === true || (ts?.deelt == null && (/\.ts\.net(:\d+)?$/.test(dezeHerkomst() ?? '') || gedaan(DEEL_GEDAAN)));
  const website = `<a class="knop knop-licht" href="https://login.tailscale.com/admin/dns" target="_blank" rel="noopener">${esc(t('la.openTs'))}</a>`;
  return [
    ['la.s.addon', ts?.draait === true, `${zin('la.s.addonZin')}${pad('la.s.addonPad')}${knoppen(naarHA('/config/app/a0d7b954_tailscale/info'), kijkt())}`],
    // Dit staat op de website van Tailscale; deelt Tailscale al, dan is het gedaan.
    ['la.s.https', gedaan(HTTPS_GEDAAN) || deelt, `${zin('la.s.httpsZin')}${pad('la.s.httpsPad')}${knoppen(website, `<button type="button" class="knop" data-la-gedaan="${HTTPS_GEDAAN}">${esc(t('la.gedaan'))}</button>`)}`],
    ['la.s.door', v.doorgelaten === true && !v.bevestigen, v.bevestigen ? `${letOp(t('la.s.bevestig'))}${knoppen(naarHA('/config/network'), kijkt())}` : `${zin('la.s.doorZin')}${pad('la.s.doorPad')}${vul([['Trust X-Forwarded-For', t('la.s.doorAan')], ['Trusted proxies', '127.0.0.1']])}${knoppen(naarHA('/config/network'), kijkt())}`],
    ['la.s.deel', deelt, `${zin('la.s.deelZin')}${ts?.deelt == null ? zin('la.s.deelZelf') : ''}${pad('la.s.deelPad')}${vul([['share_homeassistant', 'serve']])}${knoppen(naarHA('/config/app/a0d7b954_tailscale/config'), ts?.deelt == null ? `<button type="button" class="knop" data-la-gedaan="${DEEL_GEDAAN}">${esc(t('la.gedaan'))}</button>` : kijkt())}`],
    ['la.s.adres', false, `${ts?.open ? letOp(t('la.s.funnel')) : ''}${zin('la.s.adresZin')}${poort ? zin('la.s.adresPoort', { poort: String(poort) }) : ''}${adresVeld(`https://homeassistant.jouwnet.ts.net${poort ? `:${poort}` : ''}`)}`],
  ];
}
function stappen(soort) {
  const lijst = stappenVan(soort);
  const eerste = lijst.findIndex(([, af]) => !af);
  const nu = openStap ?? eerste;
  return `<ol class="la-stappen">${lijst.map(([k, af, inhoud], i) => `<li class="la-stap${af ? ' af' : ''}${i === nu ? ' open' : ''}"><button type="button" data-la-stap="${i}" aria-expanded="${i === nu}">${nummer(i + 1, af)}${esc(t(k))}<span class="hoe">${af ? esc(t('la.stapKlaar')) : ''}</span></button>${i === nu ? `<div class="in">${inhoud}</div>` : ''}</li>`).join('')}</ol>`;
}

function adresVorm() {
  if (wijzig) return `<p class="la-lead">${esc(t('la.heb.zin'))}</p>${adresVeld('https://thuis.jouwdomein.nl')}<div class="la-knoppen"><button type="button" class="knop" data-la-wijzig="nee">${esc(t('la.annuleer'))}</button><button type="button" class="knop" data-la-weg>${esc(t('la.adres.weg'))}</button></div>`;
  // Half klaar is ook gekozen: dan niet opnieuw vragen.
  const soort = gekozen ?? (v.nabu?.ingelogd ? 'nabu' : v.tailscale?.draait ? 'ts' : null);
  if (soort !== 'nabu' && soort !== 'ts') return kiezen();
  const computer = app.telStand() ? '' : ` ${esc(t('la.computer'))}`;
  return `<p class="la-lead">${esc(t(`la.${soort}Lead`))}${computer}</p>${stappen(soort)}<div class="la-knoppen"><button type="button" class="knop" data-la-kies="">${esc(t('la.anders'))}</button></div>`;
}

/* ----------------------------------------------------------- op je telefoon */

/** De knop op de telefoon zelf: zetten, of de browser openen waar dat kan. */
function hierKnop(url) {
  if (app.losseApp() || app.geinstalleerd()) return `<p class="la-goed">${losseDelen.vink}<span>${esc(t('la.staatErop'))}</span></p>`;
  if (app.kanInstalleren()) return `<button type="button" class="knop knop-licht la-knop" data-la-installeer>${esc(t('la.zetHier'))}</button><p class="mini geen-marge">${esc(t('la.hierZin'))}</p>`;
  if (!app.inHA()) return '';
  // De app van Home Assistant is geen browser: Android opent Chrome, een iPhone Safari.
  const doel = android ? `intent://${url.replace('https://', '')}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end` : url;
  return `<a class="knop knop-licht la-knop" href="${esc(doel)}" target="_blank" rel="noopener">${esc(t(android ? 'la.openChrome' : apple ? 'la.openSafari' : 'la.openBrowser'))}</a><p class="mini geen-marge">${esc(t('la.browserZin'))}</p>`;
}

function klaarVorm(url, via, zetZin = 'la.doe.zetZin') {
  const let_ = `${letOp(t('la.houdHA'))}${via === 'tailscale' ? letOp(esc(t('la.tsTel'))) : ''}`;
  const mag = losseDelen.magKlaarzetten(bewoners, sessie) && v.soort === 'ha';
  const wijzigKnop = mag && !v.eigenPoort ? `<button type="button" class="knop" data-la-wijzig="ja">${esc(t('la.adres.wijzig'))}</button>` : '';
  if (app.telStand()) {
    return `<p class="la-lead">${esc(t('la.lead'))}</p>${hierKnop(url)}${let_}
      <div class="la-huisgenoot"><b>${esc(t('la.ander.kop'))}</b>${code ? losseDelen.qr(url) : ''}
        <div class="la-knoppen"><button type="button" class="knop" data-la-code>${esc(t(code ? 'la.ander.verberg' : 'la.ander.toon'))}</button><button type="button" class="knop" data-la-kopieer="${esc(url)}">${esc(t('la.kopieerLink'))}</button>${bewoners?.ik?.soort === 'gast' ? '' : `<a class="knop" href="erbij.html">${esc(t('bewoners.toevoegen'))}</a>`}${wijzigKnop}</div>
        <p class="mini geen-marge">${esc(t('la.ander.zin'))}</p></div>`;
  }
  return `<p class="la-lead">${esc(t('la.lead'))}</p>
    <div class="la-klaar"><div class="la-code">${losseDelen.qr(url)}</div>${losseDelen.doe([[esc(t('la.doe.scan')), esc(t('la.doe.scanZin'))], [esc(t('la.doe.zet')), esc(t(zetZin))], [esc(t('la.doe.log')), esc(t('la.doe.logZin'))]])}${losseDelen.foon()}</div>
    ${let_}${losseDelen.adresRij(url, t(`la.adresVia.${via}`))}${wijzigKnop ? `<div class="la-knoppen">${wijzigKnop}</div>` : ''}`;
}

/** Een eigen server, zoals een NAS: SunArc staat daar op zijn eigen adres. */
function eigenVorm() {
  if (location.protocol !== 'https:') return `<p class="la-lead">${esc(t('la.eigen.https'))}</p>`;
  return klaarVorm(losseDelen.adresHier(), 'thuis', 'la.doe.zetZinBrowser');
}

/** Wie het klaarzet, voor iemand die dat zelf niet mag. */
function magNietVorm() {
  const hoofd = (bewoners?.bewoners ?? []).find((b) => b.hoofd && !b.ik)?.naam;
  return `<p class="la-lead">${esc(hoofd ? t('la.magNietNaam', { naam: hoofd }) : t('la.magNiet'))}</p>`;
}

/* ----------------------------------------------------------------- tekenen */

/** Terug naar waar je vandaan kwam: Profiel op de telefoon, anders Instellingen of Inrichten. */
function terug() {
  if (app.telStand() && !/instellingen\.html/.test(document.referrer)) return { href: 'jij.html', naam: t('la.naarProfiel') };
  const k = app.terugknop();
  return { href: k.href, naam: t(k.sleutel) };
}

let vorige = '';
function tekenNu() {
  app.schaal();
  const p = plaats();
  const mag = losseDelen.magKlaarzetten(bewoners, sessie);
  const nu = { ha: 0, adres: 1 }[p] ?? 2;
  const via = v?.via ? t(`la.via.${v.via}`) : null;
  const eigen = p === 'eigen' || p === 'laden' || p === 'mis' || (!mag && nu < 2);
  const weg = eigen
    ? [{ naam: t('la.weg.tel'), zin: t('la.weg.elke') }]
    : [
        { naam: t('la.weg.ha'), zin: t(nu > 0 ? 'la.weg.klaar' : 'la.weg.eenKeer') },
        { naam: t('la.weg.adres'), zin: nu > 1 ? (via && !v.eigenPoort ? t('la.weg.klaarVia', { via }) : t('la.weg.klaar')) : t(nu === 1 ? 'la.weg.nogKiezen' : 'la.weg.daarna') },
        { naam: t('la.weg.tel'), zin: t(nu === 2 ? 'la.weg.elke' : 'la.weg.laatste') },
      ];
  const inhoud =
    p === 'laden' ? `<p class="la-lead">${esc(t('la.laadt'))}</p>`
    : p === 'mis' ? `<p class="la-lead">${esc(t('la.laadMis'))}</p><div class="la-knoppen"><button type="button" class="knop knop-licht" data-la-opnieuw>${esc(t('la.opnieuw'))}</button></div>`
    : p === 'eigen' ? eigenVorm()
    : p === 'klaar' ? klaarVorm(v.url, v.eigenPoort ? 'thuis' : v.via)
    : !mag ? magNietVorm()
    : p === 'ha' ? haVorm()
    : adresVorm();
  const kop = p === 'ha' && mag ? koppelen.kop(koppeling) : t(eigen ? 'la.weg.tel' : ['la.weg.ha', 'la.weg.adres', 'la.weg.tel'][nu]);
  losseDelen.pagina({ titel: t('la.kop'), terug: terug(), stappen: weg, nu: eigen ? 0 : nu, kop: app.telStand() && p === 'klaar' ? '' : kop, inhoud });
}
const teken = app.gebundeld(tekenNu);

/** Alleen opnieuw tekenen als er iets veranderde, en nooit terwijl iemand typt. */
function tekenAlsAnders() {
  const nu = JSON.stringify([v, koppeling, bewoners?.ik, sessie?.rol]);
  if (nu === vorige) return;
  vorige = nu;
  if (!document.activeElement?.matches?.('[data-la-typ]')) teken();
}

async function laad() {
  const [a, b, s, k] = await Promise.allSettled([
    haal('api/losse-app'),
    bewoners ? Promise.resolve(bewoners) : haal('api/bewoners'),
    sessie ? Promise.resolve(sessie) : haal('api/sessie'),
    v === undefined || plaats() === 'ha' ? fetch('api/integratie', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)) : Promise.resolve(koppeling),
  ]);
  // Even geen antwoord (Home Assistant start opnieuw): dan blijft staan wat er stond.
  if (a.status === 'fulfilled') v = a.value;
  else if (v === undefined) v = null;
  if (b.status === 'fulfilled') bewoners = b.value;
  if (s.status === 'fulfilled') sessie = s.value;
  if (k.status === 'fulfilled') koppeling = k.value;
  tekenAlsAnders();
}

/* Kijken of een stap gelukt is, zolang er iets mist. */
let klok = 0;
function kijk() {
  clearTimeout(klok);
  klok = setTimeout(async () => {
    if (document.visibilityState === 'visible' && ['ha', 'adres'].includes(plaats()) && !bezig && !wijzig) await laad();
    kijk();
  }, 5000);
}

async function bewaar(adres) {
  bezig = true;
  fout = null;
  teken();
  try {
    const res = await deur('api/losse-app', { adres });
    const uit = await res.json().catch(() => null);
    if (res.ok) {
      v = uit;
      getypt = '';
      wijzig = false;
      openStap = null;
    } else fout = ['geenAdres', 'anders'].includes(uit?.reden) ? uit.reden : 'fout';
  } catch {
    fout = 'fout';
  } finally {
    bezig = false;
    teken();
  }
}
/** Wat er geplakt is; staat Tailscale op een andere poort, dan komt die erachter. */
function uitVeld() {
  const poort = v.tailscale?.deelt && v.tailscale.poort !== 443 ? v.tailscale.poort : null;
  const s = getypt.trim();
  return poort && /\.ts\.net\/?$/i.test(s) ? `${s.replace(/\/$/, '')}:${poort}` : s;
}

document.addEventListener('input', (e) => {
  const el = /** @type {HTMLInputElement} */ (e.target);
  if (el.matches('[data-la-typ]')) getypt = el.value;
});
// Openklappen blijft zo als de pagina zich opnieuw tekent; toggle bubbelt niet.
document.addEventListener('toggle', (e) => {
  const el = /** @type {HTMLDetailsElement} */ (e.target);
  if (el.matches?.('.la-heb')) hebOpen = el.open;
}, true);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && /** @type {HTMLElement} */ (e.target).matches?.('[data-la-typ]')) void bewaar(uitVeld());
});
document.addEventListener('click', async (e) => {
  const knop = /** @type {HTMLButtonElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('button'));
  if (!knop) return;
  const d = knop.dataset;
  if (d.laKies !== undefined) {
    gekozen = d.laKies || 'geen';
    openStap = null;
    fout = null;
    teken();
    if (app.telStand()) scrollTo(0, 0);
  } else if (d.laStap !== undefined) {
    openStap = Number(d.laStap);
    teken();
  } else if (d.laGedaan) {
    try {
      localStorage.setItem(d.laGedaan, '1');
    } catch {
      // Dan staat de stap er de volgende keer weer.
    }
    openStap = null;
    teken();
  } else if (d.laHa) {
    app.onthoudPagina('losseapp.html');
    if (!app.naarHAScherm(d.laHa)) app.vergeetPagina();
  } else if (d.laAdres) void bewaar(d.laAdres);
  else if (knop.hasAttribute('data-la-bewaar')) void bewaar(uitVeld());
  else if (d.laWijzig) {
    wijzig = d.laWijzig === 'ja';
    fout = null;
    teken();
  } else if (knop.hasAttribute('data-la-weg')) void bewaar(null);
  else if (knop.hasAttribute('data-la-code')) {
    code = !code;
    teken();
  } else if (knop.hasAttribute('data-la-installeer')) {
    await app.installeer();
    teken();
  } else if (knop.hasAttribute('data-la-opnieuw')) {
    v = undefined;
    vorige = '';
    teken();
    void laad();
  } else if (knop.hasAttribute('data-koppel')) {
    // Koppelen met één knop (besluit 202): alleen na deze tik herstart Home Assistant.
    knop.disabled = true;
    app.onthoudPagina('losseapp.html');
    koppeling = (await koppelen.start()) ?? koppeling;
    teken();
  }
});
addEventListener('sc-installeer', teken);
addEventListener('standwissel', teken);

app.start('instellingen');
teken();
void laad();
kijk();
