/*
 * Het huis zoals getekend, op Thuis, een kamer, de assistent, Inrichten, de film en het always-on display
 * (stap a van de nieuwe tekenaar; schets design/app2/thuis-nieuw.js).
 *
 * De nieuwe tekenaar (kit/huis-maat.js) tekent het huis zoals het in Je huis
 * staat, met de vaste lijst van modellen (kit/huis-modellen.js). Dit bestand
 * bouwt daarvoor de tekenaar van Je huis op uit `api/huistekening`, alleen om
 * te tekenen (er wordt niets bewaard), en zet wat Thuis al weet (de
 * temperaturen, wat aan staat, de screens, de stroom, de zon) om naar zijn
 * opties.
 *
 * Voorlopig staat het poppenhuis (kit/huis.js) er nog: de nieuwe tekenaar komt
 * alleen als hij aan staat (`?tekenaar=maat` in het adres, `?tekenaar=poppenhuis`
 * zet hem weer uit; daarna onthoudt dit scherm het). De keuze bij Weergave komt
 * in een volgende stap. Zonder tekening in Je huis, of als er iets misgaat,
 * blijft het poppenhuis. De motor en de modellen laadt het pas als hij aan staat.
 *
 * huisThuis.teken(el, model, { soort, breedte, hoogte, huisData, kamerId, gekozen, avond, vers, opnieuw })
 * tekent in `el` en geeft true; false betekent: teken het poppenhuis. `opnieuw`
 * wordt aangeroepen zodra de tekenaar klaar is (de eerste keer laden).
 */
(function (global) {
  'use strict';
  if (global.huisThuis) return;
  const SLEUTEL = 'sc-tekenaar';
  const t = (k, p) => global.t(k, p);

  /**
   * Staat de nieuwe tekenaar aan? Bij Weergave (Het huis zoals getekend, voor jou op elk scherm). Het adres kan het op
   * één scherm nog anders zetten (`?tekenaar=maat` of `?tekenaar=poppenhuis`, dat scherm onthoudt het tot je bij
   * Weergave kiest).
   */
  function aan() {
    let keuze = null;
    try {
      keuze = new URLSearchParams(location.search).get('tekenaar');
      if (keuze === 'maat' || keuze === 'poppenhuis') localStorage.setItem(SLEUTEL, keuze);
      else keuze = localStorage.getItem(SLEUTEL);
    } catch {
      // Zonder opslag: alleen wat het adres zegt.
    }
    if (keuze === 'maat' || keuze === 'poppenhuis') return keuze === 'maat';
    // Stap 5 (besluit 370): niet meer bij Weergave; wie het Standaardhuis koos, ziet dat (zie laad).
    return true;
  }

  const staat = { tk: null, bezig: null, fout: false, foutTot: 0, afdruk: null, opnieuw: new Set(), pogingen: 0 };
  /*
   * Een bewuste reden voor het standaardhuis: nog niets getekend, of het Standaardhuis gekozen. Dat blijft zo tot de
   * pagina opnieuw laadt. Een andere fout (de dienst herstart, het netwerk hapert) is tijdelijk: na een minuut
   * probeert Thuis het opnieuw, zonder te vernieuwen (na een update bleef anders het standaardhuis staan).
   */
  class Bewust extends Error {}
  // In de paginatests korter (`window.__huisOpnieuwMs`), zodat een test niet een minuut wacht.
  const OPNIEUW_NA_MS = typeof global.__huisOpnieuwMs === 'number' ? global.__huisOpnieuwMs : 60_000;
  /*
   * Of dit scherm de vorige keer een tekening vond: '1' of '0'. Met '1' (of nog onbekend) staat er
   * tijdens het laden een rustige gloed in plaats van even het poppenhuis; met '0' meteen het poppenhuis.
   * Na '0:' de vingerafdruk van de tekening die toen niet lukte: is die niet veranderd, dan laadt dit
   * scherm de tekenaar (vijftien scripts) niet nog eens voor niets (stap 4, Thuis lichter).
   */
  const ER = 'sc-tekening-er';
  const erWas = () => {
    try {
      return localStorage.getItem(ER);
    } catch {
      return null;
    }
  };
  const nietGelukt = () => erWas()?.startsWith('0') === true;
  /*
   * Gebruikt dit huis een getekend huis (of nog onbekend, een nieuw scherm)? Dan nooit het poppenhuis bij een
   * tijdelijke fout: een rustige gloed, en snel opnieuw proberen (5, 10, 20, 40 seconden, dan elke minuut).
   * Zo laden ook de scripts van het poppenhuis niet voor niets. Alleen een bewuste reden geeft het poppenhuis.
   */
  const metTekening = () => !nietGelukt();
  const wachtTijd = () => (metTekening() ? Math.min(OPNIEUW_NA_MS, 5_000 * 2 ** Math.min(staat.pogingen, 4)) : OPNIEUW_NA_MS);
  /** Wie wil tekenen als het opnieuw proberen klaar is. */
  const roepAlle = (wie) => {
    const al = new Set([...wie, ...staat.opnieuw]);
    staat.opnieuw.clear();
    al.forEach((f) => {
      try {
        f();
      } catch (e2) {
        console.warn(e2);
      }
    });
  };
  /** Een korte vingerafdruk van de tekening: verandert hij, dan is er iets getekend of veranderd. */
  const vingerafdruk = (d) => {
    const s = JSON.stringify(d ?? null);
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  };
  const onthoud = (ja) => {
    try {
      localStorage.setItem(ER, ja ? '1' : staat.afdruk ? `0:${staat.afdruk}` : '0');
    } catch {
      // Zonder opslag: de volgende keer weer de gloed.
    }
  };
  /*
   * Scripts laden: allemaal tegelijk ophalen, en ze draaien in de volgorde van de lijst (async = false), want elk deel
   * leunt op het vorige (eerst één voor één, dat wachtte per script op het netwerk).
   */
  const laadScripts = (lijst) =>
    Promise.all(
      lijst.map(
        (src) =>
          new Promise((ok, fout) => {
            const er = /** @type {HTMLScriptElement | null} */ (document.querySelector(`script[data-huisthuis="${src}"]`));
            if (er) {
              if (er.dataset.klaar) return ok();
              er.addEventListener('load', () => ok());
              er.addEventListener('error', fout);
              return;
            }
            const s = document.createElement('script');
            s.src = src;
            s.async = false;
            s.dataset.huisthuis = src;
            s.onload = () => {
              s.dataset.klaar = '1';
              ok();
            };
            s.onerror = fout;
            document.head.append(s);
          }),
      ),
    );

  /** De motor en de modellen laden, de tekening ophalen en de tekenaar opbouwen, op een svg die niemand ziet. */
  async function laad() {
    // Lukte het de vorige keer niet: eerst de tekening. Is die dezelfde, dan niet de hele tekenaar laden.
    // Lukte het wel: de tekening en de scripts tegelijk.
    const tekening = global.app.haal('api/huistekening');
    if (nietGelukt()) {
      staat.afdruk = vingerafdruk(await tekening);
      if (erWas() === `0:${staat.afdruk}`) throw new Bewust('nog niets getekend in Je huis (zoals de vorige keer)');
    }
    const [d] = await Promise.all([tekening, laadScripts(['kit/huistekenen-vloer.js', 'kit/huistekenen-blad.js', 'kit/huistekenen-kaart.js', 'kit/huistekenen-teken.js', 'kit/huistekenen-gebaar.js', 'kit/huistekenen.js', 'kit/huis-modellen.js', 'kit/huis-kerst.js', 'kit/huis-maat-hemel.js', 'kit/huis-maat-buiten.js', 'kit/huis-maat-meubels.js', 'kit/huis-maat-apparaten.js', 'kit/huis-maat-vorm.js', 'kit/huis-maat.js', 'huisvoor.js', 'huisthuis-opties.js'])]);
    staat.afdruk = vingerafdruk(d);
    // Het Standaardhuis gekozen (besluit 370): dan het standaardhuis, ook als er getekend is. Alleen deze keuze telt;
    // de oude schakelaar bij Weergave niet meer (die laadde later en zette het getekende huis terug naar het standaardhuis).
    if (d.manier === 'standaard') throw new Bewust('het Standaardhuis is gekozen');
    const hv = global.huisVoor;
    const huis = hv.huisVoorMotor(d);
    if (!huis.etages.length) throw new Bewust('geen etages');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:fixed;left:-4000px;top:0;width:800px;height:600px;visibility:hidden;pointer-events:none';
    document.body.append(svg);
    const beneden = huis.etages.find((e) => e.id === 'bg')?.id ?? huis.etages.at(-1).id;
    const tk = global.huistekenen.maak(svg, huis, { stand: 'kamers', etage: beneden, tekening: hv.zonderLosBuiten(d, huis), openingen: true, vast: huis.vast ?? [hv.HUIS_OP_ERF] });
    // Nog niets getekend in Je huis (het voorbeeldhuis, een nieuw huis): geen lege dozen, dan blijft het poppenhuis.
    // Stap 2: een ruimte met een eigen naam telt ook als getekend, niet alleen een ruimte die aan een kamer hangt.
    const binnen = huis.etages.filter((e) => !e.buiten).map((e) => tk.st.vloeren[e.id]);
    if (!binnen.some((v) => Object.values(v?.ruimtes ?? {}).some((r) => r.kamer || r.naam))) {
      svg.remove();
      throw new Bewust('nog niets getekend in Je huis');
    }
    // De kamers binnen die nog geen vak hebben: Thuis zet ze in een regel onder het huis.
    // Een kamer met alleen vakken per zone (`kamer~zone`, besluit 373) heeft ook een vak.
    const gekoppeld = new Set(binnen.flatMap((v) => Object.values(v?.ruimtes ?? {}).map((r) => r.kamer?.split('~')[0]).filter(Boolean)));
    staat.zonderVak = huis.kamers.filter((k) => k.etage !== hv.BUITEN_ETAGE && !k.deelVan && k.id !== hv.HUIS_OP_ERF && !gekoppeld.has(k.id)).map((k) => ({ id: k.id, naam: k.naam }));
    staat.tk = tk;
  }

  /** Is de tekenaar er? Zo niet, dan begint het laden, en `opnieuw` tekent als hij klaar is. */
  function klaar(opnieuw) {
    if (staat.tk) return true;
    // Wie wil tekenen, krijgt het seintje (ook als het laden al eerder begon): Thuis, de telefoon, het always-on display.
    if (opnieuw) staat.opnieuw.add(opnieuw);
    if (!staat.bezig && !staat.fout) {
      staat.bezig = laad()
        .then(() => {
          staat.pogingen = 0;
          onthoud(true);
          [...staat.opnieuw].forEach((f) => {
            try {
              f();
            } catch (e2) {
              console.warn(e2);
            }
          });
          staat.opnieuw.clear();
        })
        .catch((e) => {
          const wie = [...staat.opnieuw];
          const roep = () => wie.forEach((f) => {
            try {
              f();
            } catch (e2) {
              console.warn(e2);
            }
          });
          if (e instanceof Bewust) {
            staat.fout = true;
            onthoud(false);
          } else {
            // Tijdelijk: niet onthouden, en over een minuut opnieuw. Zelf opnieuw tekenen: niet wachten tot de pagina
            // toevallig opnieuw tekent (zonder nieuwe metingen bleef het standaardhuis staan).
            staat.bezig = null;
            const ms = wachtTijd();
            staat.pogingen++;
            staat.foutTot = Date.now() + ms;
            setTimeout(() => roepAlle(wie), ms + 50);
          }
          // Een bewuste keuze (het Standaardhuis, nog niets getekend) is geen waarschuwing.
          if (e instanceof Bewust) console.info(`Het poppenhuis, bewust: ${e.message}.`);
          else console.warn(!metTekening() ? 'Het huis zoals getekend laadde niet; het poppenhuis blijft.' : 'Het huis zoals getekend laadde nog niet; zo opnieuw.', e);
          // Er stond een gloed: nu het poppenhuis, of bij een getekend huis de gloed tot het opnieuw lukt.
          staat.opnieuw.clear();
          roep();
        });
    }
    return false;
  }

  /*
   * Draaien met een vinger of de muis (Ricardo): horizontaal vegen draait het huis om zijn as; een tik
   * blijft een tik (pas vanaf 8 pixels opzij draait het). Na 20 seconden zonder aanraken draait het in een halve seconde
   * terug naar de vaste kant, zodat Thuis altijd hetzelfde begint; met Huis blijft gedraaid bij Weergave blijft het staan
   * (kwaliteitsronde 3, blok 7c).
   */
  /*
   * De regen als eigen laag boven het huis. In de tekening zelf
   * schilderde de browser bij elk beeld het hele huis opnieuw, met de schaduw en het glas van de kaarten erboven. Een
   * eigen laag die als geheel schuift, doet de grafische chip zonder het huis aan te raken. De laag ligt precies over de
   * tekening, vangt geen tikken, en blijft staan als alleen het huis opnieuw getekend wordt (bij het draaien), zodat
   * de regen doorvalt in plaats van telkens opnieuw te beginnen.
   */
  let regenNr = 0;
  function zetHuis(el, huisSvg, regen, B, H) {
    const sleutel = regen ? `${B}x${H}|${regen.dx}|${regen.dy}|${regen.dur}|${regen.svg.length}` : '';
    const oud = el.firstElementChild;
    const laag = el.querySelector(':scope > [data-regen]');
    if (oud?.tagName.toLowerCase() === 'svg' && (laag?.dataset.regen ?? '') === sleutel) {
      const tpl = document.createElement('template');
      tpl.innerHTML = huisSvg;
      el.replaceChild(tpl.content.firstElementChild, oud);
      return;
    }
    // Valt er regen, dan zonder waas onder de strook die over het huis ligt (thuis.html, .doet).
    el.toggleAttribute('data-regen-valt', !!regen);
    if (!regen) {
      el.innerHTML = huisSvg;
      return;
    }
    const naam = `hm-regen-val-${++regenNr}`;
    // Aan alle kanten zacht weg (besluit 452), zodat je het vak van de regen niet ziet.
    const zacht = 'mask-image: linear-gradient(90deg, transparent, #000 9%, #000 91%, transparent), linear-gradient(transparent, #000 9%, #000 88%, transparent); mask-composite: intersect';
    el.innerHTML = `${huisSvg}<div data-regen="${sleutel}" aria-hidden="true" style="position: absolute; overflow: hidden; pointer-events: none; ${zacht}"><svg viewBox="0 0 ${B} ${H}" style="display: block; overflow: visible; will-change: transform; animation: ${naam} ${regen.dur}s linear infinite"><style></style>${regen.svg}</svg></div>`;
    // Precies over de tekening: dezelfde plek en maat (de wand schaalt het geheel; dat geldt dan voor beide).
    // Een vak dat gewoon in de pagina staat (de telefoon) wordt het anker, zonder te verschuiven: de top en left van de
    // algemene .podium gelden dan ineens, dus die op automatisch.
    if (getComputedStyle(el).position === 'static') Object.assign(el.style, { position: 'relative', inset: 'auto' });
    const huis = el.firstElementChild;
    const vak = el.lastElementChild;
    const w = huis.clientWidth || B;
    const h = huis.clientHeight || H;
    // Een svg heeft geen offsetLeft: de plek uit het scherm, terug naar de maat van het vak (de wand kan geschaald zijn).
    const er = el.getBoundingClientRect();
    const hr = huis.getBoundingClientRect();
    const schaal = el.offsetWidth ? er.width / el.offsetWidth : 1;
    const links = (hr.left - er.left) / schaal - el.clientLeft;
    const boven = (hr.top - er.top) / schaal - el.clientTop;
    Object.assign(vak.style, { left: `${links.toFixed(1)}px`, top: `${boven.toFixed(1)}px`, width: `${w}px`, height: `${h}px` });
    const val = vak.firstElementChild;
    Object.assign(val.style, { width: `${w}px`, height: `${h}px` });
    // Vaste getallen in de val (geen variabelen), zodat de grafische chip hem zelf kan afspelen.
    val.querySelector('style').textContent = `@keyframes ${naam} { to { transform: translate(${((regen.dx * w) / B).toFixed(1)}px, ${((regen.dy * h) / H).toFixed(1)}px); } }`;
  }

  const draai = new WeakMap();
  /** De laatste tekening per plek: met welke opties, en het svg-element (zie tekenNu). */
  const laatste = new WeakMap();
  const draaiTeken = new WeakMap();
  const TERUG_MS = 20_000;
  function draaiBij(el, tekenNu) {
    draaiTeken.set(el, tekenNu);
    if (el.dataset.draai) return;
    el.dataset.draai = '1';
    let begin = null;
    let gesleept = false;
    let terugTimer = null;
    let raf = 0;
    const opnieuw = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => draaiTeken.get(el)?.());
    };
    const terug = () => {
      clearTimeout(terugTimer);
      terugTimer = setTimeout(() => {
        const van = draai.get(el) ?? 0;
        if (!van || global.app?.weergave?.()?.blijftGedraaid === true) return;
        const t0 = performance.now();
        const stap = (nu) => {
          const f = Math.min(1, (nu - t0) / 500);
          draai.set(el, van * (1 - (1 - (1 - f) ** 3)));
          draaiTeken.get(el)?.();
          if (f < 1) requestAnimationFrame(stap);
          else draai.set(el, 0);
        };
        requestAnimationFrame(stap);
      }, TERUG_MS);
    };
    el.addEventListener('pointerdown', (e) => {
      begin = { x: e.clientX, y: e.clientY, hoek: draai.get(el) ?? 0, id: e.pointerId };
      gesleept = false;
    });
    el.addEventListener('pointermove', (e) => {
      if (!begin || e.pointerId !== begin.id) return;
      const dx = e.clientX - begin.x;
      if (!gesleept && (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - begin.y))) return;
      if (!gesleept) {
        gesleept = true;
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          // Zonder vangen draait het alleen zolang de vinger op het huis blijft.
        }
      }
      draai.set(el, begin.hoek + dx * 0.45);
      opnieuw();
    });
    const los = (e) => {
      if (!begin || e.pointerId !== begin.id) return;
      begin = null;
      if (gesleept) terug();
    };
    el.addEventListener('pointerup', los);
    el.addEventListener('pointercancel', los);
    // Na slepen geen tik op een kamer.
    el.addEventListener(
      'click',
      (e) => {
        if (!gesleept) return;
        gesleept = false;
        e.stopPropagation();
        e.preventDefault();
      },
      true,
    );
  }

  /** De plek van het huis terwijl het laadt: een zachte gloed, zonder tekst. */
  function gloed(B, H) {
    return `<svg viewBox="0 0 ${B} ${H}" width="${B}" height="${H}" aria-hidden="true" data-huis-laadt><defs><radialGradient id="ht-laadt"><stop offset="0" stop-color="#6fd3ff" stop-opacity="0.10"/><stop offset="1" stop-color="#6fd3ff" stop-opacity="0"/></radialGradient></defs><ellipse cx="${B / 2}" cy="${H * 0.58}" rx="${B * 0.36}" ry="${H * 0.3}" fill="url(#ht-laadt)"/></svg>`;
  }

  /**
   * Tekent het huis zoals getekend in `el`; false: teken het poppenhuis.
   * @param {Element} el
   * @param {any} model
   * @param {{ soort?: string, tel?: boolean, breedte?: number, hoogte?: number, huisData?: any, zonData?: any, kamerId?: string | null, gekozen?: string | null, avond?: boolean, vers?: boolean, opnieuw?: (() => void) | null }} [opts]
   */
  function teken(el, model, { soort = 'thuis', tel = false, breedte, hoogte, huisData = null, zonData = null, kamerId = null, gekozen = null, avond = false, vers = false, opnieuw = null } = {}) {
    if (!el || !aan() || staat.fout) return false;
    const B = Math.round(breedte ?? el.clientWidth ?? 860);
    const H = Math.round(hoogte ?? 612);
    // Even een fout bij een getekend huis: de gloed blijft staan tot het opnieuw lukt, nooit het poppenhuis.
    if (Date.now() < staat.foutTot) {
      if (!metTekening()) return false;
      if (opnieuw) staat.opnieuw.add(opnieuw);
      if (!el.querySelector('[data-huis-laadt]')) el.innerHTML = gloed(B, H);
      return true;
    }
    if (!klaar(opnieuw)) {
      // Nog aan het laden: een rustige gloed waar het huis komt, niet even het poppenhuis (Ricardo).
      if (nietGelukt()) return false;
      if (!el.querySelector('[data-huis-laadt]')) el.innerHTML = gloed(B, H);
      return true;
    }
    try {
      const { opties, tuinKorter, alsEtage, alsRust } = global.huisOpties;
      const o = /** @type {any} */ (opties(staat.tk, model, huisData));
      // Op Thuis en het always-on display de tuin op schaal; alleen een heel diepe tuin korter, zodat het huis groot staat. Bij een kamer op ware afstand.
      if (soort !== 'kamer' && soort !== 'etage') tuinKorter(o, o.huisDoos);
      if (soort === 'kamer') alsEtage(o, staat.tk, huisData, kamerId);
      else if (soort === 'rust') alsRust(o, avond, model);
      // De assistent: alleen het huis, zonder buiten (het vak naast de stem is smal); de kamer waar het over gaat licht op.
      else if (soort === 'assistent') Object.assign(o, { boven: 0, rand: 10, stroom: [], passend: 'huis', buiten: {}, bomen: [], ...(gekozen ? { gekozen } : {}) });
      // Inrichten en de film: het hele huis met buiten, zonder stromen; de kamer van de stap licht op.
      else if (soort === 'inrichten') Object.assign(o, { boven: 0, rand: 16, stroom: [], ...(gekozen ? { gekozen } : {}) });
      /*
       * Zonnepanelen (besluit 254): het hele huis met een label per dakvlak (de letter), zonder stromen. Liggen de panelen
       * alleen aan de achterkant, dan staat het huis andersom, zodat je ze ziet.
       */
      else if (soort === 'panelen') {
        const per = (model.labels ?? []).filter((l) => l.bij === 'panelen' || l.bij === 'panelenLinks');
        Object.assign(o, { boven: 0, rand: 16, stroom: [], passend: 'dichtbij', dakLabels: per.map((l) => ({ ...l, kant: l.bij === 'panelenLinks' ? 1 : 0 })) });
        delete o.dakLabel;
        const kanten = (o.panelen ?? []).map((p) => p.kant);
        if (kanten.length && !kanten.includes(0)) o.hoek = (o.hoek ?? 28) + 180;
      }
      // De film bij een etage: de etage van `kamerId` los, zoals bij een kamer, maar zonder dat die kamer oplicht.
      else if (soort === 'etage') delete alsEtage(o, staat.tk, huisData, kamerId).gekozen;
      /*
       * Thuis en de telefoon (Ricardo: op de telefoon klopte niets). De telefoon toont net als het
       * poppenhuis het hele huis met de tuin, de stroomlijnen, het label van de panelen en de zonneboog; alleen
       * de namen staan eronder in plaats van in de tekening.
       */
      else {
        if (soort === 'tel') {
          Object.assign(o, { boven: 0, rand: 8, metDakLabel: true });
          // De zonneboog blijft onder de kop: de onderkant van de titel in de maat van de tekening, plus ruimte voor de
          // zon met zijn gloed en de tijden boven de stippen.
          const ti = document.querySelector('#tel .titel');
          const pr = el.getBoundingClientRect();
          const tr = ti?.getBoundingClientRect();
          if (tr && tr.height && pr.width && tr.bottom > pr.top) o.boogTop = Math.round(((tr.bottom - pr.top) * B) / pr.width) + 30;
        }
        else {
          o.boven = 90;
          // De kop op de wand (groet, titel en zin) ligt over de tekening: de zonneboog loopt er niet doorheen.
          const ti = el.parentElement?.querySelector(':scope > .titel');
          const pr = el.getBoundingClientRect();
          const tr = ti?.getBoundingClientRect();
          if (tr && tr.width && pr.width) {
            const sc = B / pr.width;
            o.vrij = [{ x0: (tr.left - pr.left) * sc, y0: (tr.top - pr.top) * sc, x1: (tr.right - pr.left) * sc, y1: (tr.bottom - pr.top) * sc }].map((v) => Object.fromEntries(Object.entries(v).map(([k, w]) => [k, Math.round(w)])));
          }
        }
        // De baan van de zon om het huis, zoals in het poppenhuis (besluit 205); het huis blijft even groot.
        // De baan en de zon van nu uit api/zon (zoals het always-on display ze krijgt); het model van Thuis heeft alleen de stand.
        const zon = { ...(model?.zon ?? {}), ...(global.huismodel?.zonNu?.(zonData) ?? {}) };
        const voorDeg = model?.voorgevelDeg ?? model?.kompas?.voorgevelDeg;
        if (!o.avond && global.app?.weergave?.()?.zonnebaan !== false && zon?.nu && zon?.baan?.length && voorDeg != null) {
          o.zonBoog = { nu: zon.nu, baan: zon.baan, voorDeg };
          o.boogVrij = true;
          o.hemel = { ...(o.hemel ?? {}), geenZon: true };
        }
      }
      // De telefoon (stap d): klein, dus zonder namen in de tekening; de kamers staan eronder.
      // De regen valt er wel (ronde Energie): stil is hier voor de namen.
      if (soort === 'tel' || tel) Object.assign(o, { stil: true, rand: 6, weerBeweegt: true });
      // Tikken op een kamer, een deel buiten of de panelen, zoals in het poppenhuis (niet als niemand kijkt).
      if (soort !== 'rust' && soort !== 'assistent') o.tik = true;
      // Draaien op Thuis en de telefoon (Ricardo: vrij, en na 20 seconden terug).
      const draaibaar = soort === 'thuis' || soort === 'tel';
      // Daar valt de regen in een eigen laag boven het huis (zie regenLaag).
      if (draaibaar) o.weerApart = true;
      // De opties als tekst, één keer: bij het draaien verandert alleen de hoek.
      let optiesTekst = null;
      const tekenNu = () => {
        const hoek = draaibaar ? (o.hoek ?? -58) + (draai.get(el) ?? 0) : null;
        const o2 = draaibaar ? { ...o, hoek } : o;
        /*
         * Alleen opnieuw tekenen als er iets veranderde. Thuis tekent bij elke verandering in huis
         * opnieuw, maar meestal is het huis daarna precies hetzelfde (van 17 keer in 75 seconden 12 keer). Dezelfde
         * opties, maat en taal, en de tekening staat er nog: dan blijft hij staan.
         */
        optiesTekst ??= JSON.stringify(o);
        const sleutel = `${B}x${H}|${global.taal?.code ?? ''}|${optiesTekst}|${hoek}`;
        const vorige = laatste.get(el);
        // `vers`: altijd opnieuw (het welkom en de film halen de vakken om te tikken weg nadat ze die opmaten).
        if (!vers && vorige?.sleutel === sleutel && vorige.svg === el.firstElementChild) return;
        let uit;
        try {
          uit = global.huisMaat.teken(staat.tk, B, H, o2);
        } catch (e) {
          /*
           * Een tekening die mislukt (bij sommige hoeken tijdens het draaien) laat de vorige staan,
           * in plaats van Thuis voor de rest van de dag op het poppenhuis te zetten. Zonder vorige tekening wel.
           */
          if (vorige?.svg && vorige.svg === el.firstElementChild) {
            console.warn('Het huis zoals getekend lukte deze keer niet; de vorige tekening blijft.', e);
            return;
          }
          throw e;
        }
        // Wat nergens paste, voor de proef en om na te lopen.
        staat.overgeslagen = uit.overgeslagen ?? [];
        staat.labelsWeg = uit.labelsWeg ?? [];
        // Met iets om op te tikken een groep, geen plaatje: een plaatje met knoppen erin ziet een schermlezer niet (kwaliteitsronde 3).
        const huisSvg = `<svg viewBox="0 0 ${B} ${H}" width="${B}" height="${H}" role="${/role="(button|link)"/.test(uit.svg) ? 'group' : 'img'}" aria-label="${global.app.esc(t('thuis.hetHuis'))}"${draaibaar ? ' style="touch-action: pan-y"' : ''}>${uit.svg}</svg>`;
        zetHuis(el, huisSvg, uit.regen, B, H);
        laatste.set(el, { sleutel, svg: el.firstElementChild });
      };
      tekenNu();
      staat.pogingen = 0;
      if (draaibaar) draaiBij(el, tekenNu);
      else draai.delete(el);
      return true;
    } catch (e) {
      // Een getekend huis: de gloed, en zo opnieuw tekenen (de gegevens kunnen nog onvolledig zijn); nooit het poppenhuis.
      if (metTekening()) {
        console.warn('Het huis zoals getekend lukte nog niet; zo opnieuw.', e);
        const ms = wachtTijd();
        staat.pogingen++;
        staat.foutTot = Date.now() + ms;
        if (opnieuw) staat.opnieuw.add(opnieuw);
        setTimeout(() => roepAlle([]), ms + 50);
        if (!el.querySelector('[data-huis-laadt]')) el.innerHTML = gloed(B, H);
        return true;
      }
      staat.fout = true;
      console.warn('Het huis zoals getekend lukte niet; het poppenhuis blijft.', e);
      return false;
    }
  }

  /*
   * Het poppenhuis pas laden als het nodig is. Thuis, een kamer en het always-on display laden
   * vast alleen kit/huis-basis.js (de kleuren, de iconen van de kamers, de feestdagen); de rest van het poppenhuis
   * (ruim 230 kB) komt pas als het getekende huis niet aan staat of niet lukt. `poppenhuis(opnieuw)` zegt of het er
   * is; zo niet, dan begint het laden en tekent `opnieuw` zodra het er is.
   */
  const popWacht = new Set();
  let popLaadt = null;
  function poppenhuis(opnieuw) {
    if (global.huis?.teken) return true;
    if (opnieuw) popWacht.add(opnieuw);
    popLaadt ??= laadScripts(['kit/huis-kerst.js', 'kit/huis-kamers.js', 'kit/huis-buiten.js', 'kit/huis-tuin.js', 'kit/huis-route.js', 'kit/huis.js'])
      .then(() => {
        [...popWacht].forEach((f) => {
          try {
            f();
          } catch (e) {
            console.warn(e);
          }
        });
        popWacht.clear();
      })
      .catch((e) => {
        popLaadt = null;
        console.warn('Het poppenhuis laadde niet.', e);
      });
    return false;
  }

  global.huisThuis = {
    aan,
    teken,
    laad,
    poppenhuis,
    /** Stap 2: de kamers binnen zonder vak in de tekening; leeg zolang het getekende huis er niet is. */
    get zonderVak() {
      return staat.tk ? (staat.zonderVak ?? []) : [];
    },
    /** Zonnepanelen: de letters van de dakvlakken die de laatste tekening niet kon laten zien. */
    get labelsWeg() {
      return staat.labelsWeg ?? [];
    },
    /** De apparaten die de laatste tekening niet kwijt kon, met waarom. */
    get overgeslagen() {
      return staat.overgeslagen ?? [];
    },
  };
  /*
   * Meteen beginnen met laden, zodra de scripts van de pagina er zijn (basis.js, dat Weergave kent, laadt na dit
   * bestand): het getekende huis als dit scherm de vorige keer een tekening had, het poppenhuis als het getekende huis
   * uit staat of de vorige keer niet lukte.
   */
  setTimeout(() => {
    if (!aan() || nietGelukt()) poppenhuis(null);
    else if (erWas() === '1') klaar(null);
  }, 0);
})(window);
