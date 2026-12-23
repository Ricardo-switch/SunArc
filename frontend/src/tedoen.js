/*
 * Te doen (besluit 216 en 217, schetsen Wand-Te-doen-tab en Tel-Te-doen-tab):
 * de kaart op Thuis, de eigen tab, en het moment op de wand als een
 * herinnering afgaat.
 *
 * - De kaart op Thuis: het afval van deze week, de eerstvolgende herinnering
 *   en de boodschappen. Een tik opent de tab. Verbergen kan bij Thuis
 *   aanpassen, zoals elke kaart.
 * - De tab (tedoen.html): je herinneringen (op een scherm die van iedereen),
 *   de agenda van twee weken (afval, gezin en je eigen agenda's, elk een
 *   kleur), en de lijsten van Home Assistant om af te vinken of aan te vullen.
 *   Een nieuwe herinnering schrijf je zoals je hem zegt.
 * - Het moment: op een groot scherm vraagt de pagina elke twintig seconden
 *   wat er speelt. Dan neemt de herinnering het scherm over en zegt het huis
 *   hem één keer hardop, met Gedaan en Later.
 */
(function (global) {
  'use strict';
  if (global.tedoen) return;

  const { esc, haal, deur, telStand } = global.app;
  const t = (k, p) => global.t(k, p);
  const nl = () => global.taal?.code !== 'en';

  const IK = {
    bak: iconen.binnen('bak'),
    klok: iconen.binnen('klok'),
    mand: iconen.binnen('mand'),
    lijst: iconen.binnen('lijst'),
    agenda: iconen.binnen('agenda'),
    vink: iconen.binnen('vink'),
    kruis: iconen.binnen('kruis'),
    wand: iconen.binnen('wand'),
    tel: iconen.binnen('telefoon'),
    taak: iconen.binnen('taak'),
    pijl: iconen.binnen('pijl'),
    batterij: iconen.binnen('batterij'),
    filter: iconen.binnen('filter'),
    raam: iconen.binnen('raam'),
  };
  const svg = (pad, w = 1.8) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${pad}</svg>`;

  let data = null;
  /** De zon van vandaag, voor de boog bij Vast en gepland (alleen op de tab). */
  let zon = null;
  /** De keuze onder + Nieuw staat open (besluit 244). */
  let keuzeOpen = false;
  /** De agenda's met hun kleur staan open (besluit 245). */
  let agendasOpen = false;
  /** Welke lijst onder de herinneringen open staat: boodschappen of todo (besluit 245). */
  let lijstOpen = null;

  const dagStart = (ms) => {
    const d = new Date(ms);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };
  const dagenVan = (ms) => Math.round((dagStart(ms) - dagStart(Date.now())) / 86_400_000);
  const klok = (ms) => global.taal.klok(ms);
  /** "vandaag", "morgen", of "do". */
  function dagKort(ms) {
    const n = dagenVan(ms);
    if (n === 0) return t('w.vandaag2');
    if (n === 1) return t('w.morgen');
    return new Intl.DateTimeFormat(nl() ? 'nl-NL' : 'en-GB', { weekday: 'short' }).format(ms).replace('.', '');
  }

  async function laad() {
    // Zelf ophalen, niet via haal: een fout hier is geen "geen verbinding" voor de hele pagina (CI).
    try {
      const res = await fetch('api/te-doen', { cache: 'no-store', headers: { 'x-taal': global.taal.code } });
      data = res.ok ? await res.json() : null;
    } catch {
      data = null;
    }
    // Op de tab de zon erbij, voor de boog bij Vast en gepland.
    if (document.querySelector('[data-td-pagina]')) zon = await fetch('api/zon', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : zon)).catch(() => zon);
    tekenKaarten();
    tekenPagina();
    tekenGetal();
    return data;
  }

  /** Op de tabbalk: hoeveel herinneringen er vandaag nog komen (besluit 217). */
  function tekenGetal() {
    let n = 0;
    if (data) {
      n = data.aan ? data.herinneringen.filter((h) => dagenVan(h.ms) <= 0).length : 0;
      // Onthouden, zodat de andere tabs het getal ook tonen zonder alles op te halen.
      try {
        sessionStorage.setItem('sc-tedoen-getal', JSON.stringify({ n, dag: dagStart(Date.now()) }));
      } catch {}
    } else {
      try {
        const o = JSON.parse(sessionStorage.getItem('sc-tedoen-getal'));
        if (o?.dag === dagStart(Date.now())) n = o.n;
      } catch {}
    }
    for (const a of document.querySelectorAll('.tabs [data-tab="tedoen"]')) {
      a.querySelector('b')?.remove();
      if (n && a.getAttribute('aria-current') !== 'page') a.insertAdjacentHTML('beforeend', `<b>${n}</b>`);
    }
  }

  /* ------------------------------------------------------------ wat nu moet */

  /*
   * Wat nu moet (kwaliteitsronde 3, blok 7d): lege batterijen, filters die schoon moeten, het afval van vandaag en
   * 's avonds van morgen. De dienst kiest (`nu` in api/te-doen, dezelfde batterijen en filters als Onderhoud op Thuis);
   * alles gaat vanzelf weg als het in orde is. Bovenaan de pagina, en als eerste regel op de kaart.
   */
  function nuRegels() {
    const nu = data?.aan ? (data.nu ?? []) : [];
    const uit = [];
    // Een raam of deur die al een half uur openstaat (besluit 394): eerst, want dat koelt de kamer.
    for (const x of nu) {
      if (x.soort === 'open') uit.push({ ik: 'raam', klasse: 'td-open', naam: x.naam, kop: t('tedoen.nu.open', { naam: x.naam }), zin: x.kamer, wanneer: window.taal.klok(x.sindsMs), naar: `kamer.html#${encodeURIComponent(x.kamerId)}/${encodeURIComponent(x.id)}`, open: true });
    }
    for (const x of nu) {
      if (x.soort === 'batterij') uit.push({ ik: 'batterij', klasse: 'td-accu', naam: x.naam, kop: t('tedoen.nu.batterij', { naam: x.naam }), zin: x.kamer ?? t('tedoen.nu.bijnaLeeg'), wanneer: `${x.pct}%`, naar: 'thuis.html#batterijen' });
      else if (x.soort === 'filter') uit.push({ ik: 'filter', klasse: 'td-filter', naam: x.naam, kop: t('tedoen.nu.filter', { naam: x.naam }), zin: x.kamer ?? t('tedoen.nu.schoon'), wanneer: `${x.pct}%`, naar: x.kamerId ? `kamer.html#${encodeURIComponent(x.kamerId)}` : null });
    }
    // Het afval per dag in één regel, zoals op de kaart.
    for (const dag of [0, 1]) {
      const afval = nu.filter((x) => x.soort === 'afval' && x.dag === dag);
      if (!afval.length) continue;
      const wat = afval.map((x) => x.naam).join(nl() ? ' en ' : ' and ');
      uit.push({ ik: 'bak', klasse: `td-${afval[0].afval ?? 'anders'}`, kop: t(dag === 0 ? 'tedoen.vandaagAfval' : 'tedoen.morgenAfval', { wat }), zin: t(dag === 0 ? 'tedoen.afvalVandaag' : 'tedoen.afvalVanavond'), wanneer: '', afval: true });
    }
    return uit;
  }

  /** Het blok bovenaan de pagina; leeg is geen blok. */
  function nuHtml() {
    const r = nuRegels();
    if (!r.length) return '';
    const rij = (x) => {
      const binnen = `<span class="td-ik ${x.klasse}">${svg(IK[x.ik])}</span><div><b>${esc(x.kop)}</b><span>${esc(x.zin)}</span></div><span class="td-wanneer">${esc(x.wanneer)}</span>`;
      return x.naar ? `<a class="td-rij" href="${esc(x.naar)}">${binnen}</a>` : `<div class="td-rij">${binnen}</div>`;
    };
    return `<section class="glas tdp-nu" data-td-nu aria-label="${esc(t('tedoen.nu.kop'))}"><h2>${esc(t('tedoen.nu.kop'))}</h2><div>${r.map(rij).join('')}</div></section>`;
  }

  /* ------------------------------------------------------------ de kaart */

  /**
   * Hooguit drie regels: eerst wat nu moet (batterijen en filters in één regel, blok 7d), dan het afval van deze week,
   * de eerstvolgende herinnering, de boodschappen.
   */
  function regels() {
    if (!data?.aan) return [];
    const uit = [];
    // Ramen en deuren in één regel (besluit 394), los van het onderhoud.
    const openNu = nuRegels().filter((x) => x.open);
    if (openNu.length === 1) uit.push({ ...openNu[0], nu: true });
    else if (openNu.length) uit.push({ ...openNu[0], kop: t('tedoen.nu.openMeer', { n: openNu.length }), zin: openNu.map((x) => x.naam).join(', '), wanneer: String(openNu.length), naar: null, nu: true });
    const onderhoud = nuRegels().filter((x) => !x.afval && !x.open);
    if (onderhoud.length === 1) uit.push({ ...onderhoud[0], nu: true });
    else if (onderhoud.length) {
      const accu = onderhoud.filter((x) => x.ik === 'batterij').length;
      const f = onderhoud.length - accu;
      const kop = [accu ? t(accu === 1 ? 'tedoen.nu.batterijEen' : 'tedoen.nu.batterijen', { n: accu }) : null, f ? t(f === 1 ? 'tedoen.nu.filterEen' : 'tedoen.nu.filters', { n: f }) : null].filter(Boolean).join(nl() ? ' en ' : ' and ');
      uit.push({ ik: accu ? 'batterij' : 'filter', klasse: accu ? 'td-accu' : 'td-filter', kop: kop.charAt(0).toUpperCase() + kop.slice(1), zin: onderhoud.map((x) => x.naam).join(', '), wanneer: String(onderhoud.length), nu: true });
    }
    // Het eerstvolgende afval van deze week (eerst alleen vandaag of morgen, dan bleef de kaart vaak weg).
    const komend = data.afspraken.filter((a) => a.bron === 'afval' && dagenVan(a.startMs) >= 0 && dagenVan(a.startMs) <= 6);
    const afval = komend.filter((a) => dagStart(a.startMs) === dagStart(komend[0]?.startMs ?? 0));
    if (afval.length) {
      const n = dagenVan(afval[0].startMs);
      const wat = afval.map((a) => a.tekst).join(nl() ? ' en ' : ' and ');
      const lang = new Intl.DateTimeFormat(nl() ? 'nl-NL' : 'en-GB', { weekday: 'long' });
      const dag = lang.format(afval[0].startMs);
      uit.push({
        ik: 'bak',
        klasse: `td-${afval[0].afval ?? 'anders'}`,
        kop: n === 0 ? t('tedoen.vandaagAfval', { wat }) : n === 1 ? t('tedoen.morgenAfval', { wat }) : t('tedoen.dagAfval', { wat, dag: dag.charAt(0).toUpperCase() + dag.slice(1) }),
        zin: n === 0 ? t('tedoen.afvalVandaag') : n === 1 ? t('tedoen.afvalVanavond') : t('tedoen.afvalAvondervoor', { dag: lang.format(afval[0].startMs - 86_400_000) }),
        // De dag zelf ("za"): vandaag of morgen staat al in de kop.
        wanneer: new Intl.DateTimeFormat(nl() ? 'nl-NL' : 'en-GB', { weekday: 'short' }).format(afval[0].startMs).replace('.', ''),
        // Nu (besluit 226): de avond ervoor vanaf vijf uur, en de dag zelf tot twaalf uur.
        nu: (n === 1 && new Date().getHours() >= 17) || (n === 0 && new Date().getHours() < 12),
      });
    }
    const h = data.herinneringen[0];
    if (h) uit.push({ nu: h.ms - Date.now() < 2 * 3_600_000, ik: 'klok', klasse: 'td-klok', kop: h.tekst, zin: h.eigen ? t('tedoen.jouwHerinnering') : h.naam ? t('tedoen.voor', { naam: h.naam }) : t('tedoen.voorIedereen'), wanneer: dagenVan(h.ms) === 0 ? klok(h.ms) : `${dagKort(h.ms)} ${klok(h.ms)}` });
    const b = data.lijsten.find((l) => l.soort === 'boodschappen');
    const open = (b?.items ?? []).filter((x) => !x.klaar);
    if (open.length) {
      const eerst = open.slice(0, 3).map((x) => x.tekst.toLowerCase());
      uit.push({ ik: 'mand', klasse: 'td-mand', kop: t('tedoen.boodschappen'), zin: open.length > 3 ? t('tedoen.enNog', { wat: eerst.join(', '), n: open.length - 3 }) : eerst.join(', '), wanneer: String(open.length) });
    }
    // Niets: de kaart blijft staan, zodat je altijd bij je lijsten en herinneringen kunt.
    if (!uit.length) uit.push({ ik: 'lijst', klasse: 'td-mand', kop: t('tedoen.niets'), zin: t('tedoen.nietsZin'), wanneer: '' });
    return uit.slice(0, 3);
  }

  function tekenKaarten() {
    const r = regels();
    for (const k of document.querySelectorAll('[data-tedoen]')) {
      // Er als te doen aan staat, ook als er niets is. Verbergen kan bij Thuis aanpassen (besluit 217).
      k.hidden = r.length === 0;
      k.toggleAttribute('data-niet-hier', !data?.aan);
      k.classList.toggle('nu', r.some((x) => x.nu));
      if (!r.length) continue;
      k.innerHTML = `<div class="td-naam">${esc(t('w.teDoen'))}<span>${esc(t('tedoen.alles'))} ›</span></div>${r
        .map((x) => `<div class="td-rij"><span class="td-ik ${x.klasse}">${svg(IK[x.ik])}</span><div><b>${esc(x.kop)}</b><span>${esc(x.zin)}</span></div><span class="td-wanneer">${esc(x.wanneer)}</span></div>`)
        .join('')}`;
    }
  }

  /* ------------------------------------------------------------ de tab */

  function herinneringHtml(h) {
    const wie = h.eigen ? t('tedoen.jij') : (h.naam ?? t('tedoen.iedereen'));
    const kanalen = h.voor ? `${svg(IK.wand)} ${esc(t('w.wand'))} ${svg(IK.tel)} ${esc(t('w.telefoon'))}` : `${svg(IK.wand)} ${esc(t('w.wand'))}`;
    return `<div class="td-her${h.status === 'nu' ? ' nu' : ''}"><div class="td-uur"><b>${esc(klok(h.ms))}</b><span>${esc(dagenVan(h.ms) === 0 ? t('w.vandaag2') : dagKort(h.ms))}</span></div><div class="td-wat"><b>${esc(h.tekst)}</b><span>${esc(wie)} · ${kanalen}</span></div><button type="button" class="td-vink" data-td-gedaan="${esc(h.id)}" aria-label="${esc(t('tedoen.gedaan'))}">${svg(IK.vink, 2.4)}</button></div>`;
  }

  /**
   * Vast en gepland als eigen kolom (besluit 244; eerst één regel, besluit 234):
   * je dag als kleine boog, en de taken die komen, elk met een schakelaar om te
   * pauzeren. Een tik op de boog of op alles opent de eigen pagina.
   */
  function vastGeplandHtml(taken, nu = '') {
    const p = global.plannen;
    // Een ruimte buiten die klaarstaat (besluit 432), op zijn tijd ertussen; is de verwarming al bezig, dan alleen nog op de boog.
    const klaar = global.hand?.klaarTaken() ?? [];
    const lijst = [...taken, ...klaar.filter((g) => !g.begonnen)];
    const vandaag = lijst.filter((g) => dagenVan(g.ms) <= 0);
    const gedaan = lijst.filter((g) => g.opdracht?.laatstMs && dagenVan(g.opdracht.laatstMs) === 0 && dagenVan(g.ms) > 0);
    const opBoog = [...vandaag.map((g) => ({ ms: g.ms, aan: g.opdracht?.aan !== false })), ...gedaan.map((g) => ({ ms: g.opdracht.laatstMs, aan: true, gedaan: true })), ...klaar.filter((g) => g.begonnen && dagenVan(g.ms) <= 0).map((g) => ({ ms: g.ms, aan: true }))];
    const boog = p ? `<a class="td-boog" href="gepland.html" aria-label="${esc(t('w.vastEnGepland'))}">${p.boog(opBoog, { mini: true }, zon)}</a>` : '';
    const regels = [...lijst]
      .sort((a, b) => a.ms - b.ms)
      .slice(0, 6)
      .map((g) => {
        if (g.klaar) return `<div class="td-taak"><b class="td-taak-uur">${esc(klok(g.ms))}</b><div class="td-wat"><b>${esc(g.tekst)}</b><span>${esc([dagKort(g.ms), g.hoe.charAt(0).toLowerCase() + g.hoe.slice(1)].join(' · '))}</span></div><span class="td-taak-knoppen"><button type="button" class="td-taak-weg" data-nu-weg="${esc(g.klaar)}" data-nu-vraag="${esc(t('tedoen.taakWegVraag', { wat: g.tekst }))}" aria-label="${esc(t('hand.stekkerVastWeg', { naam: g.tekst }))}">×</button></span></div>`;
        const aan = g.opdracht?.aan !== false;
        const h = g.opdracht?.herhaal ?? { soort: 'een' };
        const z = g.opdracht?.moment ? (p?.zonNaam(g.opdracht.moment) ?? '') : '';
        const vaak = h.soort === 'een' ? dagKort(g.ms) : (p?.herhaalNaam(h) ?? '');
        // Met een wisknop naast de schakelaar: uit is pauzeren, × haalt hem weg.
        return `<div class="td-taak${aan ? '' : ' uit'}"><b class="td-taak-uur${z ? ' zon' : ''}">${esc(klok(g.ms))}</b><div class="td-wat"><b>${esc(g.tekst)}${p?.sceneKamer(g) ? `<small class="waar"> · ${esc(p.sceneKamer(g))}</small>` : ''}</b><span>${esc([z, vaak].filter(Boolean).join(' · '))}</span></div><span class="td-taak-knoppen"><button type="button" class="schakelaar" role="switch" aria-checked="${aan}" aria-label="${esc(t('gp.aanLabel', { wat: g.tekst }))}" data-td-gp-aan="${esc(g.id)}"></button><button type="button" class="td-taak-weg" data-td-gp-weg="${esc(g.id)}" aria-label="${esc(t('hand.stekkerVastWeg', { naam: g.tekst }))}">×</button></span></div>`;
      })
      .join('');
    return `<section class="glas tdp-vak td-vast">
        <h2>${esc(t('w.vastEnGepland'))}<a class="td-gepland" href="gepland.html">${esc(t('tedoen.alles'))} ›</a></h2>
        ${nu ? `<div class="nu-regels td-nu">${nu}</div>` : ''}${boog}${regels || `<p class="mini">${esc(t('tedoen.geenTaken'))}</p>`}
      </section>`;
  }

  /** Onder + Nieuw (besluit 244): een herinnering voor jou, of een taak voor het huis; of zeg het. */
  function keuzeHtml() {
    if (!keuzeOpen) return '';
    const weg = (soort, ik) => `<button type="button" class="td-weg ${soort}" data-td-keuze="${soort}">${svg(IK[ik], 2)}<b>${esc(t(`tedoen.keuze.${soort}`))}</b><span>${esc(t(`tedoen.keuze.${soort}Zin`))}</span><small>${esc(t(`tedoen.keuze.${soort}Vb`))}</small></button>`;
    return `<div class="td-keuze-achter" data-td-keuzedicht></div><div class="td-keuze" role="dialog" aria-label="${esc(t('w.nieuw2'))}">
        ${weg('herinnering', 'klok')}${global.plannen ? weg('taak', 'taak') : ''}
        <form class="td-zeg" data-td-zeg><input type="text" maxlength="200" placeholder="${esc(t('tedoen.keuze.zeg'))}" aria-label="${esc(t('tedoen.keuze.zeg'))}"><button type="submit" aria-label="${esc(t('pl.maak'))}">${svg(IK.pijl, 2.2)}</button></form>
      </div>`;
  }

  /**
   * De kleur van een afspraak: het afval naar zijn bak, het gezin roze, je eigen
   * agenda's elk een eigen kleur. Op de wand (besluit 219) een kleur per bewoner
   * die thuis is.
   */
  function kleurVan(a) {
    if (a.bron === 'afval') return `td-${a.afval ?? 'anders'}`;
    if (a.bron === 'gezin') return 'td-gezin';
    if (a.wie) return `td-eigen${Math.max(0, [...new Set(data.afspraken.filter((x) => x.wie).map((x) => x.wie))].indexOf(a.wie)) % 4}`;
    const eigen = [...new Set(data.afspraken.filter((x) => x.bron === 'eigen').map((x) => x.agenda))];
    return `td-eigen${Math.max(0, eigen.indexOf(a.agenda)) % 4}`;
  }

  /** De agenda's waar de afspraken vandaan komen, elk met zijn kleur; op de wand een per bewoner die thuis is. */
  function bronnenVan() {
    const bronnen = new Map();
    for (const a of data.afspraken) {
      const sleutel = a.bron === 'afval' ? 'afval' : a.bron === 'gezin' ? 'gezin' : a.wie ? `wie:${a.wie}` : a.agenda;
      if (!bronnen.has(sleutel)) bronnen.set(sleutel, { naam: a.bron === 'afval' ? t('w.afval') : a.bron === 'gezin' ? t('tedoen.gezin') : (a.wie ?? data.agendas?.[a.agenda] ?? a.agenda), kleur: a.bron === 'afval' ? 'td-gft' : kleurVan(a) });
    }
    return bronnen;
  }

  /**
   * Twee weken: vandaag, en elke dag waarop iets staat. De agenda's met hun kleur
   * zijn ingeklapt tot één regel bovenaan de kolom (besluit 245); open staan ze
   * met Agenda's kiezen erbij.
   */
  function agendaHtml() {
    const vandaag = dagStart(Date.now());
    const dagen = [...new Set([vandaag, ...data.afspraken.map((a) => dagStart(a.startMs)).filter((d) => d >= vandaag)])].sort((a, b) => a - b);
    const kort = new Intl.DateTimeFormat(nl() ? 'nl-NL' : 'en-GB', { weekday: 'short' });
    const bronnen = bronnenVan();
    const kiezen = data.bewoner ? `<a class="tdp-kiezen" href="jij.html#agenda">${esc(t('w.jouwAgendaS'))} ›</a>` : '';
    const legenda = agendasOpen && (bronnen.size || kiezen) ? `<div class="tdp-bronnen">${[...bronnen.values()].map((b) => `<span class="tdp-bron"><i class="${b.kleur}"></i>${esc(b.naam)}</span>`).join('')}${kiezen}</div>` : '';
    const dag = (ms) => {
      const daar = data.afspraken.filter((a) => dagStart(a.startMs) === ms);
      const items = daar.length
        ? daar.map((a) => `<div class="tdp-item"><i class="${kleurVan(a)}"></i>${esc(a.tekst)}${a.wie ? `<em class="tdp-wie">${esc(a.wie)}</em>` : ''}<small>${esc(a.heleDag ? (a.bron === 'afval' ? '' : t('tedoen.heleDag')) : klok(a.startMs))}</small></div>`).join('')
        : `<div class="tdp-item leeg">${esc(t('tedoen.niets'))}</div>`;
      return `<div class="tdp-dag${ms === vandaag ? ' vandaag' : ''}"><div class="tdp-wanneer"><span>${esc(kort.format(ms).replace('.', ''))}</span><b>${new Date(ms).getDate()}</b></div><div class="tdp-items">${items}</div></div>`;
    };
    return `${legenda}<div class="tdp-dagen">${dagen.map(dag).join('')}</div>`;
  }

  /** Welke lijst net "weghalen?" vroeg: een tweede tik binnen vijf seconden haalt ze weg. */
  let opruimVraag = null;

  /** Een lijst om af te vinken en aan te vullen; met tabbladen erboven zonder eigen kop (`metTabs`). */
  function lijstHtml(l, metTabs = false) {
    // Alles wat open is, en hooguit vijf afgevinkte (een lijst van jaren stond vol afgevinkte).
    const open = l.items.filter((i) => !i.klaar);
    const af = l.items.filter((i) => i.klaar);
    const items = [...open.slice(0, 30), ...af.slice(-5).reverse()];
    const vraag = opruimVraag === l.soort;
    const opruimen = af.length
      ? `<button type="button" class="td-opruim${vraag ? ' zeker' : ''}" data-td-opruim="${l.soort}">${esc(vraag ? t('tedoen.opruimenZeker', { n: af.length }) : t('tedoen.opruimen', { n: af.length }))}</button>`
      : '';
    const naam = t(l.soort === 'boodschappen' ? 'tedoen.boodschappen' : 'w.toDo');
    return `<div class="tdp-lijst">
      ${metTabs ? '' : `<h3>${esc(naam)}<span>${open.length}</span></h3>`}
      <div class="td-items">${
        items.length
          ? items.map((i) => `<button type="button" class="td-item${i.klaar ? ' af' : ''}" data-td-item="${esc(i.tekst)}" data-td-uid="${esc(i.uid ?? '')}" data-td-lijst="${l.soort}" data-td-klaar="${i.klaar}"><span class="td-box">${i.klaar ? svg(IK.vink, 2.4) : ''}</span>${esc(i.tekst)}</button>`).join('')
          : `<p class="mini">${esc(t('tedoen.leeg'))}</p>`
      }</div>
      <form class="td-erbij" data-td-erbij data-td-lijst="${l.soort}"><input type="text" maxlength="120" placeholder="${esc(t('w.ietsToevoegen'))}" aria-label="${esc(t('tedoen.erbijLijst', { lijst: naam }))}"></form>
      <div class="td-voet"><p class="td-bron">${esc(t('tedoen.bron', { naam: l.naam ?? naam }))}</p>${opruimen}</div>
    </div>`;
  }

  /** De lijsten onder de herinneringen (besluit 245): boodschappen en to-do als twee tabbladen, één tegelijk open. */
  function lijstenHtml() {
    if (!data.lijsten.length) return `<p class="mini">${esc(t('tedoen.geenLijsten'))}</p>`;
    const open = data.lijsten.find((l) => l.soort === lijstOpen) ?? data.lijsten[0];
    const tabs = data.lijsten.length > 1
      ? `<div class="tdp-tabs" role="tablist">${data.lijsten.map((l) => `<button type="button" role="tab" data-td-lijsttab="${l.soort}" aria-selected="${l === open}">${esc(t(l.soort === 'boodschappen' ? 'tedoen.boodschappen' : 'w.toDo'))}<b>${l.items.filter((i) => !i.klaar).length}</b></button>`).join('')}</div>`
      : '';
    return `<div class="tdp-lijsten">${tabs}${lijstHtml(open, !!tabs)}</div>`;
  }

  /** Op de telefoon staat de titel in de bovenbalk (basis.js), met het menu ervoor en de bel ernaast. */
  function paginaHtml(tel) {
    const datum = new Intl.DateTimeFormat(nl() ? 'nl-NL' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).format(Date.now());
    // Rustig bovenaan (besluit 245): de datum en + Nieuw; Agenda's kiezen staat bij de agenda, zeg het onder + Nieuw.
    const kop = `<div class="tdp-kop"><div>${tel ? '' : `<h1 class="kop-1">${esc(t('w.teDoen'))}</h1>`}<p>${esc(datum.charAt(0).toUpperCase() + datum.slice(1))}</p></div>
      <div class="tdp-knoppen"><button type="button" class="pil licht" data-td-keuzeknop aria-expanded="${keuzeOpen}">${esc(t('w.nieuw2'))}</button></div></div>${data?.aan ? keuzeHtml() : ''}`;
    if (!data) return `${kop}<p class="mini">${esc(t('algemeen.laden'))}</p>`;
    if (!data.aan) return `${kop}<section class="glas tdp-vak"><p class="uitleg">${esc(t('tedoen.uit'))}</p><a class="pil" href="functies.html#tedoen">${esc(t('tedoen.naarFuncties'))}</a></section>`;
    // Wat nu met de hand of op zon loopt (besluit 238), boven de rest.
    const nu = global.hand?.nuHtml() ?? '';
    // Drie kolommen (besluit 245): herinneringen met de lijsten eronder, Vast en gepland, en de agenda.
    const n = bronnenVan().size;
    // Wat met de hand loopt, staat in de kolom Vast en gepland, niet meer los erboven. Wat nu moet wel (blok 7d).
    return `${kop}${nuHtml()}<div class="tdp-drie">
      <section class="glas tdp-vak">
        <h2>${esc(t('tedoen.herinneringen'))}<em>${data.herinneringen.length || ''}</em></h2>
        ${data.herinneringen.map(herinneringHtml).join('') || `<p class="mini">${esc(t('tedoen.geenHerinneringen'))}</p>`}
        <form class="td-erbij" data-td-nieuw><input type="text" maxlength="160" placeholder="${esc(t('tedoen.nieuw'))}" aria-label="${esc(t('tedoen.nieuwLabel'))}"></form>
        ${lijstenHtml()}
      </section>
      ${vastGeplandHtml(data.gepland ?? [], nu)}
      <section class="glas tdp-vak">
        <h2>${esc(t('w.agenda'))}${n || data.bewoner ? `<button type="button" class="tdp-agendas" data-td-agendas aria-expanded="${agendasOpen}">${esc(t('tedoen.agendasN', { n }))} ${agendasOpen ? '‹' : '›'}</button>` : `<em>${esc(t('tedoen.tweeWeken'))}</em>`}</h2>
        ${agendaHtml()}
      </section>
    </div>`;
  }

  function tekenPagina() {
    for (const vak of document.querySelectorAll('[data-td-pagina]')) {
      // Wat je aan het typen was, blijft staan als de pagina zich opnieuw tekent (na een vinkje of nieuwe gegevens).
      const bezig = [...vak.querySelectorAll('form input')].map((i) => {
        const f = i.closest('form');
        return /** @type {[string, string, boolean]} */ ([f.hasAttribute('data-td-nieuw') ? 'form[data-td-nieuw]' : f.hasAttribute('data-td-zeg') ? 'form[data-td-zeg]' : `form[data-td-lijst="${f.dataset.tdLijst}"]`, i.value, i === document.activeElement]);
      });
      vak.innerHTML = paginaHtml(!!vak.closest('#tel'));
      for (const [sel, waarde, focus] of bezig) {
        const i = vak.querySelector(`${sel} input`);
        if (!i) continue;
        i.value = waarde;
        if (focus) i.focus();
      }
    }
  }

  /* ------------------------------------------------------------ handelingen */

  /** Ga je naar een andere pagina, dan breekt de browser wat onderweg is af: dat is geen fout om te melden. */
  let weg = false;
  addEventListener('pagehide', () => (weg = true));
  addEventListener('beforeunload', () => (weg = true));
  addEventListener('pageshow', () => (weg = false));

  async function stuur(body) {
    const res = await deur('api/te-doen', body).catch(() => null);
    if (weg) return;
    if (!res?.ok) {
      const f = res ? await res.json().catch(() => ({})) : {};
      global.alert?.(f.fout ?? t('w.datLukteNiet'));
    }
    await laad();
  }

  /** Een herinnering zoals je hem zegt: de assistent leest de tijd. */
  async function nieuweHerinnering(zin) {
    const q = new URLSearchParams({ v: 'vrij', tekst: /^(herinner|remind)/i.test(zin) ? zin : `${nl() ? 'herinner me' : 'remind me'} ${zin}`, taal: global.taal.code });
    const b = await haal(`api/vraag?${q}`).catch(() => null);
    if (b?.opdracht?.pad === 'api/te-doen') await stuur(b.opdracht.body);
    else global.alert?.(b?.antwoord ?? t('w.datLukteNiet'));
  }

  /**
   * Zeg het onder + Nieuw: SunArc kiest zelf. Leest de dienst er een taak uit,
   * dan opent de nieuwe taak met die zin; een herinnering bewaart hij meteen.
   */
  async function zegNieuw(zin) {
    const q = new URLSearchParams({ v: 'vrij', tekst: zin, taal: global.taal.code, voorstel: '1' });
    const b = await haal(`api/vraag?${q}`).catch(() => null);
    if (b?.voorstel && global.plannen) return global.plannen.open({ zeg: zin, klaar: () => laad() });
    if (b?.opdracht?.pad === 'api/te-doen') return stuur(b.opdracht.body);
    return nieuweHerinnering(zin);
  }

  function zetKeuze(open) {
    keuzeOpen = open;
    tekenPagina();
    if (open) document.querySelector(`${telStand() ? '#tel' : '#wand'} .td-keuze [data-td-keuze]`)?.focus();
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest?.('[data-tedoen], [data-td-anders], [data-td-keuzeknop], [data-td-keuzedicht], [data-td-keuze], [data-td-agendas], [data-td-lijsttab], [data-td-gp-aan], [data-td-gp-weg], [data-td-gedaan], [data-td-item], [data-td-later], [data-td-opruim]');
    if (!el) return;
    // De agenda's openklappen, en een andere lijst kiezen (besluit 245).
    if (el.matches('[data-td-agendas]')) {
      agendasOpen = !agendasOpen;
      return tekenPagina();
    }
    if (el.matches('[data-td-lijsttab]')) {
      lijstOpen = el.dataset.tdLijsttab;
      return tekenPagina();
    }
    // De kaart op Thuis opent de tab (besluit 217).
    if (el.matches('[data-tedoen]')) {
      location.href = 'tedoen.html';
      return;
    }
    // + Nieuw (besluit 244): een herinnering of een taak.
    if (el.matches('[data-td-keuzeknop]')) return zetKeuze(!keuzeOpen);
    if (el.matches('[data-td-keuzedicht]')) return zetKeuze(false);
    if (el.matches('[data-td-keuze]')) {
      zetKeuze(false);
      if (el.dataset.tdKeuze === 'taak') return global.plannen?.open({ klaar: () => laad() });
      return document.querySelector(`${telStand() ? '#tel' : '#wand'} form[data-td-nieuw] input`)?.focus();
    }
    // Een taak pauzeren of weer aanzetten, net als op Vast en gepland.
    if (el.matches('[data-td-gp-aan]')) {
      const g = (data?.gepland ?? []).find((x) => x.id === el.dataset.tdGpAan);
      return g ? void stuur({ actie: 'aanpassen', id: g.id, aan: g.opdracht?.aan === false }) : undefined;
    }
    if (el.matches('[data-td-gp-weg]')) {
      const g = (data?.gepland ?? []).find((x) => x.id === el.dataset.tdGpWeg);
      if (!g || !global.confirm(t('tedoen.taakWegVraag', { wat: g.tekst }))) return undefined;
      return void stuur({ actie: 'annuleer', id: g.id });
    }
    if (el.matches('[data-td-gedaan]')) return void stuur({ actie: 'gedaan', id: el.dataset.tdGedaan }).then(sluitMoment);
    // Anders: zelf kiezen hoe lang (de tijdschuif), met de knop eronder die zegt hoe laat dat wordt.
    if (el.matches('[data-td-anders]')) {
      const vak = moment?.querySelector('.td-laterkeus');
      if (!vak) return undefined;
      const id = el.dataset.tdAnders;
      const zin = (v) => t('tedoen.herinnerOm', { klok: global.tijdschuif.straks(v) });
      vak.innerHTML = `${global.tijdschuif.html('later', { ...global.tijdschuif.hoeLang(5), vraag: t('tedoen.herinnerOver'), g: [120], woorden: ([v]) => ({ later: zin(v) }), op: ([v]) => (vak.querySelector('[data-td-later]').dataset.tdLater = String(v)) })}<button type="button" class="licht" data-td-later="120" data-td-id="${esc(id)}" data-ts-mee="later">${esc(zin(120))}</button>`;
      vak.hidden = false;
      el.setAttribute('aria-expanded', 'true');
      return undefined;
    }
    if (el.matches('[data-td-later]')) return void stuur({ actie: 'later', id: el.dataset.tdId, minuten: Number(el.dataset.tdLater) }).then(sluitMoment);
    // Afvinken op uid (besluit 218): een naam kan vaker op de lijst staan.
    if (el.matches('[data-td-item]')) return void stuur({ actie: el.dataset.tdKlaar === 'true' ? 'open' : 'klaar', lijst: el.dataset.tdLijst, item: el.dataset.tdItem, ...(el.dataset.tdUid ? { uid: el.dataset.tdUid } : {}) });
    if (el.matches('[data-td-opruim]')) {
      const soort = el.dataset.tdOpruim;
      // Eerst vragen: weghalen kan niet terug.
      if (opruimVraag !== soort) {
        opruimVraag = soort;
        tekenPagina();
        setTimeout(() => {
          if (opruimVraag !== soort) return;
          opruimVraag = null;
          tekenPagina();
        }, 5000);
        return;
      }
      opruimVraag = null;
      return void stuur({ actie: 'opruimen', lijst: soort });
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && keuzeOpen) zetKeuze(false);
  });
  document.addEventListener('submit', (e) => {
    const f = e.target.closest?.('[data-td-erbij], [data-td-nieuw], [data-td-zeg]');
    if (!f) return;
    e.preventDefault();
    const veld = f.querySelector('input');
    const v = veld.value.trim();
    veld.value = '';
    if (!v) return;
    if (f.matches('[data-td-zeg]')) {
      keuzeOpen = false;
      tekenPagina();
      void zegNieuw(v);
    } else if (f.matches('[data-td-nieuw]')) void nieuweHerinnering(v);
    else void stuur({ actie: 'toevoegen', lijst: f.dataset.tdLijst, item: v });
  });

  /* ------------------------------------------------------------ het moment */

  let moment = null;
  const gezegd = new Set();

  function sluitMoment() {
    moment?.remove();
    moment = null;
  }

  async function zeg(tekst) {
    try {
      const a = new Audio(`api/stem?tekst=${encodeURIComponent(tekst)}&taal=${global.taal.code}`);
      await a.play();
    } catch {
      await global.app.zegMetApparaat?.(tekst);
    }
  }

  function toonMoment(h) {
    if (moment?.dataset.id === h.id) return;
    sluitMoment();
    // Een wand in rust of met het scherm uit wordt wakker (besluit 164).
    dispatchEvent(new CustomEvent('sc-wek', { detail: 'herinnering' }));
    moment = document.createElement('div');
    moment.className = 'td-moment';
    moment.dataset.id = h.id;
    moment.setAttribute('role', 'alertdialog');
    moment.innerHTML = `<div class="td-kern"><i class="r3"></i><i class="r2"></i><i class="r1"></i><span class="td-bol"></span></div>
      <div class="td-tekst"><small>${svg(IK.klok)}${esc(klok(h.ms))} · ${esc(h.naam ? t('tedoen.herinneringVoor', { naam: h.naam }) : t('tedoen.herinnering'))}</small><h2>${esc(h.tekst)}</h2>
      <div class="td-knoppen"><button type="button" class="licht" data-td-gedaan="${esc(h.id)}">${svg(IK.vink, 2.4)}${esc(t('tedoen.gedaan'))}</button><button type="button" data-td-later="10" data-td-id="${esc(h.id)}">${esc(t('tedoen.over10'))}</button><button type="button" data-td-later="60" data-td-id="${esc(h.id)}">${esc(t('tedoen.overUur'))}</button><button type="button" data-td-anders="${esc(h.id)}" aria-expanded="false">${esc(t('tedoen.anders'))}</button></div><div class="td-laterkeus" hidden></div></div>
      <p class="td-onder">${svg(IK.tel)}${esc(h.voor ? t('tedoen.ookTelefoon', { naam: h.naam ?? '' }) : t('tedoen.zegGedaan'))}</p>`;
    (document.querySelector('#wand') ?? document.body).append(moment);
    if (!gezegd.has(h.id)) {
      gezegd.add(h.id);
      void zeg(t('tedoen.zegHet', { wat: h.tekst }));
    }
  }

  let klok20 = null;
  async function kijk() {
    if (telStand() || document.hidden) return;
    // Zelf vragen, niet via haal: een fout hier is geen "geen verbinding".
    const res = await fetch('api/te-doen?alleen=nu', { cache: 'no-store' }).catch(() => null);
    // Zonder te doen (een dienst zonder lijsten of agenda's): niet meer vragen.
    if (res?.status === 404) {
      clearInterval(klok20);
      return;
    }
    const r = res?.ok ? await res.json().catch(() => null) : null;
    const h = r?.speelt?.[0];
    if (h) toonMoment(h);
    else sluitMoment();
  }

  function start() {
    if (telStand()) return;
    // Eerst de pagina laten laden; daarna elke twintig seconden.
    setTimeout(() => void kijk(), 5000);
    klok20 = setInterval(() => void kijk(), 20_000);
  }

  global.tedoen = { laad, start, kijk, data: () => data, kleurVan };
  start();
  tekenGetal();
  // De tab zelf (besluit 217): de pagina, elke minuut vers.
  if (document.querySelector('[data-td-pagina]')) {
    global.app.start('tedoen');
    void laad();
    setInterval(() => void laad(), 60_000);
    addEventListener('voorbeeldklok', () => void laad());
    // Met de hand en witgoed op zon (besluit 238).
    if (global.hand) {
      const nu = () => void global.hand.laadNu().then(tekenPagina);
      nu();
      setInterval(nu, 60_000);
      global.addEventListener('handveranderd', nu);
    }
  }
})(window);
