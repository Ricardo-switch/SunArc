/*
 * De rondleiding (besluit 139 en 144, schets Wand-Inrichten-Compleet): dertien
 * stops op de echte pagina's, langs alle tabbladen en een kamer, met je eigen
 * huis, en dan Klaar. Het scherm wordt donker en
 * licht op waar het om gaat; een kaart vertelt. Iedereen krijgt hem de eerste
 * keer, na het filmpje of de eerste keer op Thuis; daarna achter het vraagteken
 * op Thuis. Overslaan kan altijd.
 *
 * Waar de rondleiding is, onthoudt dit tabblad (sessionStorage), zodat hij over
 * de pagina's heen loopt. Of je hem zag, onthoudt SunArc bij je account, dus
 * voor al je apparaten; zonder inlog alleen deze browser. Hij telt als gezien
 * zodra hij vanzelf begint, begint nooit vanzelf op een scherm van het huis, en
 * na een update niet opnieuw (het blad Vernieuwd biedt hem wel aan).
 *
 * Besluit 396 (kwaliteitsronde 3, blok 9): vijftien stops, met de strook en de
 * stand op Thuis, met de hand in de kamer, Vandaag in één stop, een taak die het
 * huis zelf doet bij Te doen, Energie met alles erop en de vier tegels met het
 * zoekveld, en hoe je een probleem meldt. Wat groter is dan het scherm, licht van boven op, met de kaart
 * eronder.
 */
(function (global) {
  'use strict';

  const { esc } = global.app;
  const GEZIEN = 'sc-rondleiding-gezien';
  const WAAR = 'sc-rondleiding';
  const ZIEN = '2';

  /**
   * Per stop: de pagina, waar en welke tekst (teksten.*.js: rond.<id>, op de
   * telefoon rond.<id>.tekstTel als die er is), en waar het licht op valt (wand,
   * telefoon). Vijftien stops en Klaar (besluit 144, 217, 396), en in de app van
   * Home Assistant de knop terug naar Home Assistant (besluit 202). Een stop met
   * `alsEr` slaat hij over als er niets staat om op te lichten.
   */
  const ALLE_STOPS = [
    {
      pagina: 'thuis.html',
      plek: 'thuis',
      id: 'huis',
      doel: ['#podium-wand', '#podium-tel'],
    },
    {
      // De strook onder het huis (besluit 313): wat SunArc nu doet en waarom. Alleen als hij er staat.
      pagina: 'thuis.html',
      plek: 'thuis',
      id: 'strook',
      doel: ['#wand [data-doet]', '#tel [data-doet]'],
      alsEr: true,
    },
    {
      // De stand (Dag, Nacht, Weg, Vakantie), bovenaan.
      pagina: 'thuis.html',
      plek: 'thuis',
      id: 'stand',
      doel: ['#balk button[data-modus], #wand button[data-modus]', '#tel button[data-modus]'],
      alsEr: true,
    },
    {
      pagina: 'thuis.html',
      plek: 'thuis',
      id: 'kamerTik',
      doel: ['#podium-wand .sc-tik', '#tel [data-kamers] > *'],
      eerste: true,
    },
    {
      pagina: 'kamer.html',
      plek: 'kamer',
      id: 'kamer',
      doel: ['#wand [data-blad]', '#tel [data-blad]'],
    },
    {
      pagina: 'thuis.html',
      plek: 'thuis',
      id: 'gevoel',
      doel: ['#wand [data-gevoel-kaart]', '#tel [data-gevoel-kaart]'],
    },
    {
      // Vandaag, met Gisteren en Morgen in dezelfde stop.
      pagina: 'vandaag.html',
      plek: 'vandaag',
      id: 'vandaag',
      doel: ['#wand [data-tijdlijn]', '#tel [data-wissel], #tel [data-zonkaart]'],
    },
    {
      pagina: 'tedoen.html',
      plek: 'tedoen',
      id: 'tedoen',
      doel: ['#wand [data-td-pagina]', '#tel [data-td-pagina]'],
    },
    {
      pagina: 'apparaten.html',
      plek: 'apparaten',
      id: 'apparaten',
      doel: ['#wand [data-apparaten]', '#tel [data-apparaten]'],
    },
    {
      // Energie: verbruik, sluipverbruik, aansluiting en de auto, niet alleen de panelen.
      pagina: 'opbrengst.html',
      plek: 'opbrengst',
      id: 'opbrengst',
      doel: ['#wand [data-links]', '#tel [data-titel], #tel [data-telinhoud] > :first-child'],
    },
    {
      pagina: 'assistent.html',
      plek: 'assistent',
      id: 'assistent',
      doel: ['#wand [data-kern]', '#tel [data-kern]'],
    },
    {
      pagina: 'thuis.html',
      plek: 'thuis',
      id: 'bel',
      doel: ['#balk [data-meldbel]', '#tel [data-meldbel]'],
    },
    {
      // Een probleem melden: op de wand de knop in de balk, op de telefoon in het menu (besluit 409, 431).
      pagina: 'thuis.html',
      plek: 'thuis',
      id: 'melden',
      doel: ['#balk [data-meld-probleem]', '#tel [data-menuknop]'],
    },
    {
      // Volledig scherm (besluit 202): hoe je naar Home Assistant gaat, en terug. Alleen in Home Assistant.
      pagina: 'thuis.html',
      plek: 'thuis',
      id: 'naarHA',
      doel: ['#balk [data-naar-ha-knop]', '#tel [data-menuknop]'],
      alleenInHA: true,
    },
    {
      pagina: 'instellingen.html',
      plek: 'instellingen',
      id: 'tandwiel',
      doel: ['#wand [data-groepen]', '#tel [data-groepen]'],
    },
    {
      pagina: 'huis-kan.html',
      plek: 'huisKan',
      id: 'huisKan',
      doel: ['#wand [data-groepen]', '#tel [data-groepen]'],
    },
    {
      pagina: 'thuis.html',
      plek: 'klaar',
      id: 'klaar',
      doel: null,
      klaar: true,
    },
  ];
  const STOPS = ALLE_STOPS.filter((s) => !s.alleenInHA || (global.app.inHA() && global.app.volledigGekozen()));
  /**
   * Welke reeks er loopt: de grote rondleiding, of een eigen korte op één
   * pagina (Daken en panelen, besluit 254), met zijn eigen "gezien".
   */
  const HOOFD = { id: 'rondleiding', stops: STOPS, gezien: GEZIEN, waarde: ZIEN, eigen: false };
  let reeks = HOOFD;

  const pagina = () => location.pathname.split('/').pop() || 'thuis.html';
  const lees = (opslag, sleutel) => {
    try {
      return opslag.getItem(sleutel);
    } catch {
      return null;
    }
  };
  const schrijf = (opslag, sleutel, waarde) => {
    try {
      if (waarde == null) opslag.removeItem(sleutel);
      else opslag.setItem(sleutel, waarde);
    } catch {
      // Dan alleen nu.
    }
  };
  /** Een rondleiding is gezien: in deze browser, en bij je account. */
  function zetGezien(id, sleutel, waarde) {
    schrijf(localStorage, sleutel, waarde);
    void global.app.deur('api/voorkeuren', { plek: 'tel', gezien: id }).catch(() => null);
  }
  /**
   * Mag een rondleiding vanzelf beginnen? Alleen als je hem nog nergens zag, en
   * niet op een scherm van het huis. Wat deze browser al wist, neemt je account over.
   */
  async function nogNooit(id, sleutel, waarde) {
    const hier = lees(localStorage, sleutel) != null;
    const v = await global.app.haal('api/voorkeuren').catch(() => null);
    const daar = v?.tel?.gezien ?? [];
    if (hier && v && !daar.includes(id)) zetGezien(id, sleutel, lees(localStorage, sleutel));
    else if (!hier && daar.includes(id)) schrijf(localStorage, sleutel, waarde);
    return !hier && !daar.includes(id) && v?.scherm !== true;
  }

  /**
   * Na een update komt eerst het nieuws: dan wacht een rondleiding die vanzelf
   * begint tot dat dicht is. Na het blad Vernieuwd begint hij deze keer niet:
   * daar kies je hem, en na Sla over komt hij de volgende keer.
   */
  async function naNieuws() {
    await global.nieuwsKlaar;
    const vernieuwd = document.querySelector('[data-vernieuwd]') != null;
    while (document.querySelector('[data-nieuwpop], [data-vernieuwd]')) await new Promise((verder) => setTimeout(verder, 200));
    return !vernieuwd;
  }

  /** De elementen waar het licht op valt, alleen wat zichtbaar is. */
  function doelen(stop) {
    if (!stop.doel) return [];
    const tel = document.documentElement.classList.contains('tel-stand');
    const els = [...document.querySelectorAll(stop.doel[tel ? 1 : 0])].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    return stop.eerste ? els.slice(0, 1) : els;
  }

  /** Waar het licht op valt: alle elementen samen, als één vlak op het scherm. */
  function vlak(stop) {
    const gekozen = doelen(stop);
    if (!gekozen.length) return null;
    const rs = gekozen.map((e) => e.getBoundingClientRect());
    const pad = 8;
    const left = Math.max(4, Math.min(...rs.map((r) => r.left)) - pad);
    const top = Math.max(4, Math.min(...rs.map((r) => r.top)) - pad);
    const right = Math.min(innerWidth - 4, Math.max(...rs.map((r) => r.right)) + pad);
    const bottom = Math.min(innerHeight - 4, Math.max(...rs.map((r) => r.bottom)) + pad);
    return { left, top, width: right - left, height: bottom - top };
  }

  const STIJL = `
    .rl-gat { position: fixed; z-index: 70; border-radius: 22px; box-shadow: 0 0 0 9999px rgba(4, 8, 16, 0.66), 0 0 0 3px rgba(255, 255, 255, 0.9), 0 0 34px rgba(111, 211, 255, 0.55); pointer-events: none; transition: all 0.35s ease; }
    .rl-gat.leeg { left: 50% !important; top: 50% !important; width: 0 !important; height: 0 !important; box-shadow: 0 0 0 9999px rgba(4, 8, 16, 0.72); }
    .rl-kaart { position: fixed; z-index: 71; width: 340px; padding: 20px 22px; border-radius: 22px; background: #f2f6f9; color: #0b1424; box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5); transition: left 0.35s ease, top 0.35s ease; }
    .rl-kaart .plek { font-size: 12.5px; font-weight: 700; color: #5b6b7b; display: flex; align-items: center; gap: 8px; }
    .rl-kaart .plek b { width: 24px; height: 24px; border-radius: 50%; background: #0b1424; color: #fff; display: grid; place-items: center; font-size: 12px; }
    .rl-kaart h2 { font-family: var(--kop); font-weight: 600; font-size: 24px; line-height: 1.12; margin: 8px 0 0; }
    .rl-kaart p { margin: 8px 0 0; font-size: 15px; line-height: 1.45; color: #34414f; }
    .rl-kaart .onder { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-top: 16px; flex-wrap: wrap; }
    .rl-kaart .stippen { display: flex; gap: 5px; }
    .rl-kaart .stippen i { width: 7px; height: 7px; border-radius: 50%; background: #c3ccd5; }
    .rl-kaart .stippen i.aan { background: #0b1424; width: 20px; border-radius: 4px; }
    .rl-kaart button { height: 40px; padding: 0 16px; border-radius: 12px; border: 0; background: #0b1424; color: #fff; font: inherit; font-size: 14.5px; font-weight: 700; cursor: pointer; }
    .rl-kaart button.licht { background: none; color: #34414f; padding: 0 6px; }
    .rl-kaart button:focus-visible { outline: 2px solid #0b1424; outline-offset: 2px; }
    html.tel-stand .rl-kaart { left: 12px !important; right: 12px; width: auto; }
    @media (prefers-reduced-motion: reduce) { .rl-gat, .rl-kaart { transition: none; } }
  `;

  let nu = -1;
  /** Begint hij zo, maar wacht hij nog tot er iets is om op te lichten. */
  let komt = false;
  const bezig = () => komt || nu >= 0;
  let gat = null;
  let kaart = null;
  /** Het licht volgt de pagina zolang die nog laadt of verschuift (besluit 398); eerst in beeld houden. */
  let volg = null;
  let getoond = 0;

  function opruimen() {
    gat?.remove();
    kaart?.remove();
    gat = null;
    kaart = null;
    clearInterval(volg);
    volg = null;
    removeEventListener('resize', plaats);
    removeEventListener('scroll', plaats, true);
    removeEventListener('keydown', toets);
  }

  function stop() {
    opruimen();
    nu = -1;
    if (!reeks.eigen) schrijf(sessionStorage, WAAR, null);
  }

  function toets(e) {
    if (e.key === 'Escape') stop();
  }

  /** De kaart naast het licht: rechts als het past, anders links, anders eronder of erboven. */
  function plaats() {
    if (nu < 0 || !kaart) return;
    const s = reeks.stops[nu];
    const v = vlak(s);
    const tel = document.documentElement.classList.contains('tel-stand');
    if (!v) {
      gat.classList.add('leeg');
      kaart.style.left = `${Math.max(12, (innerWidth - kaart.offsetWidth) / 2)}px`;
      kaart.style.top = `${Math.max(12, (innerHeight - kaart.offsetHeight) / 2)}px`;
      return;
    }
    gat.classList.remove('leeg');
    const w = kaart.offsetWidth;
    const h = kaart.offsetHeight;
    /*
     * Past de kaart nergens naast, boven of onder (een hele pagina, besluit 396), dan licht alleen het bovenste deel op
     * en staat de kaart eronder; niet meer over de kop of over waar het om gaat.
     */
    const naast = !tel && (v.left + v.width + 20 + w < innerWidth || v.left - 20 - w > 0);
    const erOnder = v.top + v.height + 16 + h < innerHeight;
    const erBoven = v.top - h - 16 > 0;
    if (!naast && !erOnder && !erBoven) {
      /*
       * Het licht houdt op onder de laatste hele rij die boven de kaart past (besluit 398): niet dwars door een kaart,
       * een grafiek of een tegel. Lukt dat niet, dan net boven de kaart.
       */
      const grens = innerHeight - h - 16;
      let onder = 0;
      const kijk = (el, diep) => {
        for (const c of el.children) {
          const r = c.getBoundingClientRect();
          if (r.height < 24 || r.top < v.top) continue;
          if (r.bottom + 8 <= grens) onder = Math.max(onder, r.bottom);
          else if (diep < 3) kijk(c, diep + 1);
        }
      };
      for (const el of doelen(s)) kijk(el, 1);
      v.height = Math.max(80, onder ? onder + 8 - v.top : grens - v.top);
      Object.assign(gat.style, { left: `${v.left}px`, top: `${v.top}px`, width: `${v.width}px`, height: `${v.height}px` });
      kaart.style.left = `${tel ? 12 : Math.max(12, Math.min(innerWidth - w - 12, v.left + v.width / 2 - w / 2))}px`;
      kaart.style.top = `${innerHeight - h - 12}px`;
      return;
    }
    Object.assign(gat.style, { left: `${v.left}px`, top: `${v.top}px`, width: `${v.width}px`, height: `${v.height}px` });
    let left;
    let top;
    if (tel) {
      left = 12;
      top = v.top + v.height + 14 + h < innerHeight ? v.top + v.height + 14 : Math.max(12, v.top - h - 14);
    } else if (v.left + v.width + 20 + w < innerWidth) {
      left = v.left + v.width + 20;
      top = v.top + v.height / 2 - h / 2;
    } else if (v.left - 20 - w > 0) {
      left = v.left - 20 - w;
      top = v.top + v.height / 2 - h / 2;
    } else {
      left = v.left + v.width / 2 - w / 2;
      top = v.top + v.height + 16 + h < innerHeight ? v.top + v.height + 16 : v.top - h - 16;
    }
    kaart.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, left))}px`;
    kaart.style.top = `${Math.max(12, Math.min(innerHeight - h - 12, top))}px`;
  }

  function toon(i) {
    nu = i;
    komt = false;
    if (!reeks.eigen) schrijf(sessionStorage, WAAR, String(i));
    const s = reeks.stops[i];
    // Een andere pagina: daarheen, en daar verder.
    if (!reeks.eigen && s.pagina !== pagina()) {
      opruimen();
      location.href = s.pagina;
      return;
    }
    // Niets om op te lichten bij een stop die er alleen soms is (de strook, de stand): door naar de volgende.
    if (s.alsEr && !vlak(s)) return toon(i + 1);
    if (!document.getElementById('rl-stijl')) {
      const st = document.createElement('style');
      st.id = 'rl-stijl';
      st.textContent = STIJL;
      document.head.append(st);
    }
    if (!gat) {
      gat = document.createElement('div');
      gat.className = 'rl-gat';
      document.body.append(gat);
      kaart = document.createElement('div');
      kaart.className = 'rl-kaart';
      kaart.setAttribute('role', 'dialog');
      kaart.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.hasAttribute('data-rl-overslaan')) stop();
        else if (b.hasAttribute('data-rl-volgende')) {
          // Een stop die eerst iets omzet (de wissel naar het huis): tikken, dan wachten tot het er staat.
          const v = reeks.stops[nu + 1];
          const tel = document.documentElement.classList.contains('tel-stand');
          const knop = v?.doe ? document.querySelector(v.doe[tel ? 1 : 0]) : null;
          if (knop) {
            knop.click();
            zodraKlaar(nu + 1);
          } else toon(nu + 1);
        }
        else if (b.hasAttribute('data-rl-klaar')) stop();
        else if (b.hasAttribute('data-rl-film')) {
          stop();
          void global.film?.speel({});
        }
      });
      document.body.append(kaart);
      addEventListener('resize', plaats);
      addEventListener('scroll', plaats, true);
      addEventListener('keydown', toets);
    }
    // Een eigen reeks telt al zijn stops; de laatste heeft Klaar in plaats van Volgende.
    const genummerd = reeks.eigen ? reeks.stops.length : reeks.stops.length - 1;
    const stippen = reeks.stops.slice(0, genummerd).map((_, n) => `<i class="${n === i ? 'aan' : ''}"></i>`).join('');
    const t = global.t;
    const slot = s.klaar && !reeks.eigen;
    kaart.setAttribute('aria-label', slot ? t('rond.klaarLabel') : t('rond.stopLabel', { nr: i + 1, van: genummerd }));
    // Op de telefoon een eigen kop of zin, als die er is.
    const woord = (deel) => t(`rond.${s.id}.${document.documentElement.classList.contains('tel-stand') && global.taal?.heeft?.(`rond.${s.id}.${deel}Tel`) ? `${deel}Tel` : deel}`);
    kaart.innerHTML = `<span class="plek">${slot ? '' : `<b>${i + 1}</b>`}${esc(t(`rond.plek.${s.plek}`))}</span><h2>${esc(woord('kop'))}</h2><p>${esc(woord('tekst'))}</p>
      <div class="onder">${reeks.eigen && i === reeks.stops.length - 1
        ? `<span class="stippen" aria-hidden="true">${stippen}</span><button type="button" data-rl-klaar>${esc(t('algemeen.klaar'))}</button>`
        : s.klaar
        ? `${global.film ? `<button type="button" class="licht" data-rl-film>${esc(t('rond.film'))}</button>` : '<span></span>'}<button type="button" data-rl-klaar>${esc(t('algemeen.klaar'))}</button>`
        : `<span class="stippen" aria-hidden="true">${stippen}</span><span><button type="button" class="licht" data-rl-overslaan>${esc(t('rond.overslaan'))}</button><button type="button" data-rl-volgende>${esc(t('rond.volgende'))}</button></span>`}</div>`;
    // Wat buiten beeld staat, eerst in beeld: in een kolom die scrolt, of op de telefoon.
    if (s.doel) {
      const tel = document.documentElement.classList.contains('tel-stand');
      const el = document.querySelector(s.doel[tel ? 1 : 0].split(',')[0]);
      // Wat groter is dan half het scherm, vanaf de bovenkant (besluit 396): anders begint een pagina halverwege.
      const groot = (el?.getBoundingClientRect().height ?? 0) > innerHeight / 2;
      el?.scrollIntoView({ block: groot ? 'start' : tel ? 'center' : 'nearest', behavior: 'instant' });
    }
    plaats();
    getoond = Date.now();
    clearInterval(volg);
    volg = setInterval(() => {
      // De eerste seconden: schoof het doel door later geladen inhoud uit beeld, dan weer terug in beeld.
      if (s.doel && Date.now() - getoond < 5000) {
        const tel = document.documentElement.classList.contains('tel-stand');
        const el = doelen(s)[0];
        const r = el?.getBoundingClientRect();
        if (r && r.height <= innerHeight / 2 && (r.top < 0 || r.bottom > innerHeight)) el.scrollIntoView({ block: tel ? 'center' : 'nearest', behavior: 'instant' });
      }
      plaats();
    }, 250);
    kaart.querySelector('[data-rl-volgende], [data-rl-klaar]')?.focus({ preventScroll: true });
  }

  /** Wachten tot er iets is om op te lichten, hooguit een paar seconden. */
  function zodraKlaar(i) {
    const begin = Date.now();
    komt = true;
    const kijk = () => {
      const s = reeks.stops[i];
      if (!s.doel || vlak(s) || Date.now() - begin > 4000) toon(i);
      else setTimeout(kijk, 150);
    };
    setTimeout(kijk, 400);
  }

  /** Vanaf de eerste stop op deze pagina (de hulp op elke tab, besluit 187), of van het begin. */
  function start() {
    reeks = HOOFD;
    zetGezien(HOOFD.id, HOOFD.gezien, HOOFD.waarde);
    zodraKlaar(Math.max(0, STOPS.findIndex((s) => s.pagina === pagina())));
  }

  /*
   * Bij het laden: verder waar hij was, als deze pagina aan de beurt is; op Thuis
   * met #rondleiding vanaf het begin; en de eerste keer op Thuis vanzelf.
   */
  async function bijLaden() {
    const waar = Number(lees(sessionStorage, WAAR));
    if (lees(sessionStorage, WAAR) != null && Number.isInteger(waar) && STOPS[waar]?.pagina === pagina()) return zodraKlaar(waar);
    if (pagina() !== 'thuis.html') return;
    if (location.hash === '#rondleiding') {
      history.replaceState(null, '', location.pathname);
      return start();
    }
    // Niet vanzelf in het voorbeeldhuis: daar wijst Probeer dit de weg (besluit 237).
    if (/\/voorbeeld\//.test(location.pathname)) return;
    if ((await nogNooit(HOOFD.id, HOOFD.gezien, HOOFD.waarde)) && (await naNieuws()) && !bezig()) start();
  }

  /**
   * Een eigen korte rondleiding op deze pagina, de eerste keer (of altijd met
   * `altijd`). Niet als er al een loopt, en niet in het voorbeeldhuis.
   */
  async function eigen(id, stops, altijd = false) {
    const sleutel = `sc-rond-${id}-gezien`;
    if (nu >= 0 || !stops.length || /\/voorbeeld\//.test(location.pathname)) return;
    if (!altijd && (!(await nogNooit(id, sleutel, '1')) || !(await naNieuws()) || bezig())) return;
    reeks = { id, stops, gezien: sleutel, waarde: '1', eigen: true };
    zetGezien(id, sleutel, '1');
    zodraKlaar(0);
  }

  global.rondleiding = { start, stop, eigen, STOPS, actief: () => nu >= 0, bezig, gezienZetten: () => zetGezien(HOOFD.id, GEZIEN, ZIEN) };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', () => void bijLaden());
  else void bijLaden();
})(window);
