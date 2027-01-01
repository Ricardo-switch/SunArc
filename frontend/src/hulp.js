/*
 * Hulp op de plek (besluit 325, schets Wand-Hulp-Plek).
 * De stukjes handleiding zijn één bron: hun teksten staan in teksten.nl.js en
 * teksten.en.js (`hulp.<id>.kop`, `.tekst`, `.zoek`), hier staat waar ze horen.
 *
 * - Een klein vraagteken bij wat lastig is (`hulp.vraag(id)`, `data-hulp`)
 *   opent een kort blad: het stukje, Vraag het je huis, Klopt iets niet? en
 *   Meer in de handleiding. Op de wand bij het vraagteken, op de telefoon
 *   onderin.
 * - Waarvoor is dit? (groep.js) krijgt de stukjes van dat deel erbij
 *   (`hulp.naast(ids)`).
 * - De handleiding is een eigen pagina (handleiding.html, besluit 444); Meer in
 *   de handleiding brengt je bij het stukje.
 * - De woordzoeker (`hulp.zoek(tekst)`) voor Ik snap iets niet bij melden en
 *   voor de assistent als die een vraag niet begrijpt.
 *
 * Op Klimaat, Je huis, Apparaten en Energie staat dit bestand in de pagina;
 * elders laadt basis.js het pas bij de eerste tik.
 */
'use strict';

(function (global) {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const t = (k, p) => global.taal.t(k, p);
  const ik = (n) => global.iconen?.svg(n) ?? '';

  /** Waar elk stukje hoort: de plek (de kop in de handleiding) en waar je het instelt. */
  const STUKJES = {
    thuis: { plek: 'dag', href: 'thuis.html', waar: 'nav.thuis' },
    stand: { plek: 'dag', href: 'thuis.html', waar: 'nav.thuis' },
    vandaag: { plek: 'dag', href: 'vandaag.html', waar: 'nav.vandaag' },
    favorieten: { plek: 'dag', href: 'thuis.html', waar: 'nav.thuis' },
    tedoen: { plek: 'dag', href: 'tedoen.html', waar: 'nav.tedoen' },
    energiepagina: { plek: 'dag', href: 'opbrengst.html', waar: 'nav.opbrengst' },
    vragen: { plek: 'dag', href: 'assistent.html', waar: 'nav.assistent' },
    bel: { plek: 'dag', href: 'functies.html#meldingen', waar: 'nav.meldingen' },
    zijbalk: { plek: 'dag', href: 'instellingen.html', waar: 'nav.instellingen' },
    'klimaat-kamer': { plek: 'klimaat', href: 'comfort.html' },
    dagdelen: { plek: 'klimaat', href: 'comfort.html#dagdelen' },
    'eigen-comfort': { plek: 'klimaat', href: 'bewoners.html', waar: 'hulp.plek.app' },
    'houdt-op-temperatuur': { plek: 'klimaat', href: 'comfort.html' },
    'helpt-op-zon': { plek: 'klimaat', href: 'energie.html#zon' },
    'doet-niet-mee': { plek: 'klimaat', href: 'comfort.html' },
    'op-zon-mag-het': { plek: 'klimaat', href: 'energie.html#zon' },
    'koelen-van-het-net': { plek: 'klimaat', href: 'comfort.html' },
    'helpt-de-cv': { plek: 'klimaat', href: 'comfort.html#helpen' },
    verwarming: { plek: 'klimaat', href: 'comfort.html#verwarming' },
    meten: { plek: 'klimaat', href: 'comfort.html#meten' },
    vermogen: { plek: 'klimaat', href: 'comfort.html#meten' },
    airco: { plek: 'klimaat', href: 'comfort.html#meten' },
    'kijkt-mee': { plek: 'klimaat', href: 'comfort.html' },
    'wie-regelt': { plek: 'klimaat', href: 'comfort.html#regelt' },
    vangnet: { plek: 'klimaat', href: 'comfort.html#regelt' },
    waaier: { plek: 'klimaat', href: 'huis-kan.html', waar: 'nav.instellingen' },
    'je-huis': { plek: 'jehuis', href: 'jehuis.html' },
    dak: { plek: 'jehuis', href: 'jehuis.html#vorm' },
    plattegrond: { plek: 'jehuis', href: 'jehuis.html' },
    zones: { plek: 'jehuis', href: 'jehuis.html' },
    buiten: { plek: 'jehuis', href: 'jehuis.html#buiten/rond' },
    sensoren: { plek: 'jehuis', href: 'jehuis.html#bg/apparaten' },
    verbergen: { plek: 'jehuis', href: 'jehuis.html' },
    apparaten: { plek: 'apparaten', href: 'apparaten.html' },
    'niet-gevonden': { plek: 'apparaten', href: 'toevoegen.html' },
    'eigen-naam': { plek: 'apparaten', href: 'apparaten.html#naam' },
    lampen: { plek: 'apparaten', href: 'functies.html#licht', waar: 'inst4.licht' },
    camera: { plek: 'apparaten', href: 'functies.html#cameras', waar: 'inst4.licht' },
    'apparaat-op-zon': { plek: 'apparaten', href: 'energie.html#zon' },
    boiler: { plek: 'apparaten', href: 'apparaten.html' },
    laadpaal: { plek: 'apparaten', href: 'toevoegen.html#auto' },
    'stekker-op-zon': { plek: 'apparaten', href: 'energie.html#zon' },
    'met-de-hand': { plek: 'apparaten', href: 'apparaten.html' },
    batterijen: { plek: 'apparaten', href: 'thuis.html#batterijen', waar: 'nav.thuis' },
    'zon-verdelen': { plek: 'energie', href: 'energie.html#zon' },
    panelen: { plek: 'energie', href: 'energie.html#panelen' },
    hoofdzekering: { plek: 'energie', href: 'energie.html#aansluiting' },
    meters: { plek: 'energie', href: 'energie.html#meters' },
    thuisaccu: { plek: 'energie', href: 'energie.html#meters' },
    prijzen: { plek: 'energie', href: 'energie.html#prijzen' },
    sluipverbruik: { plek: 'energie', href: 'sluipverbruik.html', waar: 'nav.opbrengst' },
    praten: { plek: 'app', href: 'praten.html' },
    hehuis: { plek: 'app', href: 'functies.html?groep=assistent#stem' },
    'eigen-woorden': { plek: 'app', href: 'functies.html?groep=assistent#praten' },
    telefoonmeldingen: { plek: 'app', href: 'jij.html#meldingen' },
    'losse-app': { plek: 'app', href: 'losseapp.html' },
    erbij: { plek: 'app', href: 'erbij.html' },
    wandscherm: { plek: 'app', href: 'jij.html#scherm' },
    weergave: { plek: 'app', href: 'jij.html#weergave' },
    koppeling: { plek: 'app', href: 'toegang.html#koppeling' },
    bijwerken: { plek: 'app', href: 'toegang.html#versie' },
    gegevens: { plek: 'app', href: 'toegang.html#gegevens' },
    melden: { plek: 'app', href: 'over.html', waar: 'nav.instellingen' },
  };
  const PLEKKEN = ['dag', 'klimaat', 'jehuis', 'apparaten', 'energie', 'app'];

  const stukje = (id) => {
    const s = STUKJES[id];
    if (!s) return null;
    const waar = t(s.waar ?? `hulp.plek.${s.plek}`);
    // Een stuk over een pagina zelf brengt je erheen; bij de rest stel je daar iets in.
    return { id, ...s, kop: t(`hulp.${id}.kop`), tekst: t(`hulp.${id}.tekst`), waar, naar: t(s.waar ? 'hulp.naar' : 'hulp.instellen', { waar }) };
  };
  /** Of je al op de pagina van het stukje bent: dan geen knop erheen. */
  const hierAl = (href) => (global.location.pathname.split('/').pop() || 'thuis.html') === href.split('#')[0];

  /* ------------------------------------------------- de woordzoeker */

  /** Woorden die niets zeggen over het onderwerp, in beide talen. */
  const STOP = new Set('de het een en of in op aan van voor met bij naar uit om te is zijn was wordt word niet geen wel ook nog al dan als maar die dat dit deze wat wie waar waarom hoe wanneer welke ik je jij mijn mij me we wij ons onze hij zij ze er hier daar zo heel erg toch even kan kun kunnen moet moeten mag wil doe doet gaat gaan staat staan the a an and or in on at of for with to from is are was be it its this that what why how when which who my me i you your we our does do not no can should would there here so very just get'.split(' '));
  const plat = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ');
  const stam = (w) => (w.length > 5 ? w.replace(/(tjes|jes|en|es|s|t)$/, '') : w);
  const woorden = (s) => plat(s).split(/\s+/).filter((w) => w.length >= 2 && !STOP.has(w)).map(stam);
  /** Een woord past ook als het begin of een stuk van een samengesteld woord: "zekering" in "hoofdzekering". */
  const past = (w, x) => w === x || (w.length >= 4 && x.length >= 4 && (x.startsWith(w) || w.startsWith(x) || (w.length >= 5 && x.includes(w))));

  /**
   * De stukjes die bij een vraag passen, de beste eerst. Vergevingsgezind:
   * woorden zonder betekenis tellen niet, en niet elk woord hoeft te passen.
   * Een woord in de kop telt 3, in de zoekwoorden 2, in de tekst 1.
   */
  function zoek(tekst, max = 3) {
    const vraag = [...new Set(woorden(tekst))];
    if (!vraag.length) return [];
    return Object.keys(STUKJES)
      .map((id) => {
        const kop = woorden(t(`hulp.${id}.kop`));
        const extra = woorden(t(`hulp.${id}.zoek`));
        const lijf = woorden(t(`hulp.${id}.tekst`));
        let score = 0;
        for (const w of vraag) score += kop.some((x) => past(w, x)) ? 3 : extra.some((x) => past(w, x)) ? 2 : lijf.some((x) => past(w, x)) ? 1 : 0;
        return { id, score };
      })
      // Een of twee woorden: één goed woord is genoeg; bij een hele zin moet er meer passen.
      .filter((x) => x.score >= (vraag.length <= 2 ? 2 : 3))
      .sort((a, b) => b.score - a.score)
      .slice(0, max)
      .map((x) => stukje(x.id));
  }

  /** Woorden die in bijna elke melding staan, en niets zeggen over het onderwerp. */
  const MELDWOORD = new Set(woorden('sunarc app werkt werken werkte niets steeds zien ziet zie laat krijg krijgt melding fout probleem klopt kloppen verkeerd goed mooi zou graag idee iets nieuw nieuwe nieuwste laatste versie update dashboard scherm home assistant toont tonen gebruik gebruiken ingesteld ingevuld opgegeven dank hallo hoi beide alleen elke meer paar huis kamer apparaat apparaten gaat minder mee dicht letter tik hoor zeg works working wrong nothing shows show see seems error problem please nice idea new latest version screen house room device devices only every'));
  /** Strenger dan `past`: "plat" is geen "plattegrond". */
  const pastBij = (w, x) => w === x || (past(w, x) && (Math.min(w.length, x.length) >= 5 || Math.abs(w.length - x.length) <= 2));
  /** Per woord hoe zeldzaam het is in de handleiding: "deurbel" zegt meer dan "temperatuur". */
  let gewicht = null;
  function weeg(w) {
    gewicht ??= Object.keys(STUKJES).map((id) => woorden(`${t(`hulp.${id}.kop`)} ${t(`hulp.${id}.zoek`)} ${t(`hulp.${id}.tekst`)}`));
    const n = gewicht.filter((x) => x.some((y) => pastBij(w, y))).length;
    return n ? Math.log(1 + gewicht.length / n) : 0;
  }
  /**
   * Wat iemand misschien bedoelt met een melding (besluit 444): hele zinnen, vaak over iets dat er al is. Strenger dan
   * `zoek`: een stuk telt pas mee als een zeldzaam woord in de kop of de zoekwoorden staat, en als het in de buurt komt
   * van het beste stuk. Liever geen voorstel dan een vreemd voorstel.
   */
  function bedoel(tekst, max = 3) {
    const vraag = [...new Set(woorden(tekst))].filter((w) => w.length >= 3 && !MELDWOORD.has(w));
    const lijst = Object.keys(STUKJES)
      .map((id) => {
        const [kop, extra, lijf] = ['kop', 'zoek', 'tekst'].map((x) => woorden(t(`hulp.${id}.${x}`)));
        let score = 0;
        for (const w of vraag) score += weeg(w) * (kop.some((x) => pastBij(w, x)) ? 1.5 : extra.some((x) => pastBij(w, x)) ? 1.2 : lijf.some((x) => pastBij(w, x)) ? 0.4 : 0);
        return { id, score };
      })
      .sort((a, b) => b.score - a.score);
    const beste = lijst[0]?.score ?? 0;
    return lijst.filter((x) => x.score >= DREMPEL && x.score >= beste * 0.65).slice(0, max).map((x) => ({ ...stukje(x.id), score: x.score }));
  }
  const DREMPEL = 3.3;

  /* ------------------------------------------------- het vraagteken */

  /** Een klein vraagteken naast iets lastigs; een tik opent het stukje. */
  function vraag(id) {
    const s = stukje(id);
    return s ? `<button type="button" class="hulpvraag" data-hulp="${esc(id)}" aria-label="${esc(t('hulp.uitleg', { kop: s.kop }))}">?</button>` : '';
  }

  /** De drie knoppen onder een stukje. */
  function knoppen(s) {
    return `<div class="hulpknoppen"><a class="knop" href="assistent.html#hulp/${encodeURIComponent(s.id)}">${ik('praten')}${esc(t('hulp.vraagHuis'))}</a><button type="button" class="knop" data-meld-probleem data-meld-soort="snap" data-hulp-id="${esc(s.id)}">${ik('melden')}${esc(t('hulp.klopt'))}</button></div>`;
  }

  function sluit() {
    document.querySelectorAll('[data-hulpblad], [data-hulpachter]').forEach((el) => el.remove());
    document.querySelectorAll('.hulpvraag.aan').forEach((el) => el.classList.remove('aan'));
  }

  /** Het korte blad bij een vraagteken: op de wand eronder (of erboven), op de telefoon onderin. */
  /** Het anker van het open blad: een ander stukje opent op dezelfde plek. */
  let laatsteAnker = null;
  function open(id, anker) {
    const s = stukje(id);
    sluit();
    laatsteAnker = anker ?? null;
    if (!s) return;
    const tel = global.app?.telStand?.() ?? global.innerHeight > global.innerWidth;
    const naar = hierAl(s.href) ? '' : `<a class="hulpnaar" href="${esc(s.href)}">${esc(s.naar)} ›</a>`;
    // Ook op deze pagina: de andere stukjes van dezelfde plek, een tik zet ze in dit blad.
    const ook = Object.keys(STUKJES).filter((x) => x !== id && STUKJES[x].plek === s.plek).slice(0, 5).map(stukje);
    const ookHtml = ook.length ? `<div class="hulpook"><span>${esc(t('hulp.ook'))}</span>${ook.map((o) => `<button type="button" data-hulpander="${esc(o.id)}">${esc(o.kop)}</button>`).join('')}</div>` : '';
    const blad = document.createElement('div');
    blad.className = `hulpblad glas${tel ? ' onder' : ''}`;
    blad.setAttribute('role', 'dialog');
    blad.setAttribute('aria-label', s.kop);
    blad.dataset.hulpblad = '';
    blad.innerHTML = `<button type="button" class="hulpsluit" data-hulpsluit aria-label="${esc(t('kz.sluit'))}">×</button>
      <span class="hulpvan">${ik('lijst')}${esc(t('hulp.uitDe'))}</span>
      <h3>${esc(s.kop)}</h3><p>${esc(s.tekst)}</p>
      ${knoppen(s)}
      ${ookHtml}
      <div class="hulponder">${naar}<a class="hulpmeer" href="handleiding.html#${encodeURIComponent(id)}">${esc(t('hulp.meer'))} ›</a></div>
      ${global.rondleiding && anker?.closest?.('h1, .telmenu') ? `<button type="button" class="hulpmeer hulprond" data-hulprond>${esc(t('thuis.uitleg'))} ›</button>` : ''}`;
    if (tel) document.body.insertAdjacentHTML('beforeend', '<div class="hulpachter" data-hulpachter></div>');
    document.body.append(blad);
    if (!tel && anker) {
      anker.classList.add('aan');
      const a = anker.getBoundingClientRect();
      const b = blad.getBoundingClientRect();
      const links = Math.max(12, Math.min(global.innerWidth - b.width - 12, a.left + a.width / 2 - b.width / 2));
      const onder = a.bottom + 12 + b.height < global.innerHeight - 8;
      blad.style.left = `${Math.round(links)}px`;
      blad.style.top = `${Math.round(onder ? a.bottom + 12 : Math.max(8, a.top - 12 - b.height))}px`;
      blad.style.setProperty('--pijl', `${Math.round(a.left + a.width / 2 - links)}px`);
      blad.classList.add(onder ? 'pijlboven' : 'pijlonder');
    }
    blad.querySelector('h3')?.setAttribute('tabindex', '-1');
    blad.querySelector('h3')?.focus({ preventScroll: true });
  }

  /* ------------------------------------------------- waarvoor is dit? */

  /** Onder de uitleg van een deel (groep.js): de stukjes erbij, open te tikken, en de twee knoppen. */
  function naast(ids) {
    const lijst = ids.map(stukje).filter(Boolean);
    if (!lijst.length) return '';
    return `<div class="hulpnaast"><h4>${ik('lijst')}${esc(t('hulp.uitDe'))}</h4>
      ${lijst.map((s) => `<details class="hulponderwerp"><summary>${esc(s.kop)}<span class="pijl" aria-hidden="true">›</span></summary><p>${esc(s.tekst)}</p></details>`).join('')}
      <div class="hulpknoppen"><a class="knop" href="assistent.html#typ">${ik('praten')}${esc(t('hulp.vraagHuis'))}</a><button type="button" class="knop" data-meld-probleem data-meld-soort="snap" data-hulp-id="${esc(lijst[0].id)}">${ik('melden')}${esc(t('hulp.snap'))}</button></div></div>`;
  }

  document.addEventListener('click', (e) => {
    const doel = /** @type {HTMLElement} */ (e.target);
    const v = /** @type {HTMLElement | null} */ (doel.closest?.('[data-hulp]'));
    if (v) {
      e.preventDefault();
      e.stopPropagation();
      if (v.classList.contains('aan')) return sluit();
      return open(v.dataset.hulp, v);
    }
    const ander = /** @type {HTMLElement | null} */ (doel.closest?.('[data-hulpander]'));
    if (ander) return open(ander.dataset.hulpander, laatsteAnker);
    if (doel.closest?.('[data-hulpsluit], [data-hulpachter]')) return sluit();
    // Eén vraagteken: de rondleiding staat in het blad.
    if (doel.closest?.('[data-hulprond]')) {
      sluit();
      return global.rondleiding?.start();
    }
    // Melden opent zijn eigen blad: dit blad dicht.
    if (doel.closest?.('[data-hulpblad] [data-meld-probleem]')) return void setTimeout(sluit, 0);
    // Een tik ernaast sluit het korte blad.
    if (!doel.closest?.('[data-hulpblad]') && document.querySelector('[data-hulpblad]')) sluit();
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.querySelector('[data-hulpblad]')) sluit();
  });

  /* ------------------------------------------------- de vormgeving */

  const CSS = `
.hulpvraag { display: inline-grid; place-items: center; width: 24px; height: 24px; padding: 0; margin-left: 6px; border-radius: 50%; border: 1.5px solid rgb(var(--wit) / 0.35); background: none; color: var(--zacht); font-family: inherit; font-size: 12px; font-weight: 800; line-height: 1; letter-spacing: 0; vertical-align: middle; flex: none; cursor: pointer; position: relative; }
.hulpvraag::after { content: ''; position: absolute; inset: -11px; }
h1 .hulpvraag { margin-left: 10px; vertical-align: 6px; }
/* Het vraagteken naast een kop, niet erin (F12): anders leest een schermlezer "Apparaten?" als titel. */
.kopvraag { display: flex; align-items: center; gap: 10px; min-width: 0; }
.kopvraag > h1 { min-width: 0; }
.kopvraag > .hulpvraag { margin-left: 0; }
@media (max-width: 600px) {
  .hulpvraag { width: 32px; height: 32px; font-size: 14px; }
  /* Vanaf de binnenkant van de rand gerekend: zo is het vlak 44 px (kwaliteitsronde 3, F8). */
  .hulpvraag::after { inset: min(0px, calc(50% - 22px)); }
  h1 .hulpvraag, .kopvraag > .hulpvraag { width: 36px; height: 36px; vertical-align: 2px; }
}
.metvraag { display: inline-flex; align-items: center; gap: 2px; min-width: 0; }
.metvraag > select { min-width: 0; }
/* Zo breed als de langste keuze ("Houdt op temperatuur" werd afgekapt bij 150, kwaliteitsronde 3, F22). */
.zorgt .metvraag .rolkeuze.kort { max-width: 172px; }
.hulpvraag.aan, .hulpvraag:hover { border-color: var(--ijs); background: var(--ijs); color: #0b1424; }
.hulpachter { position: fixed; inset: 0; z-index: 63; background: rgba(4, 8, 16, 0.45); }
.hulpblad { position: fixed; z-index: 64; width: 380px; max-width: calc(100vw - 24px); padding: 18px 20px; border-radius: 22px; background: rgb(var(--nacht) / 0.98); border: 1px solid var(--glas-rand); box-shadow: 0 18px 50px rgb(0 0 0 / 0.5); display: flex; flex-direction: column; gap: 10px; box-sizing: border-box; text-align: left; }
.hulpblad.onder { left: 0; right: 0; bottom: 0; top: auto; width: auto; max-width: none; max-height: 82vh; overflow: auto; border-radius: 24px 24px 0 0; padding-bottom: calc(18px + var(--veilig-onder, 0px)); }
.hulpblad.pijlboven::before, .hulpblad.pijlonder::before { content: ''; position: absolute; left: calc(var(--pijl) - 8px); width: 16px; height: 16px; background: rgb(var(--nacht)); border-left: 1px solid var(--glas-rand); border-top: 1px solid var(--glas-rand); transform: rotate(45deg); }
.hulpblad.pijlboven::before { top: -9px; }
.hulpblad.pijlonder::before { bottom: -9px; transform: rotate(225deg); }
.hulpblad h3 { margin: 0; padding-right: 36px; font: 600 22px var(--kop); outline: none; }
.hulpblad p { margin: 0; font-size: 14.5px; line-height: 1.5; color: var(--zacht); }
.hulpvan, .hulpnaast h4 { display: flex; align-items: center; gap: 8px; margin: 0; font-size: 12px; font-weight: 700; color: var(--ijs-t); }
.hulpvan svg, .hulpnaast h4 svg { width: 15px; height: 15px; }
.hulpsluit { position: absolute; right: 12px; top: 12px; width: 32px; height: 32px; border-radius: 50%; border: 0; display: grid; place-items: center; background: rgb(var(--wit) / 0.08); color: var(--tekst); font-size: 18px; cursor: pointer; }
.hulpknoppen { display: flex; gap: 8px; margin-top: 2px; }
.hulpknoppen .knop { flex: 1; min-height: 40px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; font-size: 13px; white-space: nowrap; text-decoration: none; }
.hulpknoppen .knop svg { width: 17px; height: 17px; flex: none; }
.hulpook { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding-top: 10px; border-top: 1px solid rgb(var(--wit) / 0.08); }
.hulpook span { width: 100%; font-size: 12px; font-weight: 700; color: var(--gedempt); }
.hulpook button { min-height: 32px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--glas-rand); background: rgb(var(--wit) / 0.05); color: var(--tekst); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
.hulponder { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.hulpmeer, .hulpnaar { padding: 0; border: 0; background: none; font: inherit; font-size: 13px; font-weight: 600; color: var(--ijs-t); text-decoration: none; cursor: pointer; }
.hulpmeer { margin-left: auto; }
.hulprond { margin-left: 0; align-self: flex-start; }
.hulponderwerp { border-radius: 14px; background: rgb(var(--wit) / 0.05); padding: 0 14px; }
.hulponderwerp[open] { background: rgb(var(--wit) / 0.08); padding-bottom: 12px; }
.hulponderwerp summary { list-style: none; display: flex; align-items: center; gap: 10px; padding: 10px 0; font-size: 14px; font-weight: 600; cursor: pointer; }
.hulponderwerp summary::-webkit-details-marker { display: none; }
.hulponderwerp summary .pijl { margin-left: auto; color: var(--gedempt); transition: transform 0.15s; }
.hulponderwerp[open] summary .pijl { transform: rotate(90deg); }
.hulponderwerp p { margin: 0 0 6px; font-size: 13.5px; line-height: 1.5; color: var(--zacht); }
.hulpnaast { display: flex; flex-direction: column; gap: 6px; margin-top: 14px; }
.sc-licht .hulpblad { background: rgb(var(--nacht) / 0.99); }
`;
  if (!document.querySelector('style[data-hulpcss]')) document.head.insertAdjacentHTML('beforeend', `<style data-hulpcss>${CSS}</style>`);

  global.hulp = { STUKJES, stukje, zoek, bedoel, vraag, open, naast, sluit, PLEKKEN, hierAl };
})(window);
