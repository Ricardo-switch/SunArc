/*
 * Praten met je huis (besluit 444, schets Wand-Tel-Praten-Stappen), in de stijl
 * van Iemand toevoegen. Vier stappen: waar de stem vandaan komt, wat daarvoor
 * nog nodig is in Home Assistant, welke stem, en proberen. Wat er al staat,
 * slaat hij over. Daarna een overzicht, met alles wat je kunt wijzigen.
 *
 * De stap staat achter # in het adres, zodat de terugknop van de telefoon werkt:
 * #hoe, #nodig/<soort>, #stem/<soort>, #proef/<soort> en #klaar. De soort is
 * huis (Piper), google, apparaat of anders (een andere dienst uit Home Assistant).
 */
'use strict';
/* global losseDelen */

const { haal, deur } = app;
const { esc, vink, min, nummer, pad } = losseDelen;

/** api/stemmen; undefined is nog niet gevraagd, null is niet te lezen. */
let stemmen;
let functies = null;
let geslacht = null;
/** Welke stap bij Wat er nodig is open staat, en op welke SunArc wacht. */
let openStap = null;
let wacht = null;
/** De stem die nu als voorbeeld klinkt. */
let klinkt = null;
let speler = null;
let fout = '';
/** Staat de uitleg over een andere dienst open. */
let ander = false;
/** Proberen: rust, luistert, denkt of praat; wat je zei en wat het huis zei. */
let zonStand = 'rust';
let gezegd = '';
let antwoord = '';
let verstaan = false;
let gehoord = false;
/** De microfoon mocht niet: dan stelt SunArc de vraag zelf, zodat je de stem toch hoort. */
let geenMic = false;
let ronde = null;

const SOORTEN = { huis: ['whisper', 'piper'], google: ['whisper', 'google'], apparaat: [], anders: [] };
const VAN_OPTIE = { hd: 'google', gemini: 'google', huis: 'huis', anders: 'anders', apparaat: 'apparaat' };

const plek = () => {
  const [stap, soort] = decodeURIComponent(location.hash.slice(1)).split('/');
  return { stap: stap || null, soort: soort && soort in SOORTEN ? soort : null };
};
const naar = (stap, soort = null, vervang = false) => {
  const h = `#${soort ? `${stap}/${soort}` : stap}`;
  if (vervang) location.replace(h);
  else location.hash = h;
};

const opties = () => stemmen?.opties ?? [];
const van = (soort) => opties().filter((o) => VAN_OPTIE[o.soort] === soort);
const er = (dienst) => stemmen?.diensten?.[dienst]?.er === true;
const mist = (soort) => SOORTEN[soort].filter((d) => !er(d));
/** De stem die nu spreekt: de keuze, of vanzelf (besluit 212). */
function gekozen() {
  const lijst = opties();
  return lijst.find((o) => o.id === stemmen?.gekozen) ?? lijst.find((o) => o.id.startsWith(`${stemmen?.nu ?? '-'}|`)) ?? lijst.find((o) => o.soort === 'apparaat') ?? null;
}
const kenmerk = (o) => o.kenmerk?.[taal.code] ?? o.kenmerk?.nl ?? '';
/** De keuzes van Functies, zoals ze gelden. */
const praten = () => (functies?.instellingen ?? functies?.voorstel)?.praten ?? null;

/* ------------------------------------------------- waar hij vandaan komt */

const golf = (x, y, kleur, n = 9, h = 40) =>
  Array.from({ length: n }, (_, i) => {
    const v = h * [0.35, 0.7, 0.5, 1, 0.8, 0.95, 0.45, 0.75, 0.3][i % 9];
    return `<rect class="ps-golf" style="animation-delay:${-i * 0.23}s" x="${x + i * 9}" y="${y - v / 2}" width="5" height="${v}" rx="2.5" fill="${kleur}"/>`;
  }).join('');
const beeld = (binnen) => `<svg viewBox="0 0 260 150" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${binnen}</svg>`;
const BEELD = {
  huis: beeld(`<g fill="none" stroke="var(--mint)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path d="M56 70 130 20l74 50"/><path d="M70 62v70h120V62" fill="rgb(110 231 183 / 0.08)"/></g>${golf(92, 98, 'var(--mint)')}`),
  google: beeld(`<g fill="none" stroke="var(--zacht)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"><path d="M22 96 62 68l40 28"/><path d="M31 91v39h62V91" fill="rgb(255 255 255 / 0.05)"/></g><path d="M156 74a24 24 0 0 1 4-47 33 33 0 0 1 62 7 21 21 0 0 1-2 40z" fill="rgb(111 211 255 / 0.12)" stroke="var(--ijs)" stroke-width="3" stroke-linejoin="round"/>${golf(151, 51, 'var(--ijs)', 9, 28)}<path d="M108 104c30 8 62 2 78-20" fill="none" stroke="var(--ijs)" stroke-width="2.5" stroke-dasharray="2 8" stroke-linecap="round"/>`),
  apparaat: beeld(`<rect x="56" y="24" width="148" height="100" rx="14" fill="rgb(143 134 255 / 0.1)" stroke="var(--violet)" stroke-width="3"/>${golf(92, 74, 'var(--violet)', 9, 46)}`),
};
/** Per soort drie punten: goed (1) of om te weten (0). */
const PUNTEN = { huis: [1, 1, 0], google: [1, 1, 0], apparaat: [1, 0, 0] };

function hoeVorm() {
  const kaart = (id) => {
    const al = id !== 'apparaat' && !mist(id).length;
    const lijst = PUNTEN[id].map((goed, i) => `<li class="${goed ? 'wel' : 'niet'}">${goed ? vink : min}<span>${esc(t(`pr.${id}.${i + 1}`))}</span></li>`).join('');
    return `<button type="button" class="tw-kaart" data-pr-soort="${id}"><span class="ps-beeld">${BEELD[id]}</span><b>${esc(t(`pr.${id}`))}${al ? ` <em>${esc(t('pr.alEr'))}</em>` : ''}</b><strong>${esc(t(`pr.${id}.wat`))}</strong><ul>${lijst}</ul></button>`;
  };
  const anders = [...new Set(van('anders').map((o) => kenmerk(o)))];
  const regel = van('anders').length
    ? `<button type="button" class="knop" data-pr-soort="anders">${esc(t('pr.anders.kies'))} ›</button>`
    : `<button type="button" class="knop" data-pr-ander aria-expanded="${ander}">${esc(t('pr.anders.hoe'))}</button>`;
  return `<p class="la-lead">${esc(t('pr.hoe.lead'))}</p><div class="ps-kies">${['huis', 'google', 'apparaat'].map(kaart).join('')}</div>
    <div class="ps-ander"><span>${esc(ander && !anders.length ? t('pr.anders.uitleg') : t('pr.anders.zin'))}</span>${regel}</div>${foutRegel()}`;
}
const foutRegel = () => (fout ? `<span class="fout" role="alert">${esc(fout)}</span>` : '');

/* --------------------------------------------------------- wat er nodig is */

function nodigVorm(soort) {
  const lijst = SOORTEN[soort];
  const open = openStap && !er(openStap) ? openStap : lijst.find((d) => !er(d));
  const stap = (d, i) => {
    const af = er(d);
    const op = d === open && !af;
    const zinnen = d === 'google' ? ['pr.doe.google.1', 'pr.doe.google.2', 'pr.doe.google.3'] : [`pr.doe.${d}.1`, 'pr.doe.start'];
    const knop = app.inHA() ? `<button type="button" class="knop knop-licht" data-pr-ha="${d}">${esc(t(`pr.open.${d}`))} ›</button>` : '';
    const sleutel = d === 'google' ? `<a class="knop" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">${esc(t('pr.sleutel'))} ›</a>` : '';
    const binnen = op
      ? `<div class="in">${zinnen.map((k) => `<p>${esc(t(k))}</p>`).join('')}${app.inHA() ? '' : pad(`pr.pad.${d}`)}<div class="la-knoppen">${sleutel}${knop}${wacht === d || !app.inHA() ? `<span class="la-kijkt"><i></i>${esc(t('kz.gids.kijkt'))}</span>` : ''}</div></div>`
      : '';
    return `<li class="la-stap${af ? ' af' : ''}${op ? ' open' : ''}"><button type="button" data-pr-open="${d}" aria-expanded="${op}">${nummer(i + 1, af)}<span>${esc(t(`pr.stap.${d}`))}</span><span class="hoe">${esc(af ? t('kz.klaar') : op ? '' : t('pr.nogTeDoen'))}</span></button>${binnen}</li>`;
  };
  // De stem is er al, alleen Whisper niet: dan kan hij alvast gekozen worden.
  const verder = mist(soort).every((d) => d === 'whisper') ? `<div class="ps-voet"><span></span><button type="button" class="knop" data-pr-naar="stem">${esc(t('pr.zonderWhisper'))} ›</button></div>` : '';
  return `<p class="la-lead">${esc(t('pr.nodig.lead'))}</p><ul class="la-stappen">${lijst.map(stap).join('')}</ul>${verder}`;
}

/* ---------------------------------------------------------------- de stem */

const SPEEL = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
const GOLF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path class="ps-golf" d="M5 9v6M10 5v14M15 8v8M20 10v4"/></svg>';

function stemVorm(soort) {
  const alle = van(soort);
  const nu = gekozen();
  const beide = ['vrouw', 'man'].every((g) => alle.some((o) => o.geslacht === g));
  geslacht ??= alle.find((o) => o.id === nu?.id)?.geslacht ?? 'vrouw';
  const lijst = beide ? alle.filter((o) => o.geslacht === geslacht || o.geslacht == null) : alle;
  const kies = beide
    ? `<div class="tw-soort" role="group" aria-label="${esc(t('functies.stem.geslacht'))}">${['vrouw', 'man'].map((g) => `<button type="button" data-pr-geslacht="${g}" aria-pressed="${g === geslacht}">${esc(t(`functies.stem.${g}`))}</button>`).join('')}</div>`
    : '';
  const stem = (o) => {
    const deze = o.id === nu?.id;
    return `<button type="button" class="ps-stem" data-pr-stem="${esc(o.id)}" aria-pressed="${deze}"><i>${klinkt === o.id ? GOLF : SPEEL}</i><span><b>${esc(o.naam)}</b><span>${esc(kenmerk(o))}</span></span>${deze ? `<span class="gekozen">${esc(t('pr.gekozen'))}</span>` : ''}</button>`;
  };
  const hier = lijst.some((o) => o.id === nu?.id) || alle.some((o) => o.id === nu?.id);
  const verder = hier ? `<button type="button" class="knop knop-licht" data-pr-naar="proef">${esc(t('pr.verderMet', { naam: nu.naam }))} ›</button>` : '';
  const gratis = alle.some((o) => o.soort === 'gemini') ? `<p class="mini geen-marge">${esc(t('pr.gemini'))}</p>` : '<span></span>';
  return `<div class="ps-kopregel"><p class="la-lead">${esc(t('pr.stem.lead'))}</p>${kies}</div><div class="ps-stemmen">${lijst.map(stem).join('')}</div>${foutRegel()}<div class="ps-voet">${gratis}${verder}</div>`;
}

/** Een stem laten horen: uit Home Assistant, of die van dit apparaat. */
function speel(o) {
  speler?.pause();
  window.speechSynthesis?.cancel();
  klinkt = o.id;
  const zin = stemmen.voorbeeld?.[taal.code] ?? stemmen.voorbeeld?.nl ?? '';
  const uit = (mis = '') => {
    if (klinkt !== o.id) return;
    klinkt = null;
    if (mis) fout = t(mis);
    teken();
  };
  speler = new Audio(`api/stem?tekst=${encodeURIComponent(zin)}&taal=${taal.code}&keuze=${encodeURIComponent(o.id)}`);
  speler.onended = () => uit();
  speler.onerror = () => uit('functies.stem.lukteNiet');
  // Een geluid dat niet kan, meldt zich ook bij onerror; een tik die geen geluid mag geven, zwijgt.
  speler.play().catch((e) => e?.name === 'NotAllowedError' && uit());
}

/** De stem kiezen: bij Functies bewaard, voor het hele huis. Waar als het lukte. */
async function kies(id) {
  if (stemmen.gekozen === id) return true;
  const was = stemmen.gekozen;
  stemmen = { ...stemmen, gekozen: id };
  fout = '';
  teken();
  try {
    functies = await haal('api/functies');
    const nu = functies.instellingen ?? functies.voorstel;
    const res = await deur('api/functies', { ...nu, praten: { ...nu.praten, stemKeuze: id } });
    if (res?.ok) {
      functies = await res.json();
      window.luisteren?.stemOpnieuw?.();
      return true;
    }
    fout = res?.status === 403 ? t('groep.beheerder') : ((await res?.json().catch(() => null))?.fout ?? t('groep.nietBewaard'));
  } catch {
    fout = t('groep.nietBewaard');
  }
  stemmen = { ...stemmen, gekozen: was };
  teken();
  return false;
}

/* --------------------------------------------------------------- proberen */

/** Kan dit scherm je horen: via Whisper in huis, of via de browser. */
const hoort = () => (geenMic ? null : er('whisper') && window.luisteren?.kan() ? 'huis' : praten()?.verstaan !== false && window.luisteren?.kanBrowser() ? 'browser' : null);
const wie = () => {
  const o = gekozen();
  return !o || o.soort === 'apparaat' ? t('pr.wie.apparaat') : t(`pr.wie.${VAN_OPTIE[o.soort]}`, { naam: o.naam, dienst: kenmerk(o) });
};

function proefVorm() {
  const kan = hoort();
  const zegt = { luistert: 'pr.proef.luistert', denkt: 'pr.proef.denkt', praat: 'pr.proef.praat' }[zonStand] ?? (antwoord ? 'functies.praten.nogEens' : kan ? 'pr.proef.tik' : 'pr.proef.tikHoor');
  const check = (goed, naam, zin) => `<li>${goed ? vink : min}${esc(naam)} <span>${esc(zin)}</span></li>`;
  const gesprek = antwoord || gezegd
    ? `<p class="ps-jij">${esc(gezegd ? `"${gezegd}"` : '')}</p><p class="ps-huis">${esc(antwoord)}</p>`
    : `<p class="ps-jij">${esc(t(kan ? 'pr.proef.bijvoorbeeld' : 'pr.proef.geenMic'))}</p><p class="ps-huis">"${esc(t('pr.proef.vraag'))}"</p>`;
  return `<div class="ps-proef"><button type="button" class="ps-zon" data-pr-proef><svg viewBox="0 0 120 120" data-zon aria-hidden="true"></svg><span>${esc(t(zegt))}</span></button>
    <div class="ps-gesprek" aria-live="polite">${gesprek}<ul class="ps-check">${kan ? check(verstaan, t('functies.verstaan.kop'), t(`pr.hoort.${kan}`)) : ''}${check(gehoord, t('pr.praat'), wie())}</ul>${foutRegel()}</div></div>
    <div class="ps-voet"><span></span><button type="button" class="knop${gehoord ? ' knop-licht' : ''}" data-pr-naar="klaar">${esc(t('eb.klaar'))}</button></div>`;
}

function stopProef() {
  ronde?.stop();
  ronde = null;
  zonStand = 'rust';
}

/** Een vraag aan het huis, zoals bij de Assistent, en het antwoord hardop. */
async function vraagHuis(tekst) {
  gezegd = tekst;
  zonStand = 'denkt';
  teken();
  const uit = await window.luisteren.vraag(tekst).catch(() => null);
  if (plek().stap !== 'proef') return;
  antwoord = uit?.antwoord ?? t('assistent.nietBereikbaar');
  zonStand = 'praat';
  teken();
  await window.luisteren.zeg(uit?.gesproken ?? antwoord, () => {
    gehoord = true;
    teken();
  });
  if (plek().stap !== 'proef') return;
  zonStand = 'rust';
  teken();
}

async function proef() {
  if (zonStand === 'luistert') return void ronde?.klaar();
  if (zonStand !== 'rust') return;
  const kan = hoort();
  fout = '';
  gezegd = antwoord = '';
  if (!kan) return void vraagHuis(t('pr.proef.vraag'));
  zonStand = 'luistert';
  teken();
  const op = (b) => {
    if (b.soort === 'tekst') {
      ronde = null;
      if (b.tekst) {
        verstaan = true;
        void vraagHuis(b.tekst);
      } else {
        fout = t('luisteren.nietVerstaan');
        zonStand = 'rust';
        teken();
      }
    } else if (b.soort === 'fout' || (b.soort === 'dicht' && zonStand === 'luistert')) {
      fout = b.reden ?? t('assistent.nietVerstaan');
      stopProef();
      teken();
    }
  };
  try {
    ronde = kan === 'huis' ? await window.luisteren.eenmaal(op) : window.luisteren.viaBrowser(op, taal.code);
  } catch {
    fout = t('assistent.geenMicrofoon');
    geenMic = true;
    stopProef();
    teken();
  }
}

/* --------------------------------------------------------- het overzicht */

function luistertHier() {
  try {
    return localStorage.getItem('sc-luisteren') === 'aan';
  } catch {
    return false;
  }
}

function klaarVorm() {
  const o = gekozen();
  const soort = o ? VAN_OPTIE[o.soort] : 'apparaat';
  const rij = (teken_, kop, zin, rechts) => `<div class="ps-regel"><i>${teken_}</i><div><b>${esc(kop)}</b><span>${esc(zin)}</span></div>${rechts}</div>`;
  const link = (href, tekst) => `<a class="knop" href="${href}">${esc(tekst)}</a>`;
  const model = praten()?.taalmodel ?? null;
  const naam = functies?.gevonden?.taalmodellen?.find((m) => m.id === model)?.naam;
  const https = window.isSecureContext;
  const aan = luistertHier() && https;
  // De telefoon luistert nooit vanzelf (besluit 150); daar is de microfoonknop.
  const heHuis = app.telStand() ? '' : rij(iconen.svg('assistent'), t('functies.luister.hier'), t(https ? 'functies.luister.hierZin' : 'functies.luister.https'), `<button type="button" class="schakelaar" role="switch" aria-checked="${aan}" aria-label="${esc(t('functies.luister.hierLabel'))}" data-pr-hier ${https || aan ? '' : 'disabled'}></button>`);
  return `<div class="ps-regels">
    ${rij(SPEEL, t('functies.stem.titel'), wie(), `<span class="ps-knoppen">${soort === 'apparaat' ? '' : link(`#stem/${soort}`, t('pr.andereStem'))}${link('#hoe', t('pr.andereSoort'))}</span>`)}
    ${rij(iconen.svg('praten'), t('functies.verstaan.kop'), t(er('whisper') ? 'pr.verstaan.whisper' : 'pr.verstaan.nog'), er('whisper') ? link('functies.html?groep=assistent#stem', t('pr.wijzigen')) : link(`#nodig/${soort === 'google' ? 'google' : 'huis'}`, t('pr.whisperErbij')))}
    ${heHuis}
    ${rij(iconen.svg('taalmodel'), t('pr.eigen'), model ? t('pr.eigen.aan', { naam: naam ?? t('functies.praten.taalmodel') }) : t('pr.eigen.uit'), link('functies.html?groep=assistent#praten', t('pr.wijzigen')))}
  </div><div class="ps-voet"><span></span>${link('#proef', t('functies.praten.probeer'))}</div>${foutRegel()}`;
}

/* ----------------------------------------------------------------- tekenen */

/** Welke soort bij deze stap hoort: uit het adres, of die van de gekozen stem. */
const soortNu = () => plek().soort ?? VAN_OPTIE[gekozen()?.soort ?? 'apparaat'];

function tekenNu() {
  app.schaal();
  const { stap } = plek();
  const tel = app.telStand();
  // Wie bij Inrichten vandaan komt, gaat daar ook weer heen.
  const terug = () => {
    const k = app.terugknop();
    return { href: k.href, naam: k.sleutel === 'inr.terugNaar' ? t(k.sleutel) : `‹ ${t('nav.instellingen')}` };
  };
  const zet = (o) => losseDelen.pagina({ titel: t('pr.titel'), terug: terug(), ...o });
  if (!stemmen) return void zet({ stappen: [{ naam: t('pr.weg.hoe') }], nu: 0, kop: '', inhoud: `<p class="la-lead">${esc(t(stemmen === null ? 'assistent.nietBereikbaar' : 'algemeen.laden'))}</p>` });
  // Staat alles er al, dan begint hij bij het overzicht.
  if (!stap) return naar(stemmen.gekozen || (er('whisper') && er('piper')) ? 'klaar' : 'hoe', null, true);
  const soort = stap === 'hoe' ? null : soortNu();
  if (stap === 'nodig' && !SOORTEN[soort].length) return naar('hoe', null, true);
  if (stap === 'stem' && (soort === 'apparaat' || !van(soort).length)) return naar(SOORTEN[soort].length ? 'nodig' : 'hoe', SOORTEN[soort].length ? soort : null, true);
  if (!['hoe', 'nodig', 'stem', 'proef', 'klaar'].includes(stap)) return naar('hoe', null, true);

  const nog = soort ? mist(soort).length : 0;
  const weg = [
    { id: 'hoe', naam: t(tel ? 'pr.weg.hoeKort' : 'pr.weg.hoe'), zin: soort ? t(`pr.${soort}`) : t('pr.zin.hoe'), naar: '#hoe' },
    ...(soort && !SOORTEN[soort].length ? [] : [{ id: 'nodig', naam: t(tel ? 'pr.weg.nodigKort' : 'pr.weg.nodig'), zin: !soort ? t('pr.zin.nodig') : nog ? t('pr.zin.nog', { n: nog }) : t('pr.zin.er'), naar: `#nodig/${soort}` }]),
    ...(soort === 'apparaat' ? [] : [{ id: 'stem', naam: t('functies.stem.titel'), zin: ['proef', 'klaar'].includes(stap) ? (gekozen()?.naam ?? '') : t('pr.zin.stem'), naar: `#stem/${soort}` }]),
    { id: 'proef', naam: t('pr.weg.proef'), zin: t(gehoord ? 'vandaag.werkt' : 'pr.zin.proef'), naar: `#proef/${soort}` },
  ];
  const [kop, inhoud] = {
    hoe: () => [t('pr.kop.hoe'), hoeVorm()],
    nodig: () => [t(nog ? 'pr.kop.nodig' : 'pr.kop.nodigKlaar'), nodigVorm(soort)],
    stem: () => [t('pr.kop.stem'), stemVorm(soort)],
    proef: () => [t('pr.kop.proef'), proefVorm()],
    klaar: () => [t('pr.kop.klaar'), klaarVorm()],
  }[stap]();
  const el = zet({ stappen: weg, nu: stap === 'klaar' ? weg.length : weg.findIndex((s) => s.id === stap), kop, inhoud });
  const svg = el?.querySelector('[data-zon]');
  if (svg) window.zon.leef(svg, { stand: () => zonStand, niveau: () => window.luisteren?.niveau() ?? 0, niveaus: () => null });
}
const teken = app.gebundeld(tekenNu);

/* ------------------------------------------------------------ wat je doet */

addEventListener('hashchange', () => {
  fout = '';
  if (plek().stap !== 'stem') speler?.pause();
  if (plek().stap !== 'proef') {
    stopProef();
    gezegd = antwoord = '';
  }
  teken();
  scrollTo(0, 0);
});
addEventListener('standwissel', teken);

/** Home Assistant openen bij een app die nog mist; in de add-on bevestigt SunArc daarna wat Home Assistant vindt (besluit 203). */
async function openHA(dienst) {
  wacht = dienst;
  teken();
  if (dienst !== 'google') await deur('api/stem-in-huis', { gids: true }).catch(() => null);
  app.onthoudPagina(`praten.html${location.hash}`);
  if (!app.naarHAScherm(stemmen.diensten[dienst].pad)) app.vergeetPagina();
}

function zetHier() {
  const aan = !luistertHier();
  window.luisteren?.zetHier(aan);
  if (aan) window.luisteren?.start();
  teken();
}

document.addEventListener('click', async (e) => {
  const knop = /** @type {HTMLButtonElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('button'));
  if (!knop || knop.disabled || !stemmen) return;
  const d = knop.dataset;
  if (d.prSoort) {
    geslacht = null;
    openStap = null;
    if (d.prSoort === 'apparaat') {
      if (!app.kanApparaatSpreken()) {
        fout = t('functies.stem.geenApparaat');
        teken();
      } else if (await kies('apparaat')) naar('proef', 'apparaat');
    } else naar(mist(d.prSoort).length ? 'nodig' : 'stem', d.prSoort);
  } else if (knop.hasAttribute('data-pr-ander')) {
    ander = !ander;
    teken();
  } else if (d.prOpen) {
    if (!er(d.prOpen)) openStap = d.prOpen;
    teken();
  } else if (d.prHa) await openHA(d.prHa);
  else if (d.prNaar) naar(d.prNaar, d.prNaar === 'klaar' ? null : soortNu());
  else if (d.prGeslacht) {
    geslacht = d.prGeslacht;
    teken();
  } else if (d.prStem) {
    const o = opties().find((x) => x.id === d.prStem);
    if (!o) return;
    fout = '';
    speel(o);
    teken();
    await kies(o.id);
  } else if (knop.hasAttribute('data-pr-proef')) await proef();
  else if (knop.hasAttribute('data-pr-hier')) zetHier();
});

/* Wat je in Home Assistant toevoegt, vinkt zich hier vanzelf af; is alles er, dan door naar de stem. */
async function kijk() {
  const { stap, soort } = plek();
  if (document.visibilityState !== 'visible' || stap !== 'nodig' || !soort || !stemmen) return;
  const nu = await haal('api/stemmen').catch(() => null);
  if (!nu || plek().stap !== 'nodig') return;
  const was = mist(soort).length;
  stemmen = nu;
  if (wacht && er(wacht)) wacht = null;
  teken();
  if (was && !mist(soort).length) setTimeout(() => plek().stap === 'nodig' && naar('stem', soort), 1200);
}
setInterval(() => void kijk(), 4000);

app.start('instellingen');
teken();
void (async () => {
  const [s, f] = await Promise.allSettled([haal('api/stemmen'), haal('api/functies')]);
  stemmen = s.status === 'fulfilled' ? s.value : null;
  if (f.status === 'fulfilled') functies = f.value;
  teken();
})();
