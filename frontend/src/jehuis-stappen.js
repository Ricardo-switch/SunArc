/*
 * Je huis stap voor stap (schets Wand-/Tel-Huis-Stappen). Een nieuw huis gaat er één keer langs, met één vraag per stap:
 * de straat, de buitenkant, de kamers per etage en het erf. De tekening is die van Je huis zelf; hier staan alleen de
 * stappen bovenaan, de vraag ernaast en de knoppen eronder. Later verder bewaart bij welke stap je bent (`stap` in de
 * indeling, dus ook op een ander scherm). Daarna, en voor wie al een tekening heeft, is Je huis zoals altijd.
 *
 * jehuis.js geeft in `start` wat er kan: { tk, doe, gebouw, straatKlopt, bewaar, komma, naWeg }.
 */
(function (global) {
  'use strict';

  const t = (k, p) => global.t(k, p);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const $ = (s) => /** @type {HTMLElement} */ (document.querySelector(s));
  const { CEL, BUITEN, TINT, SOORT_TINT, soortUitNaam, blokNaam, BEWAAR_SOORTEN, eigenNamen, randen, isMuur } = global.htVloer;
  /** In dit venster ga je na het opnieuw laden gewoon door; een nieuw venster vraagt eerst of je verder wilt. */
  const OPEN = 'sc-jehuis-stappen-open';
  /** Net een stuk erbij getekend, en de straat overgeslagen: allebei alleen voor de zin in het blad. */
  const ERBIJ = 'sc-jehuis-stappen-erbij';
  const GOK = 'sc-jehuis-stappen-gok';
  const vlag = (k, w) => {
    try {
      if (w === undefined) return sessionStorage.getItem(k) === '1';
      if (w) sessionStorage.setItem(k, '1');
      else sessionStorage.removeItem(k);
    } catch {
      // Zonder sessionStorage vraagt hij na het laden of je verder wilt.
    }
    return !!w;
  };

  let ctx = null;
  /** stap: de vraag van nu; scherm: 'stap', 'later' of 'klaar'; kies: de kamer die op zijn plek wacht. */
  const s = { aan: false, scherm: 'stap', stap: 'straat', verste: 0, etage: null, kies: null, eigen: false, tekenen: false, bezig: false, gestuurd: null };

  const huis = () => ctx.tk.huis;
  const st = () => ctx.tk.st;
  const binnen = () => huis().etages.filter((e) => !e.buiten);
  const beneden = () => huis().beneden ?? binnen().at(-1)?.id;
  /** De etages op volgorde van het tekenen: beneden, naar boven, en dan pas de kelder. */
  const etages = () => {
    const l = binnen();
    const i = l.findIndex((e) => e.id === beneden());
    return [...l.slice(0, i + 1).reverse(), ...l.slice(i + 1)];
  };
  /** Welke vragen bij dit huis horen: zonder kaart geen straat, het Standaardhuis heeft alleen kamers. */
  const lijst = () => {
    if (huis().manier === 'standaard') return ['kamers'];
    return [...(huis().manier === 'kaart' ? ['straat'] : []), 'buiten', 'kamers', ...(ctx.tk.erfEtage() ? ['erf'] : [])];
  };
  const plek = () => Math.max(0, lijst().indexOf(s.stap));

  /* ------------------------------------------------------------ waar je bent */

  function zetBeeld() {
    const tk = ctx.tk;
    st().blad = null;
    // De tekening weet welke vraag er is: bij de straat staan er geen maten en namen in.
    st().stap = s.scherm === 'stap' ? s.stap : null;
    st().straatOpen = false;
    st().wnOpen = false;
    if (s.scherm !== 'stap') {
      if (huis().manier === 'standaard') tk.zetStand('vorm');
      else {
        st().dicht = true;
        tk.zetStand('huis');
      }
      return;
    }
    const etage = s.stap === 'erf' ? tk.erfEtage() : s.stap === 'kamers' ? (s.etage ?? beneden()) : beneden();
    const stand = s.stap === 'straat' || s.stap === 'buiten' ? 'vorm' : 'kamers';
    if (st().stand !== stand) tk.zetStand(stand);
    if (st().etage !== etage) tk.zetEtage(etage);
    tk.kies(null);
  }
  function naar(stap, etage = null) {
    Object.assign(s, { scherm: 'stap', stap, etage, kies: null, eigen: false, tekenen: false });
    s.verste = Math.max(s.verste, plek());
    vlag(OPEN, true);
    zetBeeld();
    teken();
    $('#sv-blad').scrollTop = 0;
    void ctx.bewaar(stap);
  }
  function volgende() {
    const l = etages();
    const i = l.findIndex((e) => e.id === st().etage);
    if (s.stap === 'kamers' && i < l.length - 1) return naar('kamers', l[i + 1].id);
    const na = lijst()[plek() + 1];
    if (na) return naar(na);
    s.scherm = 'klaar';
    s.verste = lijst().length;
    vlag(OPEN, false);
    zetBeeld();
    teken();
    void ctx.bewaar('klaar');
  }
  function terug() {
    const l = etages();
    const i = l.findIndex((e) => e.id === st().etage);
    if (s.stap === 'kamers' && i > 0) return naar('kamers', l[i - 1].id);
    const voor = lijst()[plek() - 1];
    if (voor) naar(voor, voor === 'kamers' ? l.at(-1).id : null);
  }
  /** Klaar, of alle knoppen zelf: Je huis zoals altijd. */
  function uit(stand) {
    s.aan = false;
    st().stap = null;
    vlag(OPEN, false);
    vlag(ERBIJ, false);
    vlag(GOK, false);
    document.body.classList.remove('sv-aan');
    delete document.body.dataset.svStap;
    void ctx.bewaar('klaar');
    ctx.tk.zetStand(stand);
    ctx.naWeg();
    ctx.tk.pasAan();
  }

  /* ------------------------------------------------------------ de straat */

  const KANTEN = { voor: [0, -1], links: [-1, 0], rechts: [1, 0], achter: [0, 1] };
  /** Staat er een gebouw van de buren vlak aan die kant? Dan ligt de straat daar waarschijnlijk niet. */
  function buurAan(kant) {
    const h = ctx.tk.hoofdBlok?.();
    if (!h) return false;
    const [ku, kv] = KANTEN[kant];
    return ctx.tk.omgeving().some((o) => {
      const [u0, u1] = [Math.min(...o.punten.map((p) => p[0])), Math.max(...o.punten.map((p) => p[0]))];
      const [v0, v1] = [Math.min(...o.punten.map((p) => p[1])), Math.max(...o.punten.map((p) => p[1]))];
      const naast = ku ? v1 > h.v && v0 < h.v + h.d : u1 > h.u && u0 < h.u + h.b;
      const ver = ku > 0 ? u0 - h.u - h.b : ku < 0 ? h.u - u1 : kv > 0 ? v0 - h.v - h.d : h.v - v1;
      return naast && ver > -1 && ver < 15;
    });
  }
  /** Wat er van de straat bekend is: gekozen door de bewoner, gevonden bij het adres, of nog niets. */
  function straatStand() {
    const x = huis().straat;
    if (x?.bevestigd) return 'gekozen';
    return x?.bekend && x.lijst.some((q) => q.adres && q.kant === 'voor') ? 'gevonden' : 'open';
  }
  function kanten() {
    const el = $('#sv-kanten');
    const vraag = !$('#vraag').hidden;
    const bekend = straatStand() !== 'open';
    // De straat zelf ligt onder de tekening, zodra hij bekend is.
    const straat = bekend && huis().straat && s.scherm === 'stap' && ['straat', 'buiten'].includes(s.stap) ? `<div class="sv-straat" aria-hidden="true">${esc(t('jehuis.sv.s.straat'))}</div>` : '';
    if (!s.aan || s.scherm !== 'stap' || s.stap !== 'straat' || vraag) return zet(el, straat);
    const html = straat + Object.keys(KANTEN)
      .filter((k) => !(bekend && k === 'voor'))
      .map((k) => `<button type="button" class="sv-kant ${k}${buurAan(k) ? ' buur' : ''}" data-straat-hier="${k}" aria-label="${esc(`${t('jehuis.sv.hier')}. ${t(`wn.kant.${k}`)}`)}">${esc(t('jehuis.sv.hier'))}</button>`)
      .join('');
    zet(el, html);
  }

  /* ------------------------------------------------------------ de kamers */

  /** De kamers uit Home Assistant voor deze etage, en wat er nog bij kan, met of ze er al staan. */
  function kamersVan(etage) {
    const tk = ctx.tk;
    const waar = tk.kamerPlek();
    const uitHa = global.htBlad.uitHa(tk, etage);
    const er = huis().kamers.filter((k) => k.etage === etage.id && !k.deelVan && !tk.vast?.includes(k.id));
    return [
      ...er.map((k) => ({ naam: k.naam, soort: k.soort, actie: 'noem', waarde: k.id, er: !!waar[k.id], id: waar[k.id]?.id })),
      ...uitHa.hier,
      // Een kamer die in Home Assistant bij Buiten staat, kan gewoon in het huis liggen; alleen beneden.
      ...(etage.id === beneden() ? uitHa.buiten.map((x) => ({ ...x, buiten: true })) : []),
    ]
      .map((x) => ({ ...x, sleutel: `${x.actie}:${x.waarde}`, rang: rang(etage.id, x.naam) }))
      .sort((a, b) => a.rang - b.rang);
  }
  /** Elke kamer houdt zijn plek in de lijst, ook als hij van een gebied uit Home Assistant een kamer wordt. */
  const volgorde = {};
  function rang(etage, naam) {
    const l = (volgorde[etage] ??= []);
    const n = naam.trim().toLowerCase();
    if (!l.includes(n)) l.push(n);
    return l.indexOf(n);
  }
  /** Waar is de woonkamer, het toilet, of Slaapkamer Noor: alleen één gewoon woord krijgt een lidwoord. */
  function waarIs(naam) {
    if (/\s|\d/.test(naam.trim()) || !soortUitNaam(naam)) return t('jehuis.sv.waar', { naam });
    return t(/^(toilet|kantoor|washok|atelier|portaal)$/i.test(naam.trim()) ? 'jehuis.sv.waarHet' : 'jehuis.sv.waarDe', { naam: naam.trim().toLowerCase() });
  }
  /** Hal, Trap, Meterkast… voor wat niet in Home Assistant staat. */
  function andere(etage, ha) {
    const er = new Set(ha.map((x) => x.naam.trim().toLowerCase()));
    return [...eigenNamen(false), ...(etage.id === beneden() ? [['garage', t('ht.eigen.garage')]] : [])]
      .filter(([, n], i, l) => !er.has(n.toLowerCase()) && l.findIndex(([, x]) => x === n) === i)
      .map(([soort, naam]) => ({ naam, soort, actie: 'naam', waarde: naam, sleutel: `naam:${naam}` }));
  }
  /** Het gekozen vak krijgt deze kamer; daarna is er niets meer gekozen, dus de volgende veeg tekent weer een vak. */
  async function geef(id, k) {
    Object.assign(s, { kies: null, eigen: false });
    if (k.actie === 'noem') return ctx.tk.noem(id, { kamer: k.waarde });
    if (k.actie === 'naam') return ctx.tk.noem(id, { naam: k.waarde, ...(k.soort ? { soort: k.soort } : {}) });
    // Nog geen kamer van SunArc, of een van een andere etage: de dienst maakt of verhuist hem eerst.
    s.bezig = k.sleutel;
    teken();
    await ctx.doe(k.actie, k.waarde);
    s.bezig = false;
    teken();
  }
  /** Een getypte naam: staat hij al in Home Assistant, dan is dit die kamer. */
  function eigenNaam(tekst) {
    const naam = tekst.trim().replace(/\s+/g, ' ').slice(0, 30);
    s.eigen = false;
    if (!naam) return teken();
    const etage = huis().etages.find((e) => e.id === st().etage);
    const zelfde = kamersVan(etage).find((x) => x.naam.trim().toLowerCase() === naam.toLowerCase()) ?? global.htBlad.uitHa(ctx.tk, etage).naam(naam);
    const soort = soortUitNaam(naam);
    kiesKamer(zelfde ? { ...zelfde, sleutel: `${zelfde.actie}:${zelfde.waarde}` } : { naam, actie: 'naam', waarde: naam, sleutel: `naam:${naam}`, ...(BEWAAR_SOORTEN.includes(soort) ? { soort } : {}) });
  }
  const openVak = () => {
    const k = st().kies;
    const r = k?.soort === 'ruimte' && !k.los ? ctx.tk.vloer().ruimtes[k.id] : null;
    return r && !r.kamer && !r.naam ? k.id : null;
  };
  function kiesKamer(k) {
    const id = openVak();
    if (id != null) return void geef(id, k);
    // Staat hij er al: laat zien waar.
    if (k.er) return ctx.tk.kies({ soort: 'ruimte', id: k.id });
    s.kies = s.kies?.sleutel === k.sleutel ? null : k;
    if (st().kies) return ctx.tk.kies(null);
    teken();
  }
  /** Een kamer weer weg: bij een leeg stuk ernaast gaat hij daarin op, anders blijft het vak leeg. */
  function kamerWeg(id) {
    const tk = ctx.tk;
    const buur = tk.buurVoor(id);
    const r = buur != null ? tk.vloer().ruimtes[buur] : null;
    if (r && !r.kamer && !r.naam) tk.haalWeg(id);
    else tk.noem(id, {});
    tk.kies(null);
  }

  /* ------------------------------------------------------------ de buitenkant */

  /**
   * De maat van een buitenmuur: hij wordt langer doordat de muur aan zijn eind opschuift. Geeft die muur, of null.
   */
  function eindMuur(run) {
    const v = ctx.tk.vloer();
    return randen(v, isMuur).find((r) => r.soort === 2 && r.as !== run.as && Math.abs(r.op - run.tot) <= 1 && r.van - 1 <= run.op && r.tot + 1 >= run.op) ?? null;
  }
  function maat(d) {
    const tk = ctx.tk;
    const run = st().kies?.run;
    const eind = run ? eindMuur(run) : null;
    if (!eind) return;
    st().kies = { soort: 'muur', run: eind };
    tk.muurZet(eind.op + d);
    const na = randen(tk.vloer(), isMuur).find((r) => r.soort === 2 && r.as === run.as && Math.abs(r.op - run.op) <= 1 && Math.abs(r.van - run.van) <= 1 && Math.abs(r.tot - run.tot) <= 2);
    tk.kies(na ? { soort: 'muur', run: na } : null);
  }
  /**
   * Een getekend vak plakt aan de muur: tot anderhalve meter ervandaan loopt het door tot het huis. Geeft terug of het bij
   * het huis hoort; verder weg staat het los op het erf.
   */
  function plakAanHuis() {
    const r = st().nieuwVorm;
    const v = ctx.tk.vloer();
    if (!r) return true;
    const huisIn = (x0, y0, x1, y1) => {
      for (let y = Math.max(0, y0); y < Math.min(v.H, y1); y++) for (let x = Math.max(0, x0); x < Math.min(v.W, x1); x++) if (v.cel[y * v.W + x] !== BUITEN) return true;
      return false;
    };
    if (huisIn(r.x0, r.y0, r.x1, r.y1)) return true;
    for (let d = 1; d <= Math.round(1.5 / CEL); d++) {
      if (huisIn(r.x0 - d, r.y0, r.x0, r.y1)) r.x0 -= d - 1;
      else if (huisIn(r.x1, r.y0, r.x1 + d, r.y1)) r.x1 += d - 1;
      else if (huisIn(r.x0, r.y0 - d, r.x1, r.y0)) r.y0 -= d - 1;
      else if (huisIn(r.x0, r.y1, r.x1, r.y1 + d)) r.y1 += d - 1;
      else continue;
      return true;
    }
    return false;
  }

  /* ------------------------------------------------------------ het erf */

  const blokken = () => huis().bronnen?.[st().bron]?.blokken ?? [];
  /** De losse gebouwen op het erf, met de naam die ze nu hebben. */
  const los = () => {
    const op = huis().erfKamers ?? {};
    return huis().kamers
      .filter((k) => k.gebouw || Object.values(op).includes(k.id))
      .map((k) => ({ b: blokken().find((x) => x.id === (k.gebouw ?? Object.keys(op).find((g) => op[g] === k.id))), kamer: op[k.gebouw] ?? (k.gebouw ? null : k.id) }))
      .filter((x) => x.b);
  };
  function gebouwNu() {
    const k = st().kies;
    if (k?.soort === 'erfgebouw') return los().find((x) => x.b.id === k.blok) ?? null;
    const kamer = k?.soort === 'ruimte' ? ctx.tk.vloer().ruimtes[k.id]?.kamer : null;
    return kamer ? (los().find((x) => x.kamer === kamer) ?? null) : null;
  }

  /* ------------------------------------------------------------ het blad: één vraag */

  const knop = (tekst, doe, kl = '') => `<button type="button" class="sv-knop ${kl}" ${doe}>${esc(tekst)}</button>`;
  const kop = (h, z) => `<h2>${esc(h)}</h2>${z ? `<p>${esc(z)}</p>` : ''}`;
  const ok = (tekst) => `<div class="sv-ok">✓ ${esc(tekst)}</div>`;
  const fout = () => (st().gebouwFout || st().fout ? `<div class="sv-mist" role="alert">${esc(st().gebouwFout || t('jehuis.nietBewaard'))}</div>` : '');
  const m = (n) => ctx.komma(n);

  function straatBlad() {
    const nu = straatStand();
    if (nu === 'gekozen') return kop(t('jehuis.sv.straatOnder'), t('jehuis.sv.straatOnderZin')) + ok(t('jehuis.sv.straatOk'));
    if (nu === 'gevonden') return kop(t('jehuis.sv.straatKlopt'), t('jehuis.sv.straatKloptZin')) + ok(t('jehuis.sv.straatGevonden'));
    return kop(t('jehuis.sv.straat'), t('jehuis.sv.straatZin'));
  }
  function buitenBlad() {
    const k = st().kies;
    // Zonder kaart (zelf tekenen, of de kaart vond het huis niet) begin je met een rechthoek.
    const zelf = !['bag3d', 'osm'].includes(st().bron);
    if (st().gebouwBezig || (k?.soort === 'nieuw' && !st().gebouwFout)) return kop(t('jehuis.sv.even'), t('jehuis.sv.evenZin'));
    if (k?.soort === 'muur' && k.run && eindMuur(k.run)) {
      return `${kop(t(k.run.as === 'y' ? 'jehuis.sv.breedte' : 'jehuis.sv.diepte'), t('jehuis.sv.meet'))}
        <div class="sv-stapper"><button type="button" data-sv="maat" data-d="-1" aria-label="${esc(t('ht.erf.korter'))}">−</button><b>${m((k.run.tot - k.run.van) * CEL)} m</b><button type="button" data-sv="maat" data-d="1" aria-label="${esc(t('ht.erf.langer'))}">+</button></div>
        ${knop(t('algemeen.klaar'), 'data-sv="los"')}`;
    }
    const b = k?.soort === 'blok' ? blokken().find((x) => x.id === k.id && x.soort !== 'hoofdhuis') : null;
    if (b) {
      const naam = blokNaam(b);
      return `${kop(naam.charAt(0).toUpperCase() + naam.slice(1), t('jehuis.sv.stukZin'))}<div class="sv-rij">${b.panelen ? '' : knop(t('w.weghalen'), `data-sv="stuk-weg" data-id="${esc(b.id)}"`)}${knop(t('ht.gebouw.laatStaan'), 'data-sv="los"', 'licht')}</div>${fout()}`;
    }
    if (k?.soort === 'omgeving') {
      return `${kop(t('jehuis.sv.vanJullie'), t('jehuis.sv.vanJullieZin'))}${knop(t('jehuis.sv.vast'), 'data-sv="erbij" data-los="0"')}${knop(t('jehuis.sv.staatLos'), 'data-sv="erbij" data-los="1"')}${knop(t('ht.vorm.tochNiet'), 'data-sv="los"')}${fout()}`;
    }
    if (s.tekenen) return `${kop(t('jehuis.sv.teken'), t('jehuis.sv.tekenZin'))}${knop(t('ht.vorm.tochNiet'), 'data-sv="niet-tekenen"')}`;
    const erbij = vlag(ERBIJ);
    return `${kop(t(zelf ? 'jehuis.sv.hoeGroot' : 'jehuis.sv.buiten'), t(zelf ? 'jehuis.sv.hoeGrootZin' : 'jehuis.sv.buitenZin'))}${erbij ? ok(t('jehuis.sv.erbij')) : ''}
      <div class="sv-rij">${knop(t(erbij ? 'jehuis.sv.nogEen' : 'jehuis.sv.mist'), 'data-sv="teken"')}</div>${fout()}<p class="sv-voet">${esc(t('jehuis.sv.maatVoet'))}</p>`;
  }
  function kamersBlad() {
    const etage = huis().etages.find((e) => e.id === st().etage);
    const ha = kamersVan(etage);
    const v = ctx.tk.vloer();
    const k = st().kies;
    const r = k?.soort === 'ruimte' && !k.los ? v.ruimtes[k.id] : null;
    if (r && (r.kamer || r.naam)) {
      return `${kop(ctx.tk.naamVan(r), t('jehuis.sv.verkeerd'))}<div class="sv-rij">${knop(t('w.weghalen'), `data-sv="kamer-weg" data-id="${k.id}"`)}${knop(t('ht.gebouw.laatStaan'), 'data-sv="los"', 'licht')}</div>`;
    }
    const open = openVak() != null;
    const n = ha.filter((x) => x.er).length;
    const er = new Set(Object.values(v.ruimtes).map((x) => x.naam).filter(Boolean));
    const nu = s.kies?.sleutel ?? s.bezig;
    const chip = (x) => {
      const soort = x.soort ?? soortUitNaam(x.naam);
      return `<button type="button" class="sv-kamer${nu === x.sleutel ? ' aan' : ''}${x.er ? ' er' : ''}${x.buiten ? ' breed' : ''}" data-sv="kamer" data-w="${esc(x.sleutel)}" aria-pressed="${nu === x.sleutel}"><i style="background: rgb(${TINT[SOORT_TINT[soort] ?? 'woon']})"></i><span><b>${esc(x.naam)}</b>${x.buiten ? `<small>${esc(t('jehuis.sv.haBuiten'))}</small>` : ''}</span>${x.er ? `<em aria-label="${esc(t('jehuis.sv.staatEr'))}">✓</em>` : ''}</button>`;
    };
    const [h, z] = open
      ? [t('ht.watIsDit'), t('jehuis.sv.kiesVak')]
      : s.kies
        ? [waarIs(s.kies.naam), t('jehuis.sv.waarZin')]
        : [t('jehuis.sv.kamers'), t(ha.length && n === ha.length ? 'jehuis.sv.allesEr' : ha.length ? 'jehuis.sv.kamersZin' : 'jehuis.sv.kamersLeeg')];
    const rest = andere(etage, ha).map((x) => `<button type="button" class="sv-knop${nu === x.sleutel ? ' aan' : er.has(x.naam) ? ' er' : ''}" data-sv="kamer" data-w="${esc(x.sleutel)}" aria-pressed="${nu === x.sleutel}">${esc(x.naam)}</button>`).join('');
    const eigen = s.eigen
      ? `<input class="sv-eigen" maxlength="30" placeholder="${esc(t('jehuis.sv.eigen'))}" aria-label="${esc(t('jehuis.sv.eigen'))}" enterkeyhint="done">`
      : '';
    return `${kop(h, z)}${fout()}${ha.length ? `<h3>${esc(t('jehuis.sv.uitHa', { n, van: ha.length }))}</h3><div class="sv-kamers${ha.length > 5 ? ' twee' : ''}">${ha.map(chip).join('')}</div>` : ''}
      <h3>${esc(t('jehuis.sv.nietHa'))}</h3><div class="sv-namen">${rest}<button type="button" class="sv-knop${s.kies?.actie === 'naam' && !rest.includes('aria-pressed="true"') ? ' aan' : ''}" data-sv="eigen" aria-expanded="${s.eigen}">${esc(t('jehuis.sv.eigen'))}</button></div>${eigen}${open ? knop(t('ht.vorm.tochNiet'), 'data-sv="vak-weg"') : ''}`;
  }
  function erfBlad() {
    const g = gebouwNu();
    if (st().gebouwBezig || s.bezig) return kop(t('jehuis.sv.even'), t('jehuis.sv.evenZin'));
    if (g) {
      const ha = global.htBlad.erfNamen(ctx.tk);
      const nu = g.kamer || g.b.kies ? null : g.b.soort;
      const vast = [['tuinhuis', 'ht.eigen.schuur'], ['carport', 'ht.eigen.carport'], ['garage', 'ht.eigen.garage'], ['anders', 'ht.erf.anders']].filter(([, n]) => !ha.some((x) => x.naam.toLowerCase() === t(n).toLowerCase()));
      return `${kop(g.kamer ? ctx.tk.kamers[g.kamer].naam : t('ht.watIsDit'), t('jehuis.sv.maat', { breed: m(g.b.b), diep: m(g.b.d) }))}
        ${ha.length ? `<h3>${esc(t('energie.uitHA'))}</h3><div class="sv-namen twee">${ha.map((x) => knop(x.naam, `data-sv="erf-kamer" data-id="${esc(g.b.id)}" data-w="${esc(x.sleutel)}"`)).join('')}</div><h3>${esc(t('jehuis.sv.nietHa'))}</h3>` : '<div class="sv-lucht"></div>'}
        <div class="sv-namen twee">${vast.map(([w, n]) => knop(t(n), `data-sv="erf-soort" data-id="${esc(g.b.id)}" data-w="${w}"`, nu === w ? 'aan' : '')).join('')}</div>
        ${g.b.panelen ? '' : knop(t('jehuis.sv.nietVanOns'), `data-sv="stuk-weg" data-id="${esc(g.b.id)}"`)}${knop(t(g.b.kies && !g.kamer ? 'ht.vorm.tochNiet' : 'ht.gebouw.laatStaan'), 'data-sv="los"')}${fout()}`;
    }
    const alle = los();
    const open = alle.filter((x) => x.b.kies && !x.kamer).length;
    const grens = st().grens;
    const opp = grens && global.erfGrens ? Math.round(global.erfGrens.oppervlakte(grens.punten)) : null;
    const kadaster = grens?.bron === 'kadaster';
    return `${kop(t('jehuis.sv.erf'), t(kadaster ? 'jehuis.sv.erfZin' : 'jehuis.sv.erfZinSchat'))}
      ${open ? `<div class="sv-mist">${esc(t(open === 1 ? 'jehuis.sv.openEen' : 'jehuis.sv.open', { n: open }))}</div>` : alle.length ? ok(t('jehuis.sv.alleNaam')) : ''}${fout()}
      <p class="sv-voet">${esc([opp ? t('ht.erf.opp', { opp }) : null, kadaster ? t('ht.erf.bron') : null].filter(Boolean).join(' · '))}</p>`;
  }

  const inrichten = () => new URLSearchParams(location.search).get('van') === 'inrichten';
  function klaarBlad() {
    const alle = binnen().flatMap((e) => kamersVan(e));
    const n = alle.filter((x) => x.er).length;
    const open = los().filter((x) => x.b.kies && !x.kamer).length;
    const rij = (goed, tekst) => `<li class="${goed ? '' : 'nog'}">${esc(tekst)}</li>`;
    const l = lijst();
    return `${kop(t('jehuis.sv.klaar'), t('jehuis.sv.klaarZin'))}<ul class="sv-lijst">
      ${l.includes('straat') ? rij(straatStand() === 'gekozen' && !vlag(GOK), t(straatStand() === 'gekozen' && !vlag(GOK) ? 'jehuis.sv.straatGoed' : 'jehuis.sv.straatNiet')) : ''}
      ${alle.length ? rij(n === alle.length, t('jehuis.sv.kamersEr', { n, van: alle.length })) : ''}
      ${l.includes('erf') ? rij(!open, t(open ? 'jehuis.sv.erfOpen' : 'jehuis.sv.erfGoed')) : ''}</ul>
      ${inrichten() ? `<a class="sv-knop licht" href="inrichten.html?nagelopen=jehuis#meter">${esc(t('jehuis.sv.inrichten'))}</a>` : `<a class="sv-knop licht" href="thuis.html">${esc(t('inr.k.naarThuis'))}</a>`}
      ${knop(t('jehuis.sv.verfijn'), 'data-sv="verfijn"')}`;
  }
  const NAAM = { straat: 'jehuis.sv.s.straat', buiten: 'ht.vorm.kop', kamers: 'w.kamers', erf: 'jehuis.erf' };
  function laterBlad() {
    const l = lijst();
    return `${kop(t('jehuis.sv.verder'), t('jehuis.sv.verderZin', { i: plek() + 1, n: l.length }))}
      <ul class="sv-lijst">${l.map((x, i) => `<li class="${i < plek() ? '' : 'nog'}">${esc(t(NAAM[x]))}</li>`).join('')}</ul>
      ${knop(t(`jehuis.sv.ga.${s.stap}`), 'data-sv="verder"', 'licht')}
      ${knop(t('jehuis.sv.zelf'), 'data-sv="zelf"')}<a class="sv-knop" href="${inrichten() ? 'inrichten.html#jehuis' : 'thuis.html'}">${esc(t(inrichten() ? 'jehuis.terugInrichten' : 'inr.k.naarThuis'))}</a>`;
  }

  /* ------------------------------------------------------------ alles tekenen */

  /** Wat hier geen eigen vraag heeft (een deur, een muur tussen twee kamers, een vak op het erf): het gewone blad. */
  function gewoonBlad() {
    const k = st().kies;
    if (s.scherm !== 'stap' || !k) return false;
    if (s.stap === 'kamers') return k.soort !== 'ruimte';
    return s.stap === 'erf' && k.soort === 'ruimte' && !k.los && !gebouwNu();
  }
  function verderNaam() {
    if (s.stap === 'straat') return t(straatStand() === 'open' ? 'ct.weetniet' : 'jehuis.sv.klopt');
    if (s.stap === 'buiten') return t('jehuis.sv.klopt');
    const l = etages();
    const na = s.stap === 'kamers' ? l[l.findIndex((e) => e.id === st().etage) + 1] : null;
    if (na) return t('jehuis.sv.volgende', { naam: na.naam.charAt(0).toLowerCase() + na.naam.slice(1) });
    return s.stap === 'kamers' && lijst().includes('erf') ? t('jehuis.sv.naarErf') : t('algemeen.klaar');
  }
  const zet = (el, html) => {
    if (el.innerHTML !== html) el.innerHTML = html;
  };
  /** Een andere vraag begint bovenaan, ook als je de vorige had doorgerold. */
  function zetVraag(html) {
    const el = $('#sv-blad');
    const was = el.querySelector('h2')?.textContent;
    zet(el, html);
    if (el.querySelector('h2')?.textContent !== was) el.scrollTop = 0;
  }
  function teken() {
    if (!s.aan) return;
    // Wie een naam aan het typen is, houdt zijn veld.
    if (/** @type {HTMLElement | null} */ (document.activeElement)?.matches?.('.sv-eigen')) return;
    const l = lijst();
    const i = plek();
    const buitenOm = s.scherm !== 'stap';
    document.body.classList.add('sv-aan');
    document.body.dataset.svStap = buitenOm ? s.scherm : s.stap;
    zet($('#sv-stappen'), l.map((id, n) => {
      const er = s.scherm === 'klaar' || (s.scherm === 'later' ? n < i : n < s.verste && n !== i);
      const nu = !buitenOm && n === i;
      return `<li><button type="button" data-sv="stap" data-w="${id}" class="${nu ? 'nu' : er ? 'er' : ''}"${n <= s.verste && s.scherm !== 'klaar' ? '' : ' disabled'}${nu ? ' aria-current="step"' : ''}><i>${er ? '✓' : n + 1}</i><span>${esc(t(NAAM[id]))}</span></button></li>`;
    }).join(''));
    $('#sv-waar').textContent = s.scherm === 'klaar' ? t('algemeen.klaar') : t('jehuis.sv.waarBen', { i: i + 1, n: l.length });
    const gewoon = gewoonBlad();
    document.body.classList.toggle('sv-gewoon', gewoon);
    zetVraag(gewoon ? knop(`‹ ${t(NAAM[s.stap])}`, 'data-sv="los"') : s.scherm === 'klaar' ? klaarBlad() : s.scherm === 'later' ? laterBlad() : { straat: straatBlad, buiten: buitenBlad, kamers: kamersBlad, erf: erfBlad }[s.stap]());
    $('#sv-voet').hidden = buitenOm;
    const kanTerug = i > 0 || (s.stap === 'kamers' && etages()[0]?.id !== st().etage);
    zet($('#sv-voet'), buitenOm ? '' : `${kanTerug ? knop(`‹ ${t('w.terug')}`, 'data-sv="terug"') : ''}${knop(verderNaam(), `data-sv="volgende"${st().gebouwBezig ? ' disabled' : ''}`, s.stap === 'straat' && straatStand() === 'open' ? 'breed' : 'licht breed')}`);
    const laat = buitenOm || s.stap !== 'kamers' || binnen().length < 2;
    $('#sv-etages').hidden = laat;
    zet($('#sv-etages'), laat ? '' : binnen().map((e, i, alle) => {
      const ha = kamersVan(e);
      return `<button type="button" data-sv="etage" data-w="${esc(e.id)}" aria-pressed="${e.id === st().etage}" style="--sv-plek: ${alle.length - i}"><b>${esc(e.naam)}</b><small>${esc(t('jehuis.sv.etageKamers', { n: ha.filter((x) => x.er).length, van: ha.length }))}</small></button>`;
    }).join(''));
    kanten();
    if (s.eigen) /** @type {HTMLElement | null} */ (document.querySelector('.sv-eigen'))?.focus();
  }

  /** Na elke verandering in de tekening: een getekend stuk of vak krijgt meteen wat er al gekozen was. */
  function gebeurd() {
    if (!s.aan || s.scherm !== 'stap') return;
    // Eén keer sturen: daarna laadt de pagina opnieuw, met het stuk erbij.
    if (s.stap === 'buiten' && st().kies?.soort === 'nieuw' && st().nieuwVorm !== s.gestuurd) {
      s.gestuurd = st().nieuwVorm;
      s.tekenen = false;
      vlag(ERBIJ, true);
      return void ctx.tk.deelErbij(!plakAanHuis());
    }
    const id = s.stap === 'kamers' && s.kies ? openVak() : null;
    if (id != null) return void geef(id, s.kies);
    teken();
  }

  /* ------------------------------------------------------------ tikken */

  async function tik(e) {
    const b = /** @type {HTMLButtonElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-sv]'));
    if (!s.aan || !b || b.disabled) return;
    const { sv, w, id } = b.dataset;
    const tk = ctx.tk;
    const etage = huis().etages.find((x) => x.id === st().etage);
    if (sv === 'stap') return naar(w);
    if (sv === 'etage') return naar('kamers', w);
    if (sv === 'terug') return terug();
    if (sv === 'volgende') {
      if (s.stap === 'straat') {
        vlag(GOK, straatStand() === 'open');
        // Gevonden bij het adres, en het klopt: dan vraagt Je huis het niet nog eens.
        if (straatStand() === 'gevonden') void ctx.straatKlopt();
      }
      return volgende();
    }
    if (sv === 'later') {
      s.scherm = 'later';
      vlag(OPEN, false);
      zetBeeld();
      return teken();
    }
    if (sv === 'verder') return naar(s.stap, s.etage);
    if (sv === 'zelf') return uit('vorm');
    if (sv === 'verfijn') return uit('kamers');
    if (sv === 'los') return tk.kies(null);
    if (sv === 'teken' || sv === 'niet-tekenen') {
      s.tekenen = sv === 'teken';
      // Vijf meter ruimte om het huis, zodat een uitbouw past.
      st().ruim = s.tekenen ? Math.round(5 / CEL) : 0;
      tk.kies(null);
      return tk.pasAan();
    }
    if (sv === 'maat') return maat(Number(b.dataset.d));
    if (sv === 'erbij') return tk.deelErbij(b.dataset.los === '1');
    if (sv === 'stuk-weg') {
      vlag(ERBIJ, false);
      return ctx.gebouw({ weg: id });
    }
    if (sv === 'erf-soort') return ctx.gebouw({ anders: [id], wordt: w, bij: 'buiten' });
    if (sv === 'erf-kamer') return ctx.doe('erf-kamer', `${id}|${w}`);
    if (sv === 'kamer') {
      const ha = kamersVan(etage);
      const k = [...ha, ...andere(etage, ha)].find((x) => x.sleutel === w);
      return k ? kiesKamer(k) : undefined;
    }
    if (sv === 'eigen') {
      s.eigen = !s.eigen;
      return teken();
    }
    if (sv === 'kamer-weg') return kamerWeg(Number(id));
    if (sv === 'vak-weg') return tk.haalWeg(st().kies.id);
  }
  function toets(e) {
    const veld = /** @type {HTMLInputElement} */ (e.target);
    if (!s.aan || !veld.matches?.('.sv-eigen') || (e.key !== 'Enter' && e.key !== 'Escape')) return;
    const tekst = e.key === 'Enter' ? veld.value : '';
    veld.blur();
    eigenNaam(tekst);
  }
  /** Een maat staat naast zijn muur: een tik daarop kiest die muur. */
  function tikNaast(e) {
    if (!s.aan || s.scherm !== 'stap' || s.stap !== 'buiten' || st().kies) return;
    const run = ctx.tk.buitenmuurBij(e.clientX, e.clientY, 40);
    if (run) ctx.tk.kies({ soort: 'muur', run });
  }

  /** De eerste keer, of de stap waar je gebleven was. `begin` is een net gekozen manier: dan meteen door. */
  function start(nieuw, stap, begin = false) {
    const eerste = !ctx;
    ctx = nieuw;
    s.aan = true;
    s.stap = lijst().includes(stap) ? stap : lijst()[0];
    s.verste = plek();
    s.scherm = begin || vlag(OPEN) ? 'stap' : 'later';
    if (begin) vlag(OPEN, true);
    if (eerste) {
      document.addEventListener('click', (e) => void tik(e));
      document.addEventListener('keydown', toets);
      $('#tekening').addEventListener('click', tikNaast);
      ctx.tk.op(gebeurd);
    }
    document.body.classList.add('sv-aan');
    zetBeeld();
    teken();
  }

  global.jehuisStappen = { start, aan: () => s.aan, teken: () => teken(), onthoud: () => vlag(OPEN, true), bewaarNu: () => ctx.bewaar(s.stap) };
})(window);
