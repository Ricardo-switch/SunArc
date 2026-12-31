/*
 * Het blad van een apparaat (ronde 5, besluit 238, schetsen Wand-Apparaat-Blad
 * en Tel-Apparaat-Blad). Eerst was dit "klimaat met de hand" (besluit 235): een
 * laag met een lijst en een blad. Nu is het één blad per apparaat, of je het
 * via Apparaten of via het huis opent:
 *
 *  - een klimaatapparaat: de draaiknop met min en plus, wat (warm of koelen),
 *    hoe lang (de tijdschuif, tot het eind van het dagdeel, of tot het doel),
 *    en eerlijk via welke knop het gaat;
 *  - witgoed dat op zon wacht: hoe laat hij uiterlijk klaar moet zijn, en Nu
 *    starten;
 *  - een slimme stekker (besluit 265): aan of uit, zo lang als je schuift, nu
 *    of vast van en tot; daarna weer zoals hij was.
 *
 * Op Apparaten staat het blad op de wand rechts naast de kaarten en op de
 * telefoon van onderen; bij een kamer staat het in het blad van de kamer zelf.
 * De dienst doet het werk: `api/hand` voor klimaat, `api/uitstel` en
 * `api/witgoed` voor witgoed.
 */
(function (global) {
  'use strict';
  if (global.hand) return;

  const { esc, nl, haal, deur, telStand, klokVan } = global.app;
  const { tijdschuif } = global;
  const t = (k, p) => global.t(k, p);

  let data = null;
  let witgoed = null;
  /** De slimme stekkers (besluit 265): `{ aan, stekkers }` van `api/stekker`. */
  let stekkers = null;
  /**
   * Wat er open is: een klimaatapparaat `{ id, modus, doel, tot, plek }`, of
   * witgoed `{ wg, stap }`; null zonder blad. Met `plek` staat het blad in die
   * plek (het blad van een kamer), anders in een eigen laag.
   */
  let open = null;
  let fout = '';
  /** De kinderslotten per apparaat (besluit 299): `{ sloten, bedienen }` van `api/kinderslot`. */
  let sloten = null;
  /** Wat je net tikte bij een kinderslot, tot Home Assistant het doorgeeft. */
  const slotWens = new Map();

  async function laadSloten() {
    try {
      sloten = await haal('api/kinderslot');
    } catch {
      sloten = null;
    }
  }

  const SLOT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.6"/><path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7"/><path d="M12 14.6v2.2"/></svg>';

  /**
   * Het kinderslot van een apparaat (besluit 299), onderaan zijn blad: "Op de
   * thermostaat" of "Op de droger", met een schakelaar die meteen gaat.
   */
  function slotHtml(sleutel, naam) {
    const sl = sloten?.sloten?.[sleutel];
    if (!sl) return '';
    const aan = slotWens.has(sl.id) ? slotWens.get(sl.id) : sl.aan;
    const mag = sloten.bedienen === true;
    const wie = naam ? naam.charAt(0).toLowerCase() + naam.slice(1) : '';
    return `<div class="hand-slot"><h3>${esc(t('hand.slot.op', { naam: wie }))}</h3><div class="hand-slotrij"><span class="hand-slotik">${SLOT}</span><div><b>${esc(t('hand.slot.naam'))}</b><small>${esc(t(mag ? 'hand.slot.zin' : 'hand.slot.addon'))}</small></div><button type="button" class="schakelaar" role="switch" aria-checked="${aan}" aria-label="${esc(t('hand.slot.naam'))}" data-slot="${esc(sl.id)}" ${mag ? '' : 'disabled'}></button></div></div>`;
  }

  const graden = (n) => `${nl(n, Number.isInteger(n) ? 0 : 1)}°`;
  const vind = (id) => (data?.apparaten ?? []).find((a) => a.id === id) ?? null;
  const stekkerVan = (id) => (stekkers?.stekkers ?? []).find((s) => s.id === id) ?? null;

  /** Het klimaatapparaat bij een apparaat uit het huis: via het apparaat uit de configuratie, of zijn naam in Home Assistant. */
  function bij(d) {
    const a = (data?.apparaten ?? []).find((x) => (d.actuatorId != null && x.actuatorId === d.actuatorId) || x.id === d.id) ?? null;
    // Klimaat buiten de regeling, zoals het tuinhuis (besluit 319), hangt niet aan de klimaatbrug.
    // In een kamer die SunArc regelt (besluit 451), gaat de hand direct: ook zonder de knoppen van de oude regeling.
    return a && (data?.aan || a.soort === 'los' || a.geregeld) ? a : null;
  }
  /** Drogen of ventileren (besluit 319): geen doel, alleen tot wanneer. */
  const isStand = (modus) => modus === 'drogen' || modus === 'ventilator';

  /** Wat het apparaat nu doet, als korte zin. */
  function nuZin(a) {
    if (a.actief) {
      const tot = a.actief.totDoel ? t('hand.totHetDoel', { doel: graden(a.actief.doelC) }) : t('hand.totKlokKort', { klok: klokVan(a.actief.totMs) });
      if (isStand(a.actief.modus)) return t('hand.handStandTot', { wat: t(`hand.modus.${a.actief.modus}`).toLowerCase(), tot });
      return a.actief.modus === 'koelen' ? t('hand.handKoelenTot', { doel: graden(a.actief.doelC), tot }) : t('hand.handOpTot', { doel: graden(a.actief.doelC), tot });
    }
    // Zelf bijgesteld aan het apparaat of in een andere app (besluit 367).
    if (a.ingreep) {
      const i = a.ingreep;
      const tot = i.tot === 'doel' && i.doelC != null ? t('hand.totHetDoel', { doel: graden(i.doelC) }) : t('hand.totKlokKort', { klok: klokVan(i.totMs) });
      return i.doelC != null ? t('hand.zelfOpTot', { doel: graden(i.doelC), tot }) : t('hand.zelfTot', { tot });
    }
    const hvac = a.hvac === 'heat' ? t('hand.verwarmt') : a.hvac === 'cool' ? t('hand.koelt') : a.hvac === 'dry' ? t('hand.droogt') : a.hvac === 'fan_only' ? t('hand.ventileert') : a.hvac === 'off' ? t('w.uit2') : '';
    if (a.klaarOm?.wacht) return t('hand.stroom.wacht');
    if (a.klaarOm) return t('hand.buiten.klaarZin', { klok: dagKlok(a.klaarOm.klaarMs), doel: graden(a.klaarOm.doelC) });
    if (a.soort === 'los') return hvac;
    return [t(a.geregeld ? 'hand.zelf.regelt' : 'hand.volgt'), hvac].filter(Boolean).join(' · ');
  }

  /**
   * Tot wanneer, uit de keuze: zo lang als de schuif zegt, zoals het nu loopt
   * (`nog`), de uiterste tijd van "tot het doel", of het eind van het dagdeel.
   */
  const totVan = (keus) => (keus === 'duur' ? Date.now() + open.duurMin * 60_000 : keus === 'nog' ? open.nogMs : keus === 'doel' ? (data.doelTotMs ?? data.dagdeelTotMs) : data.dagdeelTotMs);

  /** De tijdschuif van klimaat: een kwartier tot twaalf uur, met het eind van het dagdeel als streep in de balk. */
  function hoeLangSchuif(woorden) {
    const nu = Date.now();
    const over = (ms) => Math.max(1, Math.round((ms - nu) / 60_000));
    const c = tijdschuif.hoeLang(15);
    const dagdeel = over(data.dagdeelTotMs);
    const min = open.tot === 'duur' ? open.duurMin : over(totVan(open.tot));
    return tijdschuif.html('hand', {
      ...c,
      vraag: t('hand.hoeLang'),
      g: [Math.max(15, Math.min(720, min))],
      dof: open.tot === 'doel',
      ...(dagdeel < 720 ? { streep: dagdeel } : {}),
      groot: ([v]) => {
        if (open.tot === 'doel') return [t('hand.totDoel', { doel: graden(open.doel) }), t('hand.uiterlijk', { klok: klokVan(totVan('doel')) })];
        return open.tot === 'duur' ? c.groot([v]) : [tijdschuif.duur(min), t('hand.totKlokKort', { klok: tijdschuif.straks(min) })];
      },
      woorden,
      op: ([v], klaar) => {
        Object.assign(open, { tot: 'duur', duurMin: v });
        if (klaar) teken();
      },
    });
  }

  /** De draaiknop: een boog van het laagste tot het hoogste doel, met het doel en wat het nu is. */
  function wijzer(a, m) {
    const warm = m.modus !== 'koelen';
    const kleur = warm ? '#ff9a6b' : '#6fd3ff';
    // Buiten kan het er kouder zijn dan het laagste doel: dan begint de boog bij wat het nu is.
    const lo = a.buiten && a.nuC != null ? Math.min(m.min, Math.max(0, Math.floor(a.nuC))) : Math.max(m.min, 10);
    const hi = Math.min(m.max, 30);
    const binnen = (c) => Math.max(lo, Math.min(hi, c));
    const hoek = (c) => (-225 + ((binnen(c) - lo) / Math.max(1, hi - lo)) * 270) * (Math.PI / 180);
    const punt = (c, r) => [105 + r * Math.cos(hoek(c)), 100 + r * Math.sin(hoek(c))];
    const nu = a.nuC;
    const streep = [];
    const stap = (hi - lo) / 28;
    for (let c = lo; c <= hi + 0.001; c += stap) {
      const [x1, y1] = punt(c, 78);
      const [x2, y2] = punt(c, 88);
      const tussen = nu != null && c >= Math.min(nu, open.doel) - stap / 2 && c <= Math.max(nu, open.doel) + stap / 2;
      streep.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${tussen ? kleur : 'rgba(255,255,255,0.18)'}" stroke-width="${tussen ? 3 : 2}" stroke-linecap="round"/>`);
    }
    const [dx, dy] = punt(open.doel, 66);
    const label = nu == null ? t('kamer.doelLabel', { doel: nl(open.doel) }) : t('kamer.doelNuLabel', { doel: nl(open.doel), nu: nl(nu) });
    return `<svg class="hand-wijzer" viewBox="0 0 210 190" role="img" aria-label="${esc(label)}">${streep.join('')}<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="6" fill="${kleur}"/>
      <text x="105" y="112" text-anchor="middle" font-family="Bricolage Grotesque" font-weight="600" font-size="50" fill="currentColor">${esc(graden(open.doel))}</text>
      ${nu == null ? '' : `<text x="105" y="136" text-anchor="middle" font-family="Figtree" font-size="13" fill="#8494a5">${esc(t('hand.nuGraden', { graden: graden(nu) }))}</text>`}</svg>`;
  }

  /** Eerlijk: via welke knop, wat de regeling ermee doet, en wanneer het terug gaat. */
  function hoeZin(a, m, totMs) {
    const klok = klokVan(totMs);
    if (isStand(open.modus)) return { tekst: t(a.geregeld ? 'hand.zelf.stand' : 'hand.zinStand', { wat: t(`hand.modus.${open.modus}`).toLowerCase(), klok }) };
    if (a.geregeld && !m.niet) return { tekst: t(m.modus === 'koelen' ? (open.tot === 'doel' ? 'hand.zelf.koelDoel' : 'hand.zelf.koel') : open.tot === 'doel' ? 'hand.zelf.doel' : 'hand.zelf.zin', { doel: graden(open.doel), klok }) };
    // Een thermostaat met een eigen schema (besluit 439), zoals Tado, gaat daar weer naar terug.
    if (a.schema && (a.soort === 'los' || data.aan)) return { tekst: t(open.tot === 'doel' ? 'hand.zinSchemaDoel' : 'hand.zinSchema', { doel: graden(open.doel), klok }) };
    if (a.soort === 'los') return { tekst: t(open.tot === 'doel' ? 'hand.zinLosDoel' : 'hand.zinLos', { doel: graden(open.doel), klok }) };
    if (!data.aan && !a.geregeld) return { let: true, tekst: t('hand.staatUitZin') };
    if (m.niet === 'koelstrategie') return { let: true, tekst: t('hand.nietKoelen') };
    if (m.niet === 'vakantie') return { let: true, tekst: t('hand.nietVakantie') };
    if (open.tot === 'doel') return { tekst: t(m.modus === 'koelen' ? 'hand.zinDoelKoelen' : 'hand.zinDoel', { doel: graden(open.doel), klok }) };
    const terug = m.standaardC != null ? graden(m.standaardC) : '';
    // Een knop die een zone met een eigen regeling regelt (besluit 306): daarna terug naar zijn doel van daarvoor (tot stap B zet de regeling hem niet zelf).
    if (a.soort === 'radiatorknop' && a.zone) return { tekst: t('hand.zinRadiatorZone', { zone: a.zone, doel: graden(open.doel), klok, terug }) };
    if (a.soort === 'radiatorknop') return { tekst: t('hand.zinRadiator', { doel: graden(open.doel), klok, terug }) };
    if (m.via === 'direct') return { let: true, tekst: t('hand.zinDirect', { doel: graden(open.doel), klok }) };
    if (m.modus === 'koelen') return { tekst: t('hand.zinKoelen', { doel: graden(open.doel), klok, terug }) };
    if (/badkamer/.test(a.id)) return { tekst: t('hand.zinBadkamer', { doel: graden(open.doel), klok, terug }) };
    return { tekst: t('hand.zinKnop', { klok, terug }) };
  }

  const seg = (naam, keuzes) => `<div class="keuze hand-seg" role="group" aria-label="${esc(naam)}">${keuzes.map(([k, w, aan, attr]) => `<button type="button" ${attr}="${esc(k)}" aria-pressed="${aan}">${esc(w)}</button>`).join('')}</div>`;

  /** De kop van een blad; met `pagina` (een adres) staat Hele pagina naast sluiten, zoals bij Aansluiting en Sluipverbruik. */
  /** Het potlood naast de naam (besluit 444), voor een apparaat dat het huis kent. */
  const naamKnop = (id, naam) => {
    // Een apparaat van de regeling heet in het huis naar de regeling, en hier naar Home Assistant.
    const huisId = [id, (data?.apparaten ?? []).find((a) => a.id === id)?.actuatorId].find((x) => x && global.instellen?.kent(x));
    return huisId ? (global.naamgeven?.knop(huisId, naam) ?? '') : '';
  };
  function kopVan(naam, zin, pagina = null, id = null) {
    const sluit = `<button type="button" class="sluit" data-hand-sluit aria-label="${esc(t('kz.sluit'))}">×</button>`;
    const knoppen = pagina ? `<span class="bknoppen"><a class="naarpag" href="${esc(pagina)}">${esc(t('blad.helePagina'))} ›</a>${sluit}</span>` : sluit;
    return `<div class="hand-boven"><div><div class="naamrij"><h2>${esc(naam)}</h2>${naamKnop(id, naam)}</div><p class="nu">${esc(zin)}</p></div>${knoppen}</div>`;
  }

  /*
   * Helpen bij de cv in het blad van een airco (besluit 303, schets
   * Wand-Helpen-Cv #apparaat): de dag van 06:00 tot 24:00 als twee banen, wanneer
   * de ketel stookte en wanneer de airco hielp, met de stille uren gearceerd en
   * een streepje waar hij zelf kort uitging. Daaronder wat dat samen was.
   */
  let helpen = null;
  let helpenOp = 0;
  async function laadHelpen() {
    if (Date.now() - helpenOp < 60_000) return;
    helpenOp = Date.now();
    try {
      helpen = await haal('api/helpen');
    } catch {
      helpen = null;
    }
  }
  /** Bij een airco die kan helpen: de hulp van vandaag ophalen en het blad opnieuw tekenen. */
  function metHelpen(a) {
    if (!a?.actuatorId || !a.modi?.some((m) => m.modus === 'verwarmen')) return;
    void laadHelpen().then(() => {
      if (open && !open.vrij && !open.wg && !open.st) teken();
    });
  }
  // Een eigen naam: onder dezelfde naam verderop overschreef de duur van Met de hand deze.
  function hulpDuur(min) {
    const u = Math.floor(min / 60);
    const m = Math.round(min % 60);
    return u === 0 ? t('kamer.opening.min', { n: m }) : m === 0 ? t('regeling.helpen.uur', { n: u }) : t('regeling.helpen.uurMin', { u, m });
  }
  function hulpBlok(a) {
    const h = helpen?.aircos?.find((x) => x.id === a.actuatorId);
    if (!h || !h.balk) return '';
    if (!h.aan) return `<div class="hand-koppel"><span>${esc(t('hand.hulp.uit'))}</span><a href="comfort.html#helpen">${esc(t('hand.hulp.naar'))}</a></div>`;
    const b = h.balk;
    const nu = Date.now();
    const van = b.vanMs + 6 * 3_600_000;
    const tot = b.vanMs + 24 * 3_600_000;
    const pos = (ms) => Math.max(0, Math.min(100, ((ms - van) / (tot - van)) * 100));
    const blokken = (stukken, klasse) =>
      stukken
        .map(([a0, e]) => {
          const l = pos(a0);
          const r = pos(e ?? nu);
          return r > l ? `<i class="${klasse}" style="left: ${l.toFixed(2)}%; width: ${Math.max(0.6, r - l).toFixed(2)}%"></i>` : '';
        })
        .join('');
    const stil = blokken(b.stil, 'stil');
    const nuLijn = nu < tot ? `<b style="left: ${pos(nu).toFixed(2)}%"></b>` : '';
    const kort = b.kort.map((ms) => `<i class="kort" style="left: ${pos(ms).toFixed(2)}%"></i>`).join('');
    const uren = [6, 9, 12, 15, 18, 21, 24].map((u) => `<span style="left: ${(((u - 6) / 18) * 100).toFixed(2)}%">${u}</span>`).join('');
    const regels = [];
    if (h.vandaag.keer) regels.push([t('hand.hulp.keer', { n: h.vandaag.keer, duur: hulpDuur(h.vandaag.minuten) }), false]);
    else regels.push([t('hand.hulp.nogNiet'), false]);
    if (b.langerMin >= 1) regels.push([t('hand.hulp.langer', { duur: hulpDuur(b.langerMin), kamer: h.kamer ?? a.kamer ?? '' }), false]);
    if (b.kort.length) regels.push([t('hand.hulp.kort', { n: b.kort.length }), true]);
    if (h.bijC > 0) regels.push([t('hand.hulp.hoger', { graden: nl(h.bijC, h.bijC % 1 ? 1 : 0) }), false]);
    // Op de wand één regel: het hele blok duwde de knoppen 140 px uit het blad, en de wand schuift nooit.
    // De dag als balk staat bij Helpen bij de cv; op de telefoon schuift het blad, en staat hij hier ook.
    if (!telStand()) return `<div class="hand-koppel"><span>${esc(t('hand.hulp.aan', { kamer: h.kamer ?? a.kamer ?? '' }))} · ${esc(regels[0][0])}</span><a href="comfort.html#helpen">${esc(t('hand.hulp.naar'))}</a></div>`;
    return `<div class="hand-hulp">
        <div class="hand-hulp-kop"><b>${esc(t('hand.hulp.vandaag'))}</b><span>${esc(t('hand.hulp.tot', { klok: klokVan(Math.min(nu, tot)) }))}</span></div>
        <div class="hand-hulp-banen" role="img" aria-label="${esc(t('hand.hulp.label'))}">
          <span>${esc(t('hand.hulp.ketel'))}</span><span class="baan">${stil}${blokken(b.ketel, 'ketel')}${nuLijn}</span>
          <span>${esc(t('hand.hulp.airco'))}</span><span class="baan">${stil}${blokken(b.airco, 'airco')}${kort}${nuLijn}</span>
          <span></span><span class="uren">${uren}</span>
        </div>
        <div class="hand-hulp-legenda"><span><i class="ketel"></i>${esc(t('vandaag.deVerwarming'))}</span><span><i class="airco"></i>${esc(t('hand.hulp.lAirco'))}</span><span><i class="stil"></i>${esc(t('hand.hulp.lStil'))}</span>${b.kort.length ? `<span><i class="kort"></i>${esc(t('hand.hulp.lKort'))}</span>` : ''}</div>
        <div class="hand-hulp-samen">${regels.map(([r, opvallen]) => `<span${opvallen ? ' class="let"' : ''}>${esc(r)}</span>`).join('')}</div>
      </div>
      <div class="hand-koppel"><span>${esc(t('hand.hulp.aan', { kamer: h.kamer ?? a.kamer ?? '' }))}</span><a href="comfort.html#helpen">${esc(t('hand.hulp.naar'))}</a></div>`;
  }

  /*
   * Een ruimte buiten met een eigen kachel, zoals een tuinhuis (besluit 432):
   * nu aan met een eigen eind, los van het dagdeel van het huis, of klaar om een
   * tijd. Dan rekent de dienst uit wanneer de kachels aan moeten.
   */
  const hoofd = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  /** Een klok, met de dag erbij als het niet vandaag is. */
  function dagKlok(ms) {
    const d = new Date(ms);
    const morgen = new Date();
    if (d.toDateString() === morgen.toDateString()) return klokVan(ms);
    morgen.setDate(morgen.getDate() + 1);
    return d.toDateString() === morgen.toDateString() ? t('ts.morgen', { klok: klokVan(ms) }) : `${taal.datum(d, { weekday: 'long' })} ${klokVan(ms)}`;
  }
  /** Klaar om en uit om, als moment. */
  function klaarVan(o) {
    const d = new Date();
    d.setDate(d.getDate() + o.dag);
    d.setHours(0, tijdschuif.minVan(o.klaar), 0, 0);
    const lang = (tijdschuif.minVan(o.uit) - tijdschuif.minVan(o.klaar) + 1440) % 1440;
    return { klaarMs: d.getTime(), uitMs: d.getTime() + lang * 60_000 };
  }
  /** Wat het blad van een ruimte buiten nog moet weten als het opengaat. */
  function beginBuiten(a) {
    const p = a.klaarOm && !a.klaarOm.begonnen ? a.klaarOm : null;
    const over = a.actief ? Math.round((a.actief.totMs - Date.now()) / 60_000) : 180;
    const dagen = (ms) => Math.round((new Date(ms).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86_400_000);
    const straks = klaarVan({ dag: 0, klaar: '20:00', uit: '23:00' }).klaarMs > Date.now() + 3_600_000;
    return {
      wanneer: p ? 'klaar' : 'nu',
      tot: 'duur',
      duurMin: Math.max(15, Math.min(360, over)),
      dag: p ? dagen(p.klaarMs) : straks ? 0 : 1,
      klaar: p ? klokVan(p.klaarMs) : '20:00',
      uit: p ? klokVan(p.uitMs) : '23:00',
      ...(p ? { doel: p.doelC, voor: p.voor ?? a.voorinstelling ?? null } : {}),
      schat: null,
      stroom: null,
    };
  }
  /** Vraagt de dienst hoe lang het duurt, en tekent dan de zin; een ouder antwoord telt niet meer. */
  let schatNr = 0;
  function vraagSchat() {
    const o = open;
    if (!o?.wanneer || !vind(o.id)?.buiten) return;
    const nr = ++schatNr;
    const m = o.wanneer === 'klaar' ? klaarVan(o) : { uitMs: Date.now() + o.duurMin * 60_000, klaarMs: null };
    const q = new URLSearchParams({ id: o.id, doelC: String(o.doel), uitMs: String(m.uitMs), ...(m.klaarMs ? { klaarMs: String(m.klaarMs) } : {}), ...(o.voor ? { voor: o.voor } : {}) });
    haal(`api/buiten?${q}`).then(
      (x) => {
        if (nr !== schatNr || open !== o) return;
        o.schat = x?.schatting ?? null;
        o.stroom = x?.stroom ?? null;
        teken();
      },
      () => {},
    );
  }
  /** Zo lang duurt het ongeveer: op tien minuten, vanaf een uur op een kwartier. */
  const ongeveer = (ms) => {
    const min = ms / 60_000;
    return tijdschuif.duur(Math.max(5, min < 60 ? Math.round(min / 5) * 5 : Math.round(min / 10) * 10));
  };
  function zinBuiten(o) {
    const s = o.schat;
    const doel = graden(o.doel);
    const zinnen = [];
    if (o.wanneer === 'klaar') {
      if (klaarVan(o).klaarMs <= Date.now()) return { let: true, tekst: t('hand.buiten.geweest') };
      if (s && !s.haalt) zinnen.push(t('hand.buiten.nietOpTijd', { doel }));
      if (s?.kwh != null) zinnen.push(o.voor ? t('hand.buiten.kwhMet', { wat: o.voor, kwh: nl(s.kwh, 0) }) : t('hand.buiten.kwh', { kwh: nl(s.kwh, 0) }));
      zinnen.push(t('hand.buiten.vrij'));
      if (s?.ingekort) zinnen.push(t('hand.buiten.hooguit', { klok: klokVan(s.uitMs) }));
      if (o.stroom?.huisW != null) zinnen.push(t('hand.stroom.klaar'));
      return { let: s != null && !s.haalt, tekst: zinnen.join(' ') };
    }
    if (s?.alWarm) zinnen.push(t('hand.buiten.alWarm', { doel }));
    else if (s?.klaarMs) zinnen.push(t('hand.buiten.over', { duur: ongeveer(s.klaarMs - Date.now()), doel }));
    else if (s) zinnen.push(t('hand.buiten.haaltNiet', { doel }));
    // Met de waarschuwing erbij telt die; de melding aan het eind komt toch wel.
    if (o.duurMin > 20 && o.stroom?.past !== false) zinnen.push(t('hand.buiten.melding'));
    if (s?.ingekort) zinnen.push(t('hand.buiten.hooguit', { klok: klokVan(s.uitMs) }));
    return { let: s != null && !s.alWarm && !s.klaarMs, tekst: zinnen.join(' ') };
  }
  /**
   * Wat de verwarming vraagt (besluit 450, schets Tel-Buiten-Vermogen): nu
   * gemeten, of ongeveer als hij uit is, en of je hoofdzekering dat erbij kan.
   */
  function stroomBuiten(o) {
    const s = o.stroom;
    if (!s) return '';
    const watt = (w) => nl(Math.max(0, w), 0);
    const rij = (kop, klein, w, aan) => `<div class="hb-stroom"><span><b>${esc(kop)}</b><small>${esc(klein)}</small></span><span class="hb-watt${aan ? ' aan' : ''}">${esc(watt(w))} <i>W</i></span></div>`;
    if (s.nuW != null) return rij(t('hand.stroom.nu'), t('hand.stroom.gemeten'), s.nuW, true);
    if (s.vraagtW == null) return `<div class="hb-stroom"><small>${esc(t('hand.stroom.onbekend'))}</small></div>`;
    if (s.past !== false) return rij(t('hand.stroom.ongeveer'), t(s.past ? 'hand.stroom.past' : 'hand.stroom.eerder'), s.vraagtW, false);
    const top = Math.max(s.straksW, s.kanW) * 1.04;
    const huis = Math.max(0, s.huisW);
    const pct = (w) => `${((w / top) * 100).toFixed(1)}%`;
    return `<div class="hb-stroom let"><b>${esc(t('hand.stroom.teVeel'))}</b>
        <small>${esc(t(s.fasen > 1 ? 'hand.stroom.fase' : 'hand.stroom.huis', { huis: watt(huis), straks: watt(s.straksW), kan: watt(s.kanW) }))}</small>
        <div class="hb-kracht" aria-hidden="true"><i style="width: ${pct(huis)}"></i><i class="hb-extra" style="width: ${pct(s.straksW - huis)}"></i><span style="left: ${pct(s.kanW)}"></span></div>
        <small>${esc(t('hand.stroom.kies'))}</small></div>`;
  }
  /** De weg naar warm: beginnen, klaar en uit, met de tijden die de dienst uitrekende. */
  function verloopBuiten(o) {
    const s = o.schat;
    if (!s) return '<div class="hb-verloop leeg"></div>';
    const punten = [[6, 66, klokVan(s.beginMs), t('hand.buiten.begint'), 0, 'start'], [104, 20, o.klaar, graden(o.doel), 104, 'middle'], [262, 20, klokVan(s.uitMs), t('w.uit2').toLowerCase(), 262, 'middle']];
    return `<svg class="hb-verloop" viewBox="0 0 330 92" role="img" aria-label="${esc(punten.map((p) => `${p[2]} ${p[3]}`).join(', '))}">
      <defs><linearGradient id="hb-g" x1="0" x2="1"><stop offset="0" stop-color="#4a92d6"/><stop offset=".22" stop-color="#8f86ff"/><stop offset=".36" stop-color="#f7b548"/><stop offset=".78" stop-color="#f7b548"/><stop offset="1" stop-color="#8f86ff"/></linearGradient></defs>
      <path d="M6 66C40 60 60 26 104 20H262C276 32 296 46 324 52V72H6Z" fill="url(#hb-g)" opacity=".28"/><path d="M6 66C40 60 60 26 104 20H262C276 32 296 46 324 52" fill="none" stroke="url(#hb-g)" stroke-width="3" stroke-linecap="round"/>
      ${punten.map(([x, y, k, w, tx, anker]) => `<circle cx="${x}" cy="${y}" r="4.5" fill="#fff"/><text x="${tx}" y="88" text-anchor="${anker}"><tspan class="k">${esc(k)}</tspan> ${esc(w)}</text>`).join('')}</svg>`;
  }
  function bladBuiten(a, metKop) {
    const m = a.modi[0];
    const o = open;
    const kop = metKop ? kopVan(a.naam, [a.nuC != null ? t('hand.nuGraden', { graden: graden(a.nuC) }) : null, a.vochtPct != null ? t('kamer.vocht', { pct: Math.round(a.vochtPct) }) : null, nuZin(a)].filter(Boolean).join(' · '), null, a.id) : '';
    const wanneer = seg(t('stekker.wanneer'), [['nu', t('hand.buiten.nuAan'), o.wanneer === 'nu', 'data-hb-wanneer'], ['klaar', t('hand.buiten.klaarOm'), o.wanneer === 'klaar', 'data-hb-wanneer']]);
    const voor = (a.voorinstellingen ?? []).length ? `<div class="hand-vraag"><span>${esc(t('hand.welke'))}</span>${seg(t('hand.welke'), a.voorinstellingen.map((x) => [x, x, x === (o.voor ?? a.voorinstelling), 'data-hand-voor']))}</div>` : '';
    const knop = (s, uit) => `<button type="button" data-hand-doel="${s}" aria-label="${esc(t(s < 0 ? 'hand.lager' : 'hand.hoger'))}" ${uit ? 'disabled' : ''}>${s < 0 ? '−' : '+'}</button>`;
    const min = knop(-1, o.doel - m.stap < m.min);
    const plus = knop(1, o.doel + m.stap > m.max);
    const doel = `<div class="hb-doel"><span>${esc(t('klimaat.hoeWarm'))}</span>${min}<b>${esc(graden(o.doel))}</b>${plus}</div>`;
    const hoe = zinBuiten(o);
    const zin = `<div class="hand-hoe${hoe.let ? ' let' : ''}">${esc(hoe.tekst)}</div>${fout ? `<p class="hand-fout">${esc(fout)}</p>` : ''}`;
    if (o.wanneer === 'klaar') {
      const p = a.klaarOm && !a.klaarOm.begonnen;
      const dagNaam = (n) => {
        const d = new Date();
        d.setDate(d.getDate() + n);
        return taal.datum(d, { weekday: 'short' });
      };
      const dagen = [['0', hoofd(t('w.vandaag2')), o.dag === 0, 'data-hb-dag'], ['1', hoofd(t('w.morgen')), o.dag === 1, 'data-hb-dag'], ['meer', t('hand.buiten.andereDag'), o.dag > 1 || o.meer, 'data-hb-dag']];
      const meer = o.dag > 1 || o.meer ? seg(t('hand.buiten.andereDag'), [2, 3, 4, 5, 6].map((n) => [String(n), dagNaam(n), o.dag === n, 'data-hb-dag'])) : '';
      return `${kop}${wanneer}
        ${seg(t('hand.buiten.dag'), dagen)}${meer}
        ${doel}
        ${voor}
        ${tijdschuif.vanTot('hb-klaar', { van: o.klaar, tot: o.uit, begin: 720, verst: 360, kleur: 'aan', namen: [t('hand.buiten.klaarOm'), t('hand.buiten.uitOm')], op: (van, tot, klaar) => {
          Object.assign(o, { klaar: van, uit: tot });
          if (klaar) naBuiten();
        } })}
        ${verloopBuiten(o)}
        ${zin}
        <div class="hand-onder">${p ? `<button type="button" class="hand-terug" data-hb-weg>${esc(t('hand.buiten.weg'))}</button>` : ''}<button type="button" class="hand-zet" data-hb-zet ${klaarVan(o).klaarMs > Date.now() ? '' : 'disabled'}>${esc(t('hand.buiten.zetKlaar', { klok: o.klaar }))}</button></div>`;
    }
    const nu = Date.now();
    const tekst = (min) => t(a.actief ? 'hand.buiten.aanTot' : o.stroom?.past === false ? 'hand.stroom.toch' : 'hand.buiten.zetAan', { klok: klokVan(nu + min * 60_000) });
    const basis = tijdschuif.hoeLang(15);
    return `${kop}${wanneer}
      ${doel}
      ${voor}
      ${tijdschuif.html('hb-nu', { ...basis, schaal: [[15, 0], [60, 20], [360, 100]], merken: [1, 2, 3, 4, 5, 6].map((u) => ({ v: u * 60, boven: tijdschuif.duur(u * 60), onder: klokVan(nu + u * 3_600_000) })), vraag: t('hand.hoeLang'), g: [o.duurMin], woorden: ([v]) => ({ hbzet: tekst(v) }), op: ([v], klaar) => {
        o.duurMin = v;
        if (klaar) naBuiten();
      } })}
      ${stroomBuiten(o)}
      ${zin}
      <div class="hand-onder">${a.actief || (a.hvac && a.hvac !== 'off') ? `<button type="button" class="hand-terug" data-hand-uit>${esc(t('hand.zetUit'))}</button>` : ''}<button type="button" class="hand-zet" data-hb-zet data-ts-mee="hbzet">${esc(tekst(o.duurMin))}</button></div>`;
  }
  // Wat het huis vraagt, verandert: zolang het blad open is elke tien tellen opnieuw, maar niet onder je vinger.
  setInterval(() => {
    if (open?.wanneer && !document.hidden && !document.querySelector('[data-hand] :active')) vraagSchat();
  }, 10_000);
  /** Na een keuze: tekenen, en opnieuw vragen hoe lang het duurt. */
  function naBuiten() {
    teken();
    vraagSchat();
  }

  /** In een kamer die SunArc regelt (besluit 451): terug naar automatisch, of meteen uit tot het volgende dagdeel. */
  const handGeregeld = (a) => a.actief || a.ingreep
    ? `<button type="button" class="hand-terug" data-hand-terug>${esc(t('hand.zelf.terug'))}</button>`
    : a.hvac && a.hvac !== 'off' ? `<button type="button" class="hand-terug" data-hand-uit>${esc(t('hand.zetUit'))}</button>` : '';

  /** Het blad van een klimaatapparaat; in een kamer zonder eigen kop. */
  function blad(a, metKop) {
    if (a.buiten) return bladBuiten(a, metKop);
    const totMs = totVan(open.tot);
    const stand = isStand(open.modus);
    const los = a.soort === 'los';
    const m = a.modi.find((x) => x.modus === open.modus) ?? a.modi[0];
    // Drogen of ventileren heeft geen doel, dus ook geen "tot het doel".
    if (stand && open.tot === 'doel') open.tot = 'dagdeel';
    // Wat geen tijd is, naast de schuif: tot het doel, of tot het eind van het dagdeel.
    const of = [
      ...(stand ? [] : [['doel', t('hand.totDoel', { doel: graden(open.doel) })]]),
      ['dagdeel', t('hand.totKlok', { klok: klokVan(data.dagdeelTotMs) })],
    ].map(([k, w]) => `<button type="button" data-hand-tot="${k}" aria-pressed="${open.tot === k}">${esc(w)}</button>`).join('');
    // Met de luchtvochtigheid erbij, van het apparaat of van de kamer.
    const kop = metKop ? kopVan(a.naam, [a.kamer, a.nuC != null ? t('hand.nuGraden', { graden: graden(a.nuC) }) : null, a.vochtPct != null ? t('kamer.vocht', { pct: Math.round(a.vochtPct) }) : null, nuZin(a)].filter(Boolean).join(' · '), null, a.id) : '';
    // Een knop die zegt wat hij doet: een airco die de app zelf aanzette, gaat ook uit.
    const zetUit = a.actief && (isStand(a.actief.modus) || m.via === 'direct') && a.soort !== 'radiatorknop';
    const terugKnop = a.geregeld ? handGeregeld(a) : a.schema && a.actief ? `<button type="button" class="hand-terug" data-hand-terug>${esc(t('hand.terugSchema'))}</button>` : los
      ? (a.actief || (a.hvac && a.hvac !== 'off') ? `<button type="button" class="hand-terug" data-hand-uit>${esc(t('hand.zetUit'))}</button>` : '')
      : a.actief ? `<button type="button" class="hand-terug" data-hand-terug>${esc(t(zetUit ? 'hand.uitTerug' : 'hand.terug'))}</button>`
      // Zelf bijgesteld aan het apparaat (besluit 367): ook dat kan terug naar je regeling.
      : a.ingreep ? `<button type="button" class="hand-terug" data-hand-terug>${esc(t('hand.terug'))}</button>` : '';
    const keuzes = [...a.modi.map((x) => x.modus), ...(a.standen ?? [])];
    const wat = keuzes.length > 1 ? seg(t('gp.wat'), keuzes.map((x) => [x, t(`hand.modus.${x}`), x === open.modus, 'data-hand-modus'])) : '';
    // Welke kachel (het tuinhuis, besluit 319): de voorinstellingen van het apparaat zelf.
    const voor = los && (a.voorinstellingen ?? []).length ? `<div class="hand-vraag"><span>${esc(t('hand.welke'))}</span>${seg(t('hand.welke'), a.voorinstellingen.map((x) => [x, x, x === (open.voor ?? a.voorinstelling), 'data-hand-voor']))}</div>` : '';
    const hoe = hoeZin(a, m, totMs);
    const kan = (data.aan || los || a.geregeld) && (stand || !m.niet);
    const zetTekst = (totMs) => stand ? t('hand.zetStand', { wat: t(`hand.modus.${open.modus}`), klok: klokVan(totMs) }) : a.actief ? t('w.bewaar') : m.modus === 'koelen' ? t('hand.zetKoel', { doel: graden(open.doel) }) : m.via === 'direct' && open.tot !== 'doel' ? t('hand.zetWarm', { klok: klokVan(totMs) }) : t('hand.zetOp', { doel: graden(open.doel) });
    const woorden = () => ({ handzet: zetTekst(totVan(open.tot)), handhoe: hoeZin(a, m, totVan(open.tot)).tekst });
    const knoprij = stand
      ? `<div class="hand-stand">${iconen.svg(open.modus === 'drogen' ? 'vocht' : 'ventilatie')}<b>${esc(t(`hand.modus.${open.modus}`))}</b><span>${esc(t(`hand.standZin.${open.modus}`))}</span></div>`
      : `<div class="hand-knoprij"><button type="button" data-hand-doel="-1" aria-label="${esc(t('hand.lager'))}" ${open.doel - m.stap < m.min ? 'disabled' : ''}>−</button>${wijzer(a, m)}<button type="button" data-hand-doel="1" aria-label="${esc(t('hand.hoger'))}" ${open.doel + m.stap > m.max ? 'disabled' : ''}>+</button></div>`;
    return `${kop}
      ${knoprij}
      ${wat}
      ${voor}
      ${hoeLangSchuif(woorden)}
      <div class="ts-of" role="group" aria-label="${esc(t('hand.hoeLang'))}">${of}</div>
      <div class="hand-hoe${hoe.let ? ' let' : ''}" data-ts-mee="handhoe">${esc(hoe.tekst)}</div>
      ${fout ? `<p class="hand-fout">${esc(fout)}</p>` : ''}
      ${stand ? '' : hulpBlok(a)}
      ${slotHtml(a.id, a.naam)}
      <div class="hand-onder">${terugKnop}<button type="button" class="hand-zet" data-hand-zet data-ts-mee="handzet" ${kan ? '' : 'disabled'}>${esc(zetTekst(totMs))}</button></div>`;
  }

  /*
   * Hoe witgoed start, per koppeling (besluit 415). De knop op de machine en de
   * koppeling zijn merknamen, in elke taal gelijk.
   */
  const WG_KNOP = { home_connect: 'Remote Start', home_connect_alt: 'Remote Start', smartthings: 'Smart Control', localthings: 'Smart Control', lg_thinq: 'Remote Start', miele: 'MobileStart' };
  const WG_KOPPELING = { home_connect: 'Home Connect', home_connect_alt: 'Home Connect Alt', smartthings: 'SmartThings', localthings: 'LocalThings', lg_thinq: 'LG ThinQ', miele: 'Miele' };
  /** De knop op de machine die starten op afstand toelaat, of null als SunArc het merk niet kent. */
  const witgoedKnop = (start) => WG_KNOP[start?.koppeling ?? ''] ?? null;
  /** Kan SunArc deze machine niet starten, en mist er ook niets: dan start de bewoner hem zelf. */
  const zelfStarten = (start) => start != null && start.manier == null && start.mist == null;
  /** Hoe SunArc hem start, en wanneer. */
  const startZin = (start) => (start?.manier ? `${t(`witgoed.start.${start.manier}`)} ${t(global.app?.huisSoort()?.zon === false ? 'witgoed.start.opTijd' : 'witgoed.start.wanneer')}` : t('witgoed.hoe'));

  /** Onder de stappen: wat er mist, zo start SunArc hem, en via welke koppeling. */
  function witgoedStartHtml(start) {
    if (!start) return `<div class="hand-hoe">${esc(t('witgoed.hoe'))}</div>`;
    const mist = start.mist === 'knop_uit' ? 'witgoed.mist.knopUit' : start.mist === 'kies_programma' ? 'witgoed.mist.kiesProgramma' : zelfStarten(start) ? 'witgoed.mist.geen' : null;
    return `${mist ? `<div class="hand-hoe let">${esc(t(mist))}</div>` : ''}
      ${start.manier ? `<div class="wg-zo"><b>${esc(t('witgoed.zoStart'))}</b><span>${esc(startZin(start))}</span></div>` : ''}
      ${start.koppeling ? `<p class="wg-via">${esc(t('witgoed.via', { koppeling: WG_KOPPELING[start.koppeling] ?? start.koppeling }))}</p>` : ''}`;
  }

  /**
   * Witgoed dat (nog) niet klaarstaat (besluit 245): hoe je hem klaarzet, of dat
   * hij nu draait. Zo weet je dat er iets mee kan, ook voordat hij wacht. De
   * stap op de machine noemt de knop van het merk (besluit 415).
   */
  function witgoedUitleg(d, stand) {
    const draait = d.stand === 'running';
    const knop = witgoedKnop(d.start);
    const stap = (s) =>
      s === 'afstand' && knop ? [t('witgoed.stap.knop', { knop }), knop === 'Smart Control' ? t('witgoed.stap.opnieuw') : ''].filter(Boolean).join(' ') : t(`witgoed.stap.${s}`);
    const soorten = zelfStarten(d.start) ? ['vul', 'zelf'] : ['vul', 'afstand', 'kies'];
    const stappen = soorten.map((s, i) => `<li><i>${i + 1}</i><span>${esc(stap(s))}</span></li>`).join('');
    const nu = stand?.kan ? `<button type="button" class="hand-terug" data-wg-start>${esc(t('witgoed.nuStarten'))}</button>` : '';
    // De zin van de kaart niet nog eens: de stappen zeggen hetzelfde, uitgebreider.
    return `${kopVan(d.naam, d.kop, null, d.id)}
      ${global.instellen?.regels('witgoed', d.id, { naam: d.naam }) ?? ''}
      <div class="hand-vraag hand-kolom"><span>${esc(t(draait ? 'witgoed.straks' : 'witgoed.zoKlaar'))}</span><ol class="wg-stappen">${stappen}</ol></div>
      ${witgoedStartHtml(d.start)}
      ${fout ? `<p class="hand-fout">${esc(fout)}</p>` : ''}
      ${slotHtml(d.id, d.naam)}
      <div class="hand-onder">${nu}<button type="button" class="hand-zet" data-hand-sluit>${esc(t('witgoed.begrepen'))}</button></div>`;
  }

  /* ------------------------------------------- een slimme stekker (265) */

  /** Wat de stekker nu doet, als korte zin: aan of uit, wat hij trekt, en met de hand tot wanneer. */
  function stekkerZin(s) {
    return [
      s.aan == null ? null : t(s.aan ? 'apparaten.stekkerAan' : 'apparaten.stekkerUit'),
      s.vermogenW != null && s.vermogenW >= 5 ? `${nl(s.vermogenW / 1000)} kW` : null,
      s.actief ? t(s.actief.aan ? 'hand.stekkerAanTot' : 'hand.stekkerUitTot', { klok: klokVan(s.actief.totMs) }) : null,
    ].filter(Boolean).join(' · ');
  }

  /** "2 uur", "1 u 20", "45 min". */
  function duurVan(min) {
    const u = Math.floor(min / 60);
    const m = Math.round(min % 60);
    return u === 0 ? t('hand.duurMin', { m }) : m === 0 ? t('hand.duurUur', { u }) : t('hand.duurUurMin', { u, m });
  }

  /** De vaste taken bij Vast en gepland (besluit 268): die van een stekker staan in zijn blad. */
  let stekkerTaken = [];
  const takenVan = (id) => stekkerTaken.filter((g) => (g.opdracht?.stappen ?? []).some((x) => x.pad === 'api/stekker' && x.body?.id === id));

  /**
   * Het blad van een slimme stekker (besluit 265, opnieuw in 268): de stand
   * apart bovenaan, dan wat je wilt (Zet aan of Zet uit), hoe lang, en wanneer:
   * nu, of vast elke dag, op werkdagen of in het weekend. Vast wordt een taak bij
   * Vast en gepland. Op de NAS alleen de stand: schakelen kan daar niet.
   */
  function stekkerBlad(s) {
    const stip = s.aan == null ? '' : `<i class="hand-stip" style="background: ${s.aan ? 'var(--zon)' : 'var(--net)'}"></i>`;
    const stand = [
      s.aan == null ? null : t(s.aan ? 'hand.stekkerNuAan' : 'hand.stekkerNuUit'),
      s.vermogenW != null ? `${nl(s.vermogenW, 0)} W` : null,
      s.actief ? t(s.actief.aan ? 'hand.stekkerAanTot' : 'hand.stekkerUitTot', { klok: klokVan(s.actief.totMs) }) : null,
    ].filter(Boolean).join(' · ');
    const kop = `<div class="hand-boven"><div><div class="naamrij"><h2>${esc(s.naam)}</h2>${naamKnop(s.id, s.naam)}</div><p class="nu">${stip}${esc(stand || t('apparaten.stekker'))}</p></div><button type="button" class="sluit" data-hand-sluit aria-label="${esc(t('kz.sluit'))}">×</button></div>`;
    const zonZin = s.zon?.schakelt
      ? [t('hand.stekkerOpZon'), s.minimum ? t('hand.stekkerMinimum', { duur: duurVan(s.minimum.minuten), klok: s.minimum.klok, gehad: duurVan(s.gehadMin ?? 0) }) : ''].filter(Boolean).join(' ')
      : '';
    const zon = zonZin ? `<div class="hand-hoe">${esc(zonZin)}${global.hulp?.vraag('stekker-op-zon') ?? ''}</div>` : '';
    // Waar staat hij? open (besluit 318): dan alleen de kamers.
    const kiezen = global.instellen?.kiezen(s.id, s.naam);
    if (kiezen) return kiezen;
    // Instellen op zijn kaart (besluit 318): waar, op zon, wat hij trekt en of SunArc hem mag schakelen.
    const instellen = global.instellen?.regels('stekker', s.id, { naam: s.naam, nuW: s.vermogenW, kanSchakelen: !!stekkers?.aan }) ?? '';
    // Op de NAS zonder deuren: alleen de stand en wat je instelt; schakelen kan daar niet.
    if (!stekkers?.aan) return `${kop}${instellen}<div class="hand-hoe let">${esc(t('hand.stekkerAlleenAddon'))}</div>${zon}`;
    // Nog niet toegelaten: met de schakelaar hierboven (besluit 290 en 318); bedienen pas daarna.
    if (!s.toegelaten) return `${kop}${instellen}${zon}`;

    const vast = open.wanneer !== 'nu';
    // Uit, nu: meteen uit, zonder hoe lang.
    const meteenUit = !vast && !open.aan;
    const klok = () => tijdschuif.straks(open.duurMin);
    const wat = seg(t('hand.watWil'), [
      ['aan', t('hand.stekkerZetAanKort'), open.aan, 'data-st-aan'],
      ['uit', t('hand.zetUit'), !open.aan, 'data-st-aan'],
    ]);
    const wanneer = seg(t('w.wanneer'), [
      ['nu', t('w.nu2'), open.wanneer === 'nu', 'data-st-wanneer'],
      ['dag', t('gp.h.dag'), open.wanneer === 'dag', 'data-st-wanneer'],
      ['werkdagen', t('gp.h.werkdagen'), open.wanneer === 'werkdagen', 'data-st-wanneer'],
      ['weekend', t('gp.h.weekend'), open.wanneer === 'weekend', 'data-st-wanneer'],
    ]);
    // Nu: hoe lang. Vast: van en tot op de balk van de dag, ook over middernacht.
    const lang = vast
      ? tijdschuif.vanTot('stekkervast', {
          van: open.om,
          tot: tijdschuif.klokMin(tijdschuif.minVan(open.om) + open.vastMin),
          begin: 300,
          stap: 5,
          kleur: open.aan ? 'aan' : 'nacht',
          namen: open.aan ? [t('w.aan'), t('w.uit')] : [t('w.uit'), t('w.aan')],
          vraag: t('hand.vanTot'),
          woorden: () => ({ stekkerzet: knopTekst(), stekkerhoe: hoe() }),
          op: (van, tot, klaar) => {
            Object.assign(open, { om: van, vastMin: (tijdschuif.minVan(tot) - tijdschuif.minVan(van) + 1440) % 1440 });
            if (klaar) teken();
          },
        })
      : tijdschuif.html('stekkernu', {
          ...tijdschuif.hoeLang(5),
          vraag: t('hand.hoeLang'),
          g: [open.duurMin],
          woorden: () => ({ stekkerzet: knopTekst(), stekkerhoe: hoe() }),
          op: ([v], klaar) => {
            open.duurMin = v;
            if (klaar) teken();
          },
        });
    const hoe = () => vast
      ? t(open.aan ? 'hand.stekkerVastAan' : 'hand.stekkerVastUit', { wanneer: t(`hand.vast.${open.wanneer}`), klok: open.om, duur: t('hand.voorDuur', { duur: tijdschuif.duur(open.vastMin) }) })
      : meteenUit
        ? [t('hand.stekkerMeteenUit'), s.zon?.schakelt ? t('hand.stekkerMeteenUitZon') : ''].filter(Boolean).join(' ')
        : t('hand.stekkerDaarna', { klok: klok() });
    const taken = takenVan(s.id);
    const lijst = taken.length
      ? `<div class="hand-vast"><span>${esc(t('hand.stekkerVast'))}</span>${taken.map((g) => `<div><p><b>${esc(g.tekst)}</b><small>${esc([g.opdracht?.herhaal ? t(`gp.h.${g.opdracht.herhaal.soort}`) : '', t('hand.stekkerVolgende', { klok: klokVan(g.ms) })].filter(Boolean).join(' · '))}</small></p><button type="button" data-st-weg="${esc(g.id)}" aria-label="${esc(t('hand.stekkerVastWeg', { naam: g.tekst }))}">×</button></div>`).join('')}</div>`
      : '';
    const terugKnop = s.actief && !vast ? `<button type="button" class="hand-terug" data-st-terug>${esc(t('hand.stekkerTerug'))}</button>` : '';
    const knopTekst = () => vast
      ? t('hand.stekkerBewaar', { wanneer: t(`hand.vast.${open.wanneer}`).toLowerCase(), klok: open.om })
      : meteenUit
        ? t('hand.zetUit')
        : t(open.aan ? 'hand.stekkerZetAan' : 'hand.stekkerZetUit', { klok: klok() });
    return `${kop}
      ${instellen}
      <div class="in-groep"><h4>${esc(t('in.kopNu'))}</h4></div>
      <div class="hand-vraag"><span>${esc(t('hand.watWil'))}</span>${wat}</div>
      <div class="hand-vraag"><span>${esc(t('w.wanneer'))}</span>${wanneer}</div>
      ${meteenUit ? '' : lang}
      <div class="hand-hoe" data-ts-mee="stekkerhoe">${esc(hoe())}</div>
      ${zon}
      ${lijst}
      ${fout ? `<p class="hand-fout">${esc(fout)}</p>` : ''}
      <div class="hand-onder">${terugKnop}<button type="button" class="hand-zet" data-st-zet data-ts-mee="stekkerzet" ${s.mag ? '' : 'disabled'}>${esc(knopTekst())}</button></div>
`;
  }

  /** De vaste taken ophalen, voor de lijst in het blad. */
  async function laadTaken() {
    try {
      stekkerTaken = (await haal('api/te-doen'))?.gepland ?? [];
    } catch {
      stekkerTaken = [];
    }
  }

  /** Een stekker vast elke dag, op werkdagen of in het weekend: een taak bij Vast en gepland (besluit 268). */
  async function bewaarVast(s) {
    const [uur, minuut] = String(open.om).split(':').map(Number);
    const res = await deur('api/te-doen', {
      actie: 'plan',
      tekst: t(open.aan ? 'pl.wat.stekker' : 'pl.wat.plugUit', { naam: s.naam }),
      stappen: [{ pad: 'api/stekker', body: { id: s.id, aan: open.aan, duurMin: open.vastMin } }],
      moment: { soort: 'tijd', uur: uur || 0, minuut: minuut || 0 },
      herhaal: { soort: open.wanneer },
      overslaanWeg: false,
      aan: true,
    });
    if (!res) return false;
    if (!res.ok) {
      fout = (await res.json().catch(() => null))?.fout ?? t('w.datLukteNiet');
      return false;
    }
    fout = '';
    await laadTaken();
    open.wanneer = 'nu';
    return true;
  }

  async function laadStekkers() {
    try {
      stekkers = await haal('api/stekker');
    } catch {
      stekkers = null;
    }
    return stekkers;
  }

  /** Opent het blad van een stekker; staat hij uit, dan begint het blad bij aan. */
  async function openStekker(id) {
    global.instellen?.sluit();
    await Promise.all([laadStekkers(), laadTaken(), global.instellen?.laad()]);
    const s = stekkerVan(id);
    if (!s) return;
    open = { st: id, aan: s.actief ? s.actief.aan : s.aan !== true, duurMin: 60, wanneer: 'nu', om: '16:30', vastMin: 360 };
    fout = '';
    teken();
  }

  /** Het blad van witgoed: uiterlijk klaar, en Nu starten (besluit 238); staat hij niet klaar, de uitleg. */
  function witgoedBlad(d) {
    const kiezen = global.instellen?.kiezen(d.id, d.naam);
    if (kiezen) return kiezen;
    if (!d.kanKiezen) return witgoedUitleg(d, (witgoed?.apparaten ?? []).find((x) => x.id === d.id));
    const stappen = [{ tekst: t('apparaten.geenHaast'), waarde: null }, ...(d.stappen ?? [])];
    const s = stappen[open.stap] ?? stappen[0];
    const stand = (witgoed?.apparaten ?? []).find((x) => x.id === d.id);
    // Zonder panelen (besluit 416) is geen haast gewoon de vaste tijd: er is geen zon om op te wachten.
    const zonder = global.app?.huisSoort()?.zon === false;
    const zin = s.waarde == null ? (d.uiterlijk ? t(zonder ? 'witgoed.begintOm' : 'witgoed.geenHaastZin', { klok: d.uiterlijk }) : t('witgoed.geenHaastKort')) : t('witgoed.begintUiterlijk', { klok: klokVan(s.beginMs) });
    const duur = d.duurMin != null ? t('witgoed.programma', { duur: `${Math.floor(d.duurMin / 60)}:${String(d.duurMin % 60).padStart(2, '0')}` }) : null;
    const nu = stand?.kan ? `<button type="button" class="hand-terug" data-wg-start>${esc(t('witgoed.nuStarten'))}</button>` : '';
    return `${kopVan(d.naam, [d.kop, duur].filter(Boolean).join(' · '), null, d.id)}
      ${global.instellen?.regels('witgoed', d.id, { naam: d.naam }) ?? ''}
      <p class="hand-hoe geen-marge">${esc(d.zin)}</p>
      <div class="hand-vraag hand-kolom"><span>${esc(t('witgoed.uiterlijkKlaar'))}</span>
        <div class="hand-tijd"><button type="button" data-wg-stap="-1" aria-label="${esc(t('w.eerder'))}" ${open.stap <= 0 ? 'disabled' : ''}>−</button><div class="getal"><b${s.waarde == null ? ' class="woord"' : ''}>${esc(s.tekst)}</b><span>${esc(zin)}</span></div><button type="button" data-wg-stap="1" aria-label="${esc(t('w.later'))}" ${open.stap >= stappen.length - 1 ? 'disabled' : ''}>+</button></div>
      </div>
      <div class="hand-hoe">${esc(stand && !stand.kan && stand.reden ? `${startZin(d.start)} ${t('witgoed.nuNiet', { reden: stand.reden })}` : startZin(d.start))}</div>
      ${fout ? `<p class="hand-fout">${esc(fout)}</p>` : ''}
      ${slotHtml(d.id, d.naam)}
      <div class="hand-onder">${nu}<button type="button" class="hand-zet" data-wg-bewaar>${esc(t('w.bewaar'))}</button></div>`;
  }

  /** Wat er het laatst in het blad kwam. */
  let getekend = '';
  /** Met `alsAnders` blijft een blad waar niets aan verandert staan: anders gaat een tik van dat moment verloren. */
  function teken(alsAnders = false) {
    if (open?.plek) {
      const a = vind(open.id);
      if (!a || !open.plek.isConnected) return;
      open.plek.innerHTML = blad(a, false);
      return;
    }
    let laag = document.querySelector('[data-hand]');
    if (!open) {
      laag?.remove();
      return;
    }
    if (!laag) {
      laag = document.createElement('div');
      laag.className = 'hand-laag';
      laag.setAttribute('data-hand', '');
      laag.setAttribute('role', 'dialog');
      laag.setAttribute('aria-modal', 'true');
      (telStand() ? document.body : (document.getElementById('wand') ?? document.body)).append(laag);
    }
    // Niet 'tel': die klasse is in kit.css het telefoonframe van de schetsen, 390 breed.
    laag.classList.toggle('op-tel', telStand());
    // Een vrij blad (besluit 298): de pagina zegt de naam, de zin en wat erin staat.
    const vrij = open.vrij ? open.vrij() : null;
    if (open.vrij && !vrij) {
      open = null;
      laag.remove();
      return;
    }
    const naam = vrij ? vrij.naam : open.wg ? open.wg.naam : open.st ? stekkerVan(open.st)?.naam ?? '' : vind(open.id)?.naam ?? '';
    laag.setAttribute('aria-label', naam);
    const st = open.st ? stekkerVan(open.st) : null;
    const inhoud = vrij ? `${kopVan(vrij.naam, vrij.zin, vrij.pagina)}${vrij.html}` : open.wg ? witgoedBlad(open.wg) : open.st ? (st ? stekkerBlad(st) : '') : (() => {
      const a = vind(open.id);
      return a ? blad(a, true) : '';
    })();
    if (alsAnders && inhoud === getekend && laag.firstChild) return;
    getekend = inhoud;
    laag.innerHTML = `<div class="hand-achter" data-hand-sluit></div><div class="hand-vel"><section class="glas hand-blad">${inhoud}</section></div>`;
    global.dispatchEvent(new CustomEvent('handblad', { detail: { id: open.wg ? open.wg.id : open.st ?? open.vrijId ?? open.id } }));
  }

  /**
   * Een vrij blad (besluit 298): voor een lamp, de boiler, de thuisaccu of een
   * schakelaar bij Apparaten. `maak` geeft `{ naam, zin, html, pagina? }` (of null: dan
   * gaat het dicht) en wordt bij elk verversen opnieuw gevraagd; de knoppen
   * erin handelt de pagina zelf af.
   */
  function openVrij(id, maak) {
    global.instellen?.klaarMetTypen();
    open = { vrij: maak, vrijId: id };
    fout = '';
    teken();
  }
  /** Tekenen omdat er gegevens veranderden: niet zolang iemand in het blad typt (instellen.js). */
  function tekenNa(alsAnders = false) {
    if (!global.instellen?.wachtOpTypen()) teken(alsAnders);
  }
  /**
   * Het open blad opnieuw tekenen, als er iets veranderde. Bij witgoed geeft de
   * pagina zijn nieuwe stand mee: een droger die klaar was en nu klaarstaat,
   * krijgt dan de tijdkiezer. Een tijd die je al koos, blijft staan zolang hij er nog is.
   */
  function verfris(witgoedNu = null) {
    if (open?.wg) {
      const d = witgoedNu?.get(open.wg.id);
      if (!d || JSON.stringify(d) === JSON.stringify(open.wg)) return;
      const gekozen = open.wg.kanKiezen ? [{ waarde: null }, ...(open.wg.stappen ?? [])][open.stap]?.waarde : undefined;
      const stappen = d.stappen ?? [];
      const nu = gekozen === null ? -1 : stappen.findIndex((s) => s.waarde === (gekozen ?? d.klaarVoor));
      const terug = nu < 0 && gekozen !== null ? stappen.findIndex((s) => s.waarde === d.klaarVoor) : nu;
      open = { ...open, wg: d, stap: terug < 0 ? 0 : terug + 1 };
      tekenNa();
      return;
    }
    if (open?.vrij) tekenNa();
  }

  /** Begint een klimaatapparaat: wat er met de hand staat, wat het nu doet (een airco die koelt), of het doel van zijn knop. */
  function begin(id, plek = null) {
    const a = vind(id);
    if (!a) return null;
    const actief = a.actief ?? null;
    const doetNu = a.hvac === 'cool' ? 'koelen' : a.hvac === 'heat' ? 'verwarmen' : null;
    const m = a.modi?.find((x) => x.modus === actief?.modus) ?? a.modi?.find((x) => x.modus === doetNu && !x.niet) ?? a.modi?.find((x) => !x.niet) ?? a.modi?.[0];
    const modus = isStand(actief?.modus) ? actief.modus : (m?.modus ?? null);
    const o = { id, modus, doel: actief?.doelC ?? a.ingreep?.doelC ?? m?.doelC ?? 20, tot: actief?.totDoel ? 'doel' : actief ? 'nog' : 'dagdeel', nogMs: actief?.totMs ?? 0, duurMin: 60, plek, voor: a.voorinstelling ?? null };
    // Een ruimte buiten (besluit 432) heeft zijn eigen eind en Klaar om.
    return a.buiten ? { ...o, ...beginBuiten(a) } : o;
  }

  async function laad() {
    try {
      data = await haal('api/hand');
    } catch {
      data = null;
    }
    await laadSloten();
    return data;
  }

  /** Opent het blad van een klimaatapparaat, als eigen laag (Apparaten). */
  async function openen(id) {
    if (!data) await laad();
    if (!data) return;
    open = begin(id);
    fout = '';
    teken();
    // Voor het potlood naast de naam: of het huis dit apparaat kent.
    void global.instellen?.laad();
    metHelpen(vind(id));
    vraagSchat();
  }

  /** Het blad van een klimaatapparaat in een plek op de pagina (het blad van een kamer); een tweede keer blijft de keuze staan. */
  function inPlek(el, id) {
    if (!data || !vind(id)) return false;
    if (!(open?.plek && open.id === id)) {
      open = begin(id, el);
      fout = '';
      metHelpen(vind(id));
      vraagSchat();
    } else open.plek = el;
    teken();
    return true;
  }

  /** Opent het blad van witgoed dat op zon wacht (besluit 238), met de stand van Resident. */
  async function openWitgoed(d) {
    global.instellen?.sluit();
    void global.instellen?.laad();
    try {
      witgoed = await haal('api/witgoed');
    } catch {
      witgoed = null;
    }
    await laadSloten();
    const stappen = d.stappen ?? [];
    const i = stappen.findIndex((s) => s.waarde === d.klaarVoor);
    open = { wg: d, stap: i < 0 ? 0 : i + 1 };
    fout = '';
    teken();
  }

  async function stuur(pad, body) {
    const res = await deur(pad, body);
    if (!res) return false;
    if (!res.ok) {
      fout = (await res.json().catch(() => null))?.fout ?? t('w.datLukteNiet');
      teken();
      return false;
    }
    fout = '';
    await (pad === 'api/stekker' ? laadStekkers() : laad());
    global.dispatchEvent(new CustomEvent('handveranderd'));
    return true;
  }

  document.addEventListener('click', async (e) => {
    if (!open) return;
    const el = (s) => e.target.closest(s);
    // In een kamer: alleen klikken in het eigen blad.
    if (open.plek && !open.plek.contains(e.target)) return;
    let x;
    // Het kinderslot (besluit 299): meteen, los van "Zet op".
    if ((x = el('[data-slot]'))) {
      if (x.disabled) return;
      const aan = x.getAttribute('aria-checked') !== 'true';
      slotWens.set(x.dataset.slot, aan);
      teken();
      await deur('api/kinderslot', { slot: x.dataset.slot, aan }).catch(() => null);
      setTimeout(async () => {
        await laadSloten();
        slotWens.delete(x.dataset.slot);
        teken();
      }, 2500);
      return;
    }
    if (el('[data-hand-sluit]')) open = null;
    else if ((x = el('[data-hb-wanneer]'))) Object.assign(open, { wanneer: x.dataset.hbWanneer, schat: null, stroom: null });
    else if ((x = el('[data-hb-dag]'))) Object.assign(open, x.dataset.hbDag === 'meer' ? { meer: true, dag: Math.max(2, open.dag) } : { meer: false, dag: Number(x.dataset.hbDag) });
    else if (el('[data-hb-weg]')) {
      if (await stuur('api/hand', { id: open.id, planWeg: true })) open = open.plek ? begin(open.id, open.plek) : null;
    } else if (el('[data-hb-zet]')) {
      const wie = open;
      const m = wie.wanneer === 'klaar' ? klaarVan(wie) : null;
      const ok = await stuur('api/hand', { id: wie.id, doelC: wie.doel, totMs: m ? m.uitMs : Date.now() + wie.duurMin * 60_000, ...(m ? { klaarMs: m.klaarMs } : {}), ...(wie.voor ? { voorinstelling: wie.voor } : {}) });
      if (ok) open = wie.plek ? begin(wie.id, wie.plek) : null;
    }
    else if ((x = el('[data-hand-tot]'))) {
      // Nog een tik op dezelfde: weer zo lang als de schuif zegt.
      open.tot = open.tot === x.dataset.handTot ? 'duur' : x.dataset.handTot;
    }
    else if ((x = el('[data-hand-modus]'))) {
      const m = vind(open.id)?.modi.find((y) => y.modus === x.dataset.handModus);
      if (m) Object.assign(open, { modus: m.modus, doel: m.doelC ?? open.doel });
      else if (isStand(x.dataset.handModus)) open.modus = x.dataset.handModus;
    } else if ((x = el('[data-hand-voor]'))) open.voor = x.dataset.handVoor;
    else if (el('[data-hand-uit]')) {
      // Klimaat buiten de regeling (besluit 319): meteen uit, zonder eind.
      if (await stuur('api/hand', { id: open.id, uit: true })) open = open.plek ? begin(open.id, open.plek) : null;
    } else if ((x = el('[data-hand-doel]'))) {
      const m = vind(open.id)?.modi.find((y) => y.modus === open.modus);
      if (m) open.doel = Math.max(m.min, Math.min(m.max, Math.round((open.doel + Number(x.dataset.handDoel) * m.stap) * 10) / 10));
    } else if (el('[data-hand-terug]')) {
      if (await stuur('api/hand', { id: open.id, terug: true })) open = open.plek ? begin(open.id, open.plek) : null;
    } else if (el('[data-hand-zet]')) {
      const a = vind(open.id);
      const body = isStand(open.modus)
        ? { id: open.id, modus: open.modus, totMs: totVan(open.tot) }
        : { id: open.id, modus: open.modus, doelC: open.doel, totMs: totVan(open.tot), ...(open.tot === 'doel' ? { totDoel: true } : {}), ...(a?.soort === 'los' && open.voor ? { voorinstelling: open.voor } : {}) };
      const ok = await stuur('api/hand', body);
      if (ok && !open.plek) open = null;
    } else if ((x = el('[data-wg-stap]'))) {
      const n = (open.wg.stappen ?? []).length;
      open.stap = Math.max(0, Math.min(n, open.stap + Number(x.dataset.wgStap)));
    } else if (el('[data-wg-bewaar]')) {
      const s = [null, ...(open.wg.stappen ?? [])][open.stap];
      if (await stuur('api/uitstel', { id: open.wg.id, klaarVoor: s?.waarde ?? null })) open = null;
    } else if (el('[data-wg-start]')) {
      if (await stuur('api/witgoed', { id: open.wg.id, start: true })) open = null;
    } else if ((x = el('[data-st-aan]'))) open.aan = x.dataset.stAan === 'aan';
    else if ((x = el('[data-st-wanneer]'))) open.wanneer = x.dataset.stWanneer;
    else if ((x = el('[data-st-weg]'))) {
      const res = await deur('api/te-doen', { actie: 'annuleer', id: x.dataset.stWeg });
      if (res && !res.ok) fout = (await res.json().catch(() => null))?.fout ?? t('w.datLukteNiet');
      await laadTaken();
    } else if (el('[data-st-terug]')) {
      if (await stuur('api/stekker', { id: open.st, terug: true })) open = null;
    } else if (el('[data-st-zet]') && open.wanneer !== 'nu') {
      const s = stekkerVan(open.st);
      if (s) await bewaarVast(s);
    } else if (el('[data-st-zet]') && !open.aan) {
      // Uit is meteen uit, zonder eind.
      if (await stuur('api/stekker', { id: open.st, aan: false, meteen: true })) open = null;
    } else if (el('[data-st-zet]')) {
      // De keuze, niet het tijdstip: de dienst rekent het eind zelf uit, ook als de klok van de telefoon afwijkt.
      if (await stuur('api/stekker', { id: open.st, aan: open.aan, duurMin: open.duurMin })) open = null;
    } else return;
    teken();
    vraagSchat();
  });
  /*
   * Wat nu met de hand of op zon loopt, voor Te doen en Vast en gepland (besluit
   * 238): een klimaatapparaat met de hand, met Terug; witgoed dat op zon wacht,
   * met Aanpassen (naar het blad bij Apparaten).
   */
  let uitstelbaar = [];
  async function laadNu() {
    const [h, s] = await Promise.allSettled([laad(), haal('api/state'), laadStekkers()]);
    if (s.status === 'fulfilled') uitstelbaar = s.value?.bewoner?.uitstelbaar ?? [];
    return h.status === 'fulfilled';
  }
  const IK = {
    klimaat: iconen.svg('klimaat'),
    witgoed: iconen.svg('witgoed'),
  };
  function nuHtml() {
    const klimaat = (data?.apparaten ?? []).filter((a) => a.actief || a.ingreep).map((a) => `<div class="nu-regel"><span class="ik">${IK.klimaat}</span><div><b>${esc(a.naam)}</b><span>${esc(nuZin(a))}</span></div><button type="button" data-nu-terug="${esc(a.id)}">${esc(t('w.terug'))}</button></div>`);
    const wit = uitstelbaar.filter((d) => d.kanKiezen).map((d) => `<a class="nu-regel" href="apparaten.html#wg-${encodeURIComponent(d.id)}"><span class="ik">${IK.witgoed}</span><div><b>${esc(t('witgoed.opZon', { naam: d.naam }))}</b><span>${esc(d.klaarVoor ? t('witgoed.klaarVoorKort', { klok: d.klaarVoor }) : t('witgoed.geenHaastKort'))}</span></div><em>${esc(t('w.aanpassen'))}</em></a>`);
    // Een stekker met de hand (besluit 265): aan met de hand zegt Zet uit, uit met de hand Zet aan.
    const stek = (stekkers?.stekkers ?? []).filter((s) => s.actief).map((s) => `<div class="nu-regel"><span class="ik">${iconen.svg('stekker')}</span><div><b>${esc(s.naam)}</b><span>${esc(t(s.actief.aan ? 'hand.stekkerAanTot' : 'hand.stekkerUitTot', { klok: klokVan(s.actief.totMs) }))}</span></div>${stekkers?.aan ? `<button type="button" data-nu-stekker="${esc(s.id)}" data-nu-aan="${s.actief.aan}">${esc(t(s.actief.aan ? 'hand.zetUit' : 'hand.stekkerZetAanKort'))}</button>` : ''}</div>`);
    return [...klimaat, ...stek, ...wit].join('');
  }
  /**
   * Wat klaarstaat in een ruimte buiten (besluit 432), als taak op zijn tijd: in de
   * lijst tot de verwarming begint (daarna loopt het, zie `nuHtml`), op de dagboog
   * tot het warm hoort te zijn.
   */
  function klaarTaken() {
    return (data?.apparaten ?? []).filter((a) => a.klaarOm && a.klaarOm.klaarMs > Date.now()).map((a) => {
      const k = a.klaarOm;
      // Hooguit zes uur aan (besluit 432): de tijd dat hij echt uitgaat, zoals de assistent hem zegt.
      const uit = klokVan(k.gaatUitMs ?? k.uitMs);
      const hoe = k.beginMs == null ? t('gp.klaarUit', { uit }) : t('gp.klaarHoe', { begin: klokVan(k.beginMs), uit });
      return { id: `klaar:${a.id}`, klaar: a.id, begonnen: k.begonnen, ms: k.klaarMs, tekst: t('gp.klaar', { naam: a.naam, doel: graden(k.doelC) }), hoe };
    });
  }
  document.addEventListener('click', async (e) => {
    const k = e.target.closest('[data-nu-terug]');
    const s = e.target.closest('[data-nu-stekker]');
    const w = e.target.closest('[data-nu-weg]');
    if (!k && !s && !w) return;
    if (w?.dataset.nuVraag && !global.confirm(w.dataset.nuVraag)) return;
    (k ?? s ?? w).disabled = true;
    if (w) await stuur('api/hand', { id: w.dataset.nuWeg, planWeg: true });
    else if (k) await stuur('api/hand', { id: k.dataset.nuTerug, terug: true });
    // Aan met de hand: meteen uit. Uit met de hand: terug zoals hij was, dus weer aan.
    else await stuur('api/stekker', s.dataset.nuAan === 'true' ? { id: s.dataset.nuStekker, aan: false, meteen: true } : { id: s.dataset.nuStekker, terug: true });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && open && !open.plek) {
      global.instellen?.klaarMetTypen();
      open = null;
      teken();
    }
  });

  // Iets ingesteld op de kaart (besluit 318): het blad opnieuw, met de nieuwe stand.
  global.addEventListener('instellen', () => {
    if (open && !open.plek) void laadStekkers().then(() => tekenNa(true));
  });
  // Vooraf ophalen of het huis een apparaat kent: dan staat het potlood er meteen, en tekent het blad niet nog eens.
  global.addEventListener('load', () => void global.instellen?.laad());

  global.hand = { witgoedKnop, zelfStarten, laad, laadNu, nuHtml, klaarTaken, openen, inPlek, openWitgoed, openStekker, openVrij, verfris, vrijOpen: () => open?.vrijId ?? null, laadStekkers, stekker: stekkerVan, stekkerZin, bij, data: () => data, nuZin, sluit: () => { open = null; teken(); } };
})(window);
