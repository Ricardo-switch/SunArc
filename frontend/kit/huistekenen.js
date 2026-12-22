/*
 * SunArc: je huis tekenen (schets, 11 november 2026).
 *
 * Opnieuw ontworpen na Je huis 0.158-0.162 (besluit 288, teruggedraaid in
 * 0.163.0). Wat er anders is:
 *
 * - Een etage is ruitjespapier van 10 cm. Elk ruitje hoort bij één ruimte of
 *   ligt buiten. Er is dus nooit een gat of een overlap, en een ruimte mag elke
 *   rechte vorm hebben (een L, een U). De oude boom van lijnen is weg: een muur
 *   schuiven verandert alleen de twee ruimtes ernaast.
 * - Eén manier van tekenen: trek een vak met je vinger (een nieuwe ruimte), pak
 *   een muur om hem te schuiven, tik iets aan om te zeggen wat het is.
 * - Alles gaat via één luisteraar op de tekening zelf, die de vinger vasthoudt
 *   (`setPointerCapture`, `touch-action: none`). Wat je raakt rekent de motor
 *   uit de meters, niet uit het element onder je vinger. Tijdens het slepen
 *   blijft de tekening staan; er wordt niets bewaard tot je loslaat.
 * - Een apparaat hoeft geen plek: zonder plek kiest de tekening er een die bij
 *   de soort past (airco aan de achterwand, screen aan de gevel, lamp in het
 *   midden). Verplaatsen kan, en bij een muur klikt het vast.
 *
 * Gebruik: huistekenen.maak(svg, huis, opties) geeft de tekenaar;
 * huistekenen.paneel(el, tekenaar) en huistekenen.stapel(el, tekenaar) vullen
 * het blad ernaast en de etages. De assen: x naar rechts langs de voorgevel,
 * y van de straat naar achter, in ruitjes.
 *
 * Sinds besluit 308 (stap 1) staat de motor in frontend/kit: de app (Je huis)
 * en de schetsen in design/app2 gebruiken hetzelfde bestand. De teksten staan
 * in teksten.nl.js en teksten.en.js onder `ht.`. Bewaren gaat in de app via
 * `opties.opslaan` (de dienst), in de schets via `opties.bewaar` (de browser);
 * `opties.tekening` is wat er al bewaard was, in meters (`t.uitvoer()`).
 */
(function (global) {
  'use strict';
  // De vaste waarden en losse rekenfuncties staan in kit/huistekenen-vloer.js (opgesplitst op 22 november 2026).
  const { vrijeStukken, soortUitNaam, GEBOUW_OP_ERF, HUIS_OP_ERF, hoortBinnen, CEL, BUITEN, MARGE, FONT, esc, T, nl, klem, TINT, SOORT_TINT, APP_KLEUR, nieuweVloer, vulRecht, smalBijVak, kopie, zoneStukken, ordenen, randen, isMuur, isOpen, samenMet, zetOpen, OPENING_BREED, OPENING_SOORTEN, richtingVan, openingMuur, openingBinnen, TRAP_RICHTING, muurDelen, maten, matenBewaard, afdruk, onthoud, omtrek, muurRuimte, muurNaar, indelingen, vloerUitIndeling, inpakken, uitpakken, m1, vloerNaarMeters, vloerUitMeters, klein } = global.htVloer;
  // Uit kit/huistekenen-blad.js (opgesplitst op 22 november 2026).
  const { paneel, stapel, strook, uitleg } = global.htBlad;

  /* ================================================================ de tekenaar */

  /**
   * huis: { maat: {breed, diep}, etages: [{id, naam, kort, blokken: [{id, soort, naam, u, v, b, d}]}] van boven naar beneden,
   *         kamers: [{id, naam, soort, etage}], apparaten: [{id, naam, soort, kamer, ha}], verborgen: hoeveel apparaten verborgen zijn,
   *         begin: { etage: [boom per blok] } }
   */
  function maak(svg, huis, opties = {}) {
    const kamers = Object.fromEntries(huis.kamers.map((k) => [k.id, k]));
    /** Deuren, ramen, screens aan een raam en een trap met een richting (schets, nog niet in de dienst). */
    const metOpeningen = !!opties.openingen;
    const st = {
      stand: opties.stand ?? 'kamers',
      etage: opties.etage ?? huis.etages[huis.etages.length - 1].id,
      vloeren: {},
      apparaten: JSON.parse(JSON.stringify(huis.apparaten)),
      kies: null,
      /** Stap 3 (17 november 2026): een blad van de indeling, zolang er niets gekozen is: etage, buiten of verborgen. */
      blad: null,
      wapen: null,
      zoom: null,
      terug: [],
      vooruit: [],
      bewaard: true,
      bron: huis.bronnen ? (huis.bron ?? Object.keys(huis.bronnen)[0]) : null,
      // Of de wissel naar Zelf tekenen een kopie van de kaartvorm is (stap 5).
      kopie: false,
      leeg: false,
      hoek: -58, // zoals Thuis (23 november 2026)
      dicht: false,
    };
    /** De gebouwen van de gekozen bron: beneden allemaal, erboven alleen het hoofdhuis. */
    /** De gebouwen van de kaart eromheen (bij Vorm, om aan te wijzen), en de gebouwen naast het hoofdhuis. */
    const omgeving = () => huis.bronnen?.[st.bron]?.omgeving ?? [];
    const bijBlokken = () => (huis.bronnen?.[st.bron]?.blokken ?? []).filter((b) => b.soort !== 'hoofdhuis');
    const binnen = (pp, x, y) => {
      let erin = false;
      for (let i = 0, j = pp.length - 1; i < pp.length; j = i++) {
        const [xi, yi] = pp[i];
        const [xj, yj] = pp[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) erin = !erin;
      }
      return erin;
    };
    /** Wat er bij Vorm onder de vinger ligt: een gebouw dat erbij hoort (niet het hoofdhuis), of een grijs gebouw van de kaart. */
    const gebouwOp = (cx, cy) => {
      const [x, y] = [(cx - MARGE) * CEL, (cy - MARGE) * CEL];
      // Het afdak voor het huis (ronde 2): een eigen stuk om aan te tikken, op de begane grond.
      const af = st.etage === benedenId() ? afdakVak() : null;
      if (af && x >= af.u0 && x <= af.u1 && y >= af.v0 && y <= af.v1) return { soort: 'afdak' };
      // Liggen twee gebouwen over elkaar (een zelf getekende garage op een uitbouw van de kaart), dan wint het kleinste:
      // anders was het kleine niet meer aan te tikken.
      const b = bijBlokken()
        .filter((q) => x >= q.u && x <= q.u + q.b && y >= q.v && y <= q.v + q.d)
        .sort((p, q) => p.b * p.d - q.b * q.d)[0];
      if (b) return { soort: 'blok', id: b.id };
      const o = omgeving().find((q) => binnen(q.punten, x, y));
      return o ? { soort: 'omgeving', i: o.i } : null;
    };
    /*
     * Buiten (19 november 2026): wat los in de tuin staat (een tuinhuis, een
     * carport, iets anders, en de garage als die niet binnen hoort) ligt op het
     * erf en niet meer op de begane grond. Het huis ligt op het erf als één vast vak.
     */
    const losBuiten = (x) => !hoortBinnen(x, huis.garageBinnen);
    /*
     * Bij Vorm op de begane grond (Ricardo, 20 november 2026: "zodra ik de
     * garage of schuur toewijs verdwijnen ze"): wat op het erf staat, blijft
     * te zien met zijn naam en "bij Buiten"; een tik brengt je daarheen.
     */
    const opErfBlokken = () => (etageVan(st.etage)?.buiten || !huis.etages.some((e) => e.buiten) ? [] : bijBlokken().filter((x) => losBuiten(x)));
    /** Een schuur, fietsenhok of tuinhuis die bij Erf getekend is (een vak met die naam): bij Vorm ook te zien, als rechthoek in ruitjes. */
    const erfSchuren = () => {
      const e = huis.etages.find((x) => x.buiten);
      const v = e && !etageVan(st.etage)?.buiten ? st.vloeren[e.id] : null;
      if (!v) return [];
      const m = maten(v);
      // Niet waar al een gebouw van de kaart staat: dat heeft zijn eigen rand.
      const blokken = bijBlokken().map((q) => maatVan(q)).map((q) => [MARGE + q.u / CEL, MARGE + q.v / CEL, MARGE + (q.u + q.b) / CEL, MARGE + (q.v + q.d) / CEL]);
      const opBlok = (x) => blokken.some(([a0, b0, a1, b1]) => x.x0 < a1 && x.x1 > a0 && x.y0 < b1 && x.y1 > b0);
      return Object.entries(v.ruimtes)
        .filter(([id, r]) => m[id] && !opBlok(m[id]) && !vastId(v, Number(id)) && /schuur|fietsenhok|tuinhuis|kas\b|garage|carport|shed|greenhouse/i.test(String(naamVan(r) ?? '')))
        .map(([id, r]) => ({ x0: m[id].x0, y0: m[id].y0, x1: m[id].x1, y1: m[id].y1, naam: naamVan(r) }));
    };
    const zetBlokken = () => {
      const b = huis.bronnen?.[st.bron];
      if (!b) return;
      // De begane grond (`huis.beneden`, anders de onderste) krijgt alle gebouwen; een kelder en de etages erboven alleen het hoofdhuis.
      const beneden = huis.beneden ?? huis.etages.filter((e) => !e.buiten).at(-1)?.id;
      const metErf = huis.etages.some((e) => e.buiten);
      // Een vleugel (zo hoog als het huis) loopt door op de etages erboven.
      const erboven = new Set(boven(beneden).map((e) => e.id));
      huis.etages.forEach((e) => (e.blokken = e.buiten ? [...(huis.erf ? [huis.erf] : []), ...b.blokken] : b.blokken.filter((x) => x.soort === 'hoofdhuis' || (x.vleugel && erboven.has(e.id)) || (e.id === beneden && !(metErf && losBuiten(x))))));
      // Het afdak hoort alleen bij de begane grond (Ricardo, 20 november 2026): de etages erboven lopen zoveel minder ver.
      for (const e of boven(beneden)) e.blokken = e.blokken.map((x) => (x.soort === 'hoofdhuis' && x.afdak ? zonderAfdak(x) : x));
    };
    const rond = (n) => Math.round(n * 10) / 10;
    /** De etages boven de begane grond (niet buiten, niet een kelder eronder). */
    const boven = (beneden) => {
      const binnen = huis.etages.filter((e) => !e.buiten);
      const ib = binnen.findIndex((e) => e.id === beneden);
      return ib > 0 ? binnen.slice(0, ib) : [];
    };
    /** Het hoofdhuis zonder de strook van het afdak, voor de etages erboven. */
    const zonderAfdak = (x) => {
      const a = x.afdak;
      const { afdak: _a, ...rest } = x;
      return a.kant === 'voor' ? { ...rest, v: rond(x.v + a.diep), d: rond(x.d - a.diep) } : { ...rest, d: rond(x.d - a.diep) };
    };
    /**
     * Wat op een etage boven het afdak getekend stond in de strook van het afdak, gaat de strook uit
     * (20 november 2026): de vakken worden korter (of vallen weg), een deur of raam in de gevel gaat
     * mee naar de nieuwe gevel, een apparaat schuift net naar binnen. In meters, zoals bewaard.
     */
    const afdakUitBoven = (bewaarde) => {
      const h = (huis.bronnen?.[st.bron]?.blokken ?? []).find((x) => x.soort === 'hoofdhuis' && x.afdak);
      if (!h || !bewaarde) return;
      const beneden = huis.beneden ?? huis.etages.filter((e) => !e.buiten).at(-1)?.id;
      const voor = h.afdak.kant === 'voor';
      const [s0, s1] = voor ? [h.v, rond(h.v + h.afdak.diep)] : [rond(h.v + h.d - h.afdak.diep), h.v + h.d];
      const rand = voor ? s1 : s0;
      for (const e of boven(beneden)) {
        const lijst = bewaarde.tekening?.[e.id];
        if (lijst) {
          bewaarde.tekening[e.id] = lijst.map((r) => ({
            ...r,
            vakken: (r.vakken ?? []).flatMap(([x, y, b, d]) => {
              const [y0, y1] = voor ? [Math.max(y, s1), y + d] : [y, Math.min(y + d, s0)];
              return y1 - y0 < 0.05 ? [] : [[x, rond(y0), b, rond(y1 - y0)]];
            }),
          }));
        }
        const op = bewaarde.openingen?.[e.id];
        if (op) {
          /*
           * `as: 'v'` ligt op een vaste v (de voor- of achtergevel), met van/tot langs u; `as: 'u'` op een vaste u (een
           * zijgevel), met van/tot langs v. Tot 22 november 2026 stond dat andersom: dan knipte het laden elk raam in de
           * voorgevel bij met de diepte van het afdak, en viel een raam aan de linkerkant (de badkamer van Ricardo) weg.
           */
          bewaarde.openingen[e.id] = op.flatMap((o) => {
            // Een deur of raam in de gevel van het afdak: naar de nieuwe gevel.
            if (o.as === 'v' && o.op >= s0 - 0.05 && o.op <= s1 + 0.05) return [{ ...o, op: rand }];
            // In een zijgevel: alleen het stuk buiten de strook van het afdak blijft.
            if (o.as === 'u') {
              const [van, tot] = voor ? [Math.max(o.van, s1), o.tot] : [o.van, Math.min(o.tot, s0)];
              if (van === o.van && tot === o.tot) return [o];
              return tot - van < 0.3 ? [] : [{ ...o, van: rond(van), tot: rond(tot) }];
            }
            return [o];
          });
        }
        for (const [id, pl] of Object.entries(bewaarde.plekken ?? {})) {
          if (pl?.etage !== e.id || pl.v < s0 || pl.v > s1) continue;
          bewaarde.plekken[id] = { ...pl, v: voor ? rond(s1 + 0.2) : rond(s0 - 0.2) };
        }
      }
    };
    zetBlokken();
    /* ---------- het dak en de dakkapellen (stap 4 punt 3, Je huis › Dak, schets Wand-Huis-Dakkapel) */
    const hoofdBlok = () => (huis.bronnen?.[st.bron]?.blokken ?? []).find((b) => b.soort === 'hoofdhuis') ?? null;
    // kaart: in kit/huistekenen-kaart.js (opgesplitst op 22 november 2026). Wat het deel van de tekenaar deelt:
    const ckaart = {};
    Object.defineProperties(ckaart, {
      st: { get: () => st },
      hoofdBlok: { get: () => hoofdBlok },
      huis: { get: () => huis },
      opties: { get: () => opties },
      bijBlokken: { get: () => bijBlokken },
      X: { get: () => X },
      Y: { get: () => Y },
      meld: { get: () => meld },
      rond: { get: () => rond },
      etageVan: { get: () => etageVan },
    });
    const kaartDeel = global.htKaart(ckaart);

    const { overstek, benedenId, afdakVak, afdakGezien, afdakZie, maatVan, blokGrepen, blokMaatBewaar, buurMuren, buurKantVan, buurGrepen, opBuurMuur, dakEtage, dakMaat, vloerHoogte, laagStrook, kapelEtages, kapelRecht, opDezeEtage, kapelBewaar } = kaartDeel;
    const r1 = (n) => Math.round(n * 10) / 10;
    let luisteraars = [];
    const meld = () => luisteraars.forEach((f) => f());

    /* ---------- begin: uit de browser, of de eerste indeling */
    const sleutel = opties.bewaar ?? null;
    const begin = () => {
      for (const e of huis.etages) {
        const boom = huis.begin?.[e.id];
        st.vloeren[e.id] = boom ? vloerUitIndeling(huis.maat, e.blokken, boom) : nieuweVloer(huis.maat, e.blokken);
      }
      st.apparaten = JSON.parse(JSON.stringify(huis.apparaten));
    };
    begin();
    // Wat er in de dienst bewaard was (besluit 308): per etage de ruimtes in meters, de zonelijnen en de plekken.
    const bewaarde = opties.tekening;
    afdakUitBoven(bewaarde);
    if (bewaarde?.tekening) {
      // Getekend op de bron van nu: de buitenmuur van de tekening telt. Een andere bron: de ruimtes vallen op de nieuwe vorm.
      const eigen = !bewaarde.tekeningBron || bewaarde.tekeningBron === st.bron;
      for (const e of huis.etages) if (bewaarde.tekening[e.id]?.length) st.vloeren[e.id] = vloerUitMeters(huis.maat, e.blokken, bewaarde.tekening[e.id], bewaarde.zones, eigen);
    }
    if (bewaarde?.plekken) {
      for (const a of st.apparaten) {
        const p = bewaarde.plekken[a.id];
        if (p && st.vloeren[p.etage]) a.plek = { etage: p.etage, x: MARGE + p.u / CEL, y: MARGE + p.v / CEL };
      }
    }
    // De deuren en ramen (0.187.0): u is x, v is y; en welk screen voor welk raam hangt.
    const celVan = (meter) => MARGE + Math.round(meter / CEL);
    if (bewaarde?.openingen) {
      for (const [etage, lijst] of Object.entries(bewaarde.openingen)) {
        if (!st.vloeren[etage]) continue;
        st.vloeren[etage].openingen = lijst.map((o) => ({ id: o.id, soort: o.soort, as: o.as === 'u' ? 'x' : 'y', op: celVan(o.op), van: celVan(o.van), tot: celVan(o.tot), ...richtingVan(o) }));
      }
    }
    if (bewaarde?.ramen) for (const a of st.apparaten) if (bewaarde.ramen[a.id] && a.plek) a.raam = bewaarde.ramen[a.id];
    /*
     * Zolang er niets getekend is, staat er alleen het begin: de delen van het huis en het erf zoals de kaart ze geeft.
     * Dat gaat niet als tekening naar de dienst, anders lijkt het getekend en past het later niet meer op een andere kaart.
     * `beginBewaard`: er was al een tekening, of de bewoner zei dat het begin klopt.
     */
    let beginBewaard = Object.values(bewaarde?.tekening ?? {}).some((x) => x.length > 0);
    let beginVan = '';
    const vloerenKort = () => JSON.stringify(Object.entries(st.vloeren).map(([e, v]) => [e, vloerNaarMeters(v).map((r) => JSON.stringify(r)).sort(), v.zones ?? {}, (v.openingen ?? []).length]));
    const onthoudBegin = () => {
      beginVan = vloerenKort();
    };
    const nogBegin = () => !beginBewaard && beginVan === vloerenKort();
    /** De hele tekening in meters, zoals de dienst hem bewaart. */
    const uitvoer = () => {
      const leegBegin = nogBegin();
      const tekening = {};
      const zones = {};
      for (const [etage, v] of Object.entries(st.vloeren)) {
        if (!leegBegin) tekening[etage] = vloerNaarMeters(v);
        for (const [kamer, z] of Object.entries(v.zones ?? {})) zones[kamer] = { as: z.as === 'x' ? 'u' : 'v', op: m1(z.op - MARGE) };
      }
      const plekken = {};
      // Per apparaat de kamer waar het staat (stap 3); wat nog geen kamer heeft, ontbreekt.
      const apparaten = {};
      // De soort van elke lamp (besluit 373, sinds besluit 376 ook een losse lamp); null is nog niet gekozen.
      const lampen = {};
      for (const a of st.apparaten) {
        if (a.plek) plekken[a.id] = { etage: a.plek.etage, u: Math.round((a.plek.x - MARGE) * 10) / 100, v: Math.round((a.plek.y - MARGE) * 10) / 100 };
        if (a.kamer) apparaten[a.id] = a.kamer;
        if (isLamp(a)) lampen[a.id] = a.lamp ?? null;
      }
      // De deuren en ramen (0.187.0), in meters; en per screen het raam waar het voor hangt.
      const openingen = {};
      for (const [etage, v] of Object.entries(st.vloeren)) {
        const lijst = (v.openingen ?? []).filter((o) => openingMuur(v, o));
        if (lijst.length) openingen[etage] = lijst.map((o) => ({ id: o.id, soort: o.soort, as: o.as === 'x' ? 'u' : 'v', op: m1(o.op - MARGE), van: m1(o.van - MARGE), tot: m1(o.tot - MARGE), ...richtingVan(o) }));
      }
      const ramen = {};
      for (const a of st.apparaten) if (a.raam && a.plek) ramen[a.id] = a.raam;
      // Stap 4: op welke bron dit getekend is; een andere dan bij Daken en panelen zet die daar ook.
      return { tekening, ...(leegBegin ? { begin: true } : {}), zones, plekken, apparaten, ...(Object.keys(lampen).length ? { lampen } : {}), vliering: st.apparaten.filter((a) => a.vliering).map((a) => a.id), apart: st.apparaten.filter((a) => a.apart && a.leden?.length).map((a) => a.id), bron: st.bron, ...(st.kopie && st.bron === 'zelf' ? { kopie: true } : {}), ...(st.leeg && st.bron === 'zelf' ? { leeg: true } : {}), ...(metOpeningen ? { openingen, ramen } : {}), ...(st.grens && st.grensEigen && erfEtage() ? { erfGrens: { bron: st.grens.bron, punten: st.grens.punten } } : {}) };
    };
    if (sleutel) {
      try {
        const p = JSON.parse(localStorage.getItem(sleutel) ?? 'null');
        if (p?.vloeren && huis.etages.every((e) => p.vloeren[e.id]?.W === st.vloeren[e.id].W)) {
          for (const e of huis.etages) st.vloeren[e.id] = uitpakken(p.vloeren[e.id]);
          st.apparaten = p.apparaten;
          if (p.bron && huis.bronnen?.[p.bron]) {
            st.bron = p.bron;
            zetBlokken();
          }
        }
      } catch {
        // Zonder opslag begint de schets gewoon opnieuw.
      }
    }
    /**
     * Losse stukjes op het erf (besluit 375): elk stuk dat samenhangt, gaat naar de ruimte op het erf waar het het
     * meest tegenaan ligt (de oprit, de voortuin), nooit naar het huis of een gebouw (`vast`). Zo wordt een strookje
     * geen Wat is dit?, en trekt weghalen de muur van het huis niet recht. Geeft de ruitjes terug die nergens tegenaan
     * liggen.
     */
    function naarErfBuur(vl, cellen, vast) {
      const { W, H, cel } = vl;
      const los = new Set(cellen);
      const gehad = new Set();
      const rest = [];
      const buren = (i) => {
        const x = i % W;
        const y = (i - x) / W;
        return [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1].filter((j) => j >= 0);
      };
      for (const start of cellen) {
        if (gehad.has(start)) continue;
        const stuk = [start];
        gehad.add(start);
        for (let n = 0; n < stuk.length; n++) {
          for (const j of buren(stuk[n])) {
            if (los.has(j) && !gehad.has(j)) {
              gehad.add(j);
              stuk.push(j);
            }
          }
        }
        const tel = new Map();
        for (const i of stuk) {
          for (const j of buren(i)) {
            const c = cel[j];
            if (!los.has(j) && c !== BUITEN && !vast(c)) tel.set(c, (tel.get(c) ?? 0) + 1);
          }
        }
        const best = [...tel.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
        if (best != null) for (const i of stuk) cel[i] = best;
        else rest.push(...stuk);
      }
      return rest;
    }
    /*
     * Het huis op het erf hoort precies het huis te zijn (20 november 2026,
     * Ricardo: het huis was 313 m² op zijn erf, met losse vakken eromheen).
     * Wat binnen het huis valt, wordt het vaste vak; wat daarbuiten nog "huis"
     * heette, wordt weer de tuin. Sinds stap 1 van het nieuwe Je huis gebeurt
     * dat niet meer vanzelf: past het niet, dan vraagt de pagina het eerst, en
     * Buiten begint nooit meer vanzelf opnieuw. `kijken`: alleen zeggen of er
     * iets zou veranderen.
     */
    /** Een blok min zijn dakrand (besluit 400): per kant zoveel meter korter. */
    const zonderDakRand = (b) => {
      const r = b.dakRand;
      if (!r) return b;
      const [l, re, vo, a] = [r.links ?? 0, r.rechts ?? 0, r.voor ?? 0, r.achter ?? 0];
      return { ...b, u: b.u + l, v: b.v + vo, b: Math.max(1, b.b - l - re), d: Math.max(1, b.d - vo - a) };
    };
    const herstelErf = (kijken = false) => {
      const vast = opties.vast ?? [];
      if (!vast.length) return false;
      let veranderd = false;
      for (const e of huis.etages) {
        const vl = e.buiten ? st.vloeren[e.id] : null;
        if (!vl) continue;
        /*
         * Het huis (het eerste vaste vak) is alles wat binnen hoort; elke garage, schuur of carport die buiten hoort,
         * is precies zijn eigen gebouw (`@gebouw:<id>`).
         */
        const doelen = [
          // Het hoofdhuis zonder het stuk dak dat de bewoner korter maakte (besluit 400): daar is ook geen huis.
          { kamer: vast[0], blokken: (e.blokken ?? []).filter((b) => b.soort !== 'erf' && hoortBinnen(b, huis.garageBinnen)).map(zonderDakRand) },
          ...vast.slice(1).filter((k) => k.startsWith(GEBOUW_OP_ERF)).map((k) => ({ kamer: k, blokken: (e.blokken ?? []).filter((b) => b.id === k.slice(GEBOUW_OP_ERF.length)) })),
        ].filter((x) => x.blokken.length);
        if (!doelen.length) continue;
        const celVan = (m) => MARGE + Math.round(m / CEL);
        const doel = new Uint8Array(vl.cel.length);
        // Overlapt een gebouw het huis (een uitbouw over de garage heen), dan hoort dat stuk bij het huis.
        doelen.forEach((x, n) => {
          for (const b of x.blokken) for (let y = celVan(b.v); y < celVan(b.v + b.d); y++) for (let q = celVan(b.u); q < celVan(b.u + b.b); q++) if (q >= 0 && y >= 0 && q < vl.W && y < vl.H && !doel[y * vl.W + q]) doel[y * vl.W + q] = n + 1;
        });
        const ids = doelen.map((x) => Number(Object.entries(vl.ruimtes).find(([, r]) => r.kamer === x.kamer)?.[0]) || 0);
        const vanVast = (c) => c > 0 && ids.includes(c);
        if (kijken) {
          for (let i = 0; i < vl.cel.length; i++) if (doel[i] ? !ids[doel[i] - 1] || vl.cel[i] !== ids[doel[i] - 1] : vanVast(vl.cel[i])) return true;
          continue;
        }
        const { kamer: tuinKamer = null, naam: tuinNaam = null } = huis.begin?.[e.id]?.erf ?? {};
        let tid = Number(Object.entries(vl.ruimtes).find(([, r]) => (tuinKamer ? r.kamer === tuinKamer : tuinNaam && r.naam === tuinNaam))?.[0]) || 0;
        const vrij = [];
        for (let i = 0; i < vl.cel.length; i++) {
          if (doel[i]) {
            const n = doel[i] - 1;
            if (!ids[n]) {
              ids[n] = vl.volg++;
              vl.ruimtes[ids[n]] = { kamer: doelen[n].kamer };
            }
            if (vl.cel[i] !== ids[n]) {
              vl.cel[i] = ids[n];
              veranderd = true;
            }
          } else if (vanVast(vl.cel[i])) vrij.push(i);
        }
        // Wat niet meer bij het huis of een gebouw hoort: naar de buur op het erf, anders de tuin.
        for (const i of naarErfBuur(vl, vrij, vanVast)) {
          if (!tid) {
            tid = vl.volg++;
            vl.ruimtes[tid] = tuinKamer ? { kamer: tuinKamer } : tuinNaam ? { naam: tuinNaam } : {};
          }
          vl.cel[i] = tid;
        }
        if (vrij.length) veranderd = true;
        if (veranderd) ordenen(vl);
      }
      return veranderd;
    };
    /*
     * Een garage, schuur of carport die buiten hoort, is een vast vak met de naam van het gebouw. Lag er al een vak
     * zonder naam helemaal op het gebouw, of een vak met de naam van het gebouw dat er voor minstens de helft op ligt,
     * dan wordt dat het vaste vak. Een vast vak van een gebouw dat er niet meer is of nu binnen hoort, wordt een gewoon
     * vak zonder naam. Er gaat niets weg.
     */
    const neemGebouwenOver = () => {
      const vast = new Set((opties.vast ?? []).filter((k) => k.startsWith(GEBOUW_OP_ERF)));
      for (const e of huis.etages) {
        const vl = e.buiten ? st.vloeren[e.id] : null;
        if (!vl) continue;
        for (const r of Object.values(vl.ruimtes)) if (r.kamer?.startsWith(GEBOUW_OP_ERF) && !vast.has(r.kamer)) delete r.kamer;
        const celVan = (m) => MARGE + Math.round(m / CEL);
        for (const k of vast) {
          if (Object.values(vl.ruimtes).some((r) => r.kamer === k)) continue;
          const b = (e.blokken ?? []).find((x) => x.id === k.slice(GEBOUW_OP_ERF.length));
          if (!b) continue;
          const [x0, y0, x1, y1] = [celVan(b.u), celVan(b.v), celVan(b.u + b.b), celVan(b.v + b.d)];
          const naam = (kamers[k]?.naam ?? '').toLowerCase();
          // Per vak: hoeveel ruitjes er zijn, hoeveel op het gebouw, en hoeveel op het gebouw met 20 cm speling.
          const tel = {};
          for (let i = 0; i < vl.cel.length; i++) {
            const c = vl.cel[i];
            if (c <= 0) continue;
            const q = i % vl.W;
            const y = Math.floor(i / vl.W);
            const n = (tel[c] ??= { alles: 0, op: 0, bijna: 0 });
            n.alles++;
            if (q >= x0 && q < x1 && y >= y0 && y < y1) n.op++;
            if (q >= x0 - 2 && q < x1 + 2 && y >= y0 - 2 && y < y1 + 2) n.bijna++;
          }
          const kandidaat = Object.entries(tel)
            .filter(([c, n]) => {
              const r = vl.ruimtes[c];
              if (!r || r.kamer || !n.op) return false;
              return r.naam ? r.naam.toLowerCase() === naam && n.op * 2 >= n.alles : n.bijna === n.alles;
            })
            .sort((p, q) => q[1].op - p[1].op)[0];
          if (kandidaat) vl.ruimtes[kandidaat[0]] = { kamer: k };
        }
      }
    };
    neemGebouwenOver();
    // Past het huis op het erf niet meer bij de vorm, dan komt er een vraag; er verandert niets vanzelf.
    st.erfMis = herstelErf(true);
    /*
     * De deurbel bij de voordeur (20 november 2026, stap 4 punt 3): heeft de
     * camera van de deurbel nog geen plek en is er een voordeur, dan staat hij
     * buiten naast de voordeur, 30 cm van de muur. Daarna sleep je hem waarheen
     * je wilt. Op het erf als dat er is (dezelfde maat), anders op de etage van de deur.
     */
    function deurbelBijVoordeur() {
      const bel = st.apparaten.find((a) => !a.plek && a.soort === 'camera' && (a.deurbel || /deurbel|doorbell/i.test(`${a.id} ${a.naam ?? ''}`)));
      if (!bel) return false;
      for (const e of huis.etages) {
        const vl = st.vloeren[e.id];
        const o = e.buiten ? null : (vl?.openingen ?? []).find((x) => x.soort === 'voordeur');
        if (!o) continue;
        const cel = (x, y) => (x < 0 || y < 0 || x >= vl.W || y >= vl.H ? BUITEN : vl.cel[y * vl.W + x]);
        const mid = Math.floor((o.van + o.tot) / 2);
        // Een muur langs x ligt tussen rij op-1 en op; buiten is de kant zonder ruimte.
        const naarBuiten = o.as === 'x' ? (cel(mid, o.op) === BUITEN ? 1 : -1) : cel(o.op, mid) === BUITEN ? 1 : -1;
        const opMuur = o.op + (naarBuiten > 0 ? 3 : -3);
        const langs = o.tot + 2;
        const erf = huis.etages.find((x) => x.buiten);
        bel.plek = o.as === 'x' ? { etage: erf?.id ?? e.id, x: langs, y: opMuur } : { etage: erf?.id ?? e.id, x: opMuur, y: langs };
        return true;
      }
      return false;
    }
    const belGezet = deurbelBijVoordeur();
    let bewaarTimer = null;
    /** In de app: elke keer de laatste stand naar de dienst, één tegelijk; onder de vinger gebeurt er niets. */
    let bezigMet = null;
    let nogEens = false;
    const naarDienst = () => {
      if (bezigMet) {
        nogEens = true;
        return;
      }
      bezigMet = Promise.resolve()
        .then(() => opties.opslaan(uitvoer()))
        .then(
          () => {
            st.fout = null;
          },
          (e) => {
            st.fout = e?.message ?? String(e);
          },
        )
        .finally(() => {
          bezigMet = null;
          if (nogEens) {
            nogEens = false;
            naarDienst();
            return;
          }
          // Wacht er alweer een verandering, dan is nog niet alles bewaard.
          st.bewaard = !st.fout && bewaarTimer === null;
          meld();
        });
    };
    const bewaar = () => {
      st.bewaard = false;
      clearTimeout(bewaarTimer);
      bewaarTimer = setTimeout(() => {
        bewaarTimer = null;
        if (opties.opslaan) return naarDienst();
        if (sleutel) {
          try {
            localStorage.setItem(sleutel, JSON.stringify({ vloeren: Object.fromEntries(Object.entries(st.vloeren).map(([id, v]) => [id, inpakken(v)])), apparaten: st.apparaten, bron: st.bron }));
          } catch {
            // Dan blijft het bij deze keer.
          }
        }
        st.bewaard = true;
        meld();
      }, opties.wacht ?? 700);
    };

    const vloer = () => st.vloeren[st.etage];
    const etageVan = (id) => huis.etages.find((e) => e.id === id);
    if (belGezet && opties.opslaan) setTimeout(() => bewaar(), 0);
    // De etage eronder; buiten (het erf) ligt onder geen enkele etage.
    const onder = () => {
      const lijst = huis.etages.filter((e) => !e.buiten);
      const i = lijst.findIndex((e) => e.id === st.etage);
      return i >= 0 && i < lijst.length - 1 ? lijst[i + 1] : null;
    };
    const naamVan = (r) => (r?.kamer ? kamers[r.kamer]?.naam : r?.naam) ?? null;
    /** Een vast vak (19 november 2026): het huis op het erf. Geen muur te pakken, er gaat niets in, een tik gaat naar binnen. */
    const vastId = (v, id) => id != null && id !== BUITEN && !!opties.vast?.includes(v.ruimtes[id]?.kamer);
    /** De zonelijnen op een vloer: per kamer de lijn en de stukken die in de ruimte liggen. */
    const zonesOp = (v) => {
      const uit = [];
      for (const [kamer, z] of Object.entries(v.zones ?? {})) {
        const id = Number(Object.entries(v.ruimtes).find(([, r]) => r.kamer === kamer)?.[0]);
        if (!id) continue;
        const stukken = zoneStukken(v, id, z.as, z.op);
        if (stukken.length) uit.push({ kamer, id, z, stukken, namen: kamers[kamer]?.zones ?? [] });
      }
      return uit;
    };
    /*
     * De soort van een ruimte. Een eigen naam zonder soort, of met de berging die een vrije naam vroeger altijd kreeg:
     * de soort uit de naam (een Badkamer of Logeerkamer is geen berging, en Thuis tekende die muur dan dicht).
     */
    const soortVan = (r) => (r?.kamer ? kamers[r.kamer]?.soort : r?.naam && r.naam === T('huis.buiten.tuin') ? 'tuin' : r?.naam && (!r.soort || r.soort === 'berging') ? soortUitNaam(r.naam) ?? r.soort : r?.soort) ?? null;

    /* ---------- terug en vooruit */
    // Telt elke verandering; zo weet wat duur is om te tellen (wat buiten de erfgrens ligt) wanneer opnieuw.
    let versie = 0;
    const foto = () => ({ vloeren: Object.fromEntries(Object.entries(st.vloeren).map(([id, v]) => [id, kopie(v)])), apparaten: JSON.parse(JSON.stringify(st.apparaten)), etage: st.etage, bron: st.bron, begin: beginVan, grens: st.grens ? { bron: st.grens.bron, punten: st.grens.punten.map((q) => [q[0], q[1]]) } : null, grensEigen: st.grensEigen });
    const zetFoto = (f) => {
      st.bron = f.bron;
      zetBlokken();
      st.vloeren = f.vloeren;
      if (f.begin) beginVan = f.begin;
      st.apparaten = f.apparaten;
      st.etage = f.etage;
      st.kies = null;
      versie++;
      if ('grens' in f) {
        st.grens = f.grens;
        st.grensEigen = f.grensEigen;
        st.grensNu = null;
      }
    };
    /*
     * De stappen over het laden van de pagina heen: noem je een vak Garage, dan laadt Je huis opnieuw, en was Stap terug
     * leeg. Alleen op hetzelfde papier (even groot, en het huis op dezelfde plek), anders vallen ze ergens anders.
     */
    const papier = () => JSON.stringify([huis.maat, huis.etages.map((e) => e.id), opties.nul ?? null]);
    const stappen = () => {
      const pak = (f) => ({ ...f, vloeren: Object.fromEntries(Object.entries(f.vloeren).map(([e, v]) => [e, inpakken(v)])) });
      return { papier: papier(), terug: st.terug.slice(-12).map(pak) };
    };
    const zetStappen = (x) => {
      if (x?.papier !== papier() || !Array.isArray(x.terug)) return;
      st.terug = x.terug.map((f) => ({ ...f, vloeren: Object.fromEntries(Object.entries(f.vloeren).map(([e, v]) => [e, uitpakken(v)])) }));
      meld();
    };
    /** Vóór elke verandering: de stand onthouden. */
    const stap = (f = foto()) => {
      st.terug.push(f);
      if (st.terug.length > 40) st.terug.shift();
      st.vooruit = [];
    };
    const klaar = () => {
      versie++;
      bewaar();
      teken();
      meld();
    };

    /*
     * ---------- de erfgrens (stap 7, schets G)
     * Een eigen lijn om het erf, los van de delen erbinnen. Wat binnen de grens nog leeg is, wordt tuin; de tuin
     * buiten de grens valt weg. Wat je zelf buiten de grens tekende, blijft staan (grijs) tot je kiest: de grens
     * eromheen leggen, of het weghalen.
     */
    const EG = global.erfGrens;
    const erfEtage = () => huis.etages.find((e) => e.buiten) ?? null;
    /** Het midden van ruitje x, y in meters op het papier. */
    const celMidden = (x, y) => [(x - MARGE + 0.5) * CEL, (y - MARGE + 0.5) * CEL];
    /** De ruimte die de tuin is op het erf: die met de tuin uit Home Assistant, anders die van de erf-rechthoek. */
    const tuinId = (vl, e) => {
      const { kamer = null, naam = null } = huis.begin?.[e.id]?.erf ?? {};
      const ids = Object.entries(vl.ruimtes);
      return Number((kamer ? ids.find(([, r]) => r.kamer === kamer) : naam ? ids.find(([, r]) => r.naam === naam) : null)?.[0] ?? ids.find(([, r]) => r.blok === 'erf' && !r.kamer && !r.naam)?.[0]) || 0;
    };
    /** Leeg binnen de grens wordt tuin, de tuin buiten de grens valt weg. Geeft of er iets veranderde. */
    const grensVul = (punten) => {
      const e = erfEtage();
      const vl = e ? st.vloeren[e.id] : null;
      if (!vl || !EG || !punten) return false;
      const { kamer = null, naam = null } = huis.begin?.[e.id]?.erf ?? {};
      let tid = tuinId(vl, e);
      let veranderd = false;
      const erbij = [];
      for (let y = 0; y < vl.H; y++) {
        for (let x = 0; x < vl.W; x++) {
          const i = y * vl.W + x;
          const c = vl.cel[i];
          if (c !== BUITEN && c !== tid) continue;
          const erin = EG.binnen(punten, celMidden(x, y));
          if (erin && c === BUITEN) erbij.push(i);
          else if (!erin && c === tid && tid) {
            vl.cel[i] = BUITEN;
            veranderd = true;
          }
        }
      }
      // Een strook die erbij komt (een andere grens), hoort bij wat ernaast ligt; alleen los op het erf wordt het tuin.
      for (const i of naarErfBuur(vl, erbij, (c) => vastId(vl, c))) {
        if (!tid) {
          tid = vl.volg++;
          vl.ruimtes[tid] = kamer ? { kamer } : naam ? { naam } : { blok: 'erf' };
        }
        vl.cel[i] = tid;
      }
      if (erbij.length) veranderd = true;
      if (veranderd) ordenen(vl);
      return veranderd;
    };
    /** De grens om alles wat op het erf getekend is. */
    const grensOmTekening = (extra = null) => {
      const e = erfEtage();
      const vl = e ? st.vloeren[e.id] : null;
      if (!vl || !EG) return null;
      const vol = (x, y) => vl.cel[y * vl.W + x] !== BUITEN || (!!extra && EG.binnen(extra, celMidden(x, y)));
      return EG.omtrekVan(vol, vl.W, vl.H, CEL, [-MARGE * CEL, -MARGE * CEL]);
    };
    /*
     * Waar de grens begint: wat bewaard is; anders, als het erf al getekend is, de lijn om die tekening (dan verandert
     * er bij het openen niets); anders de rechthoek van het kadaster of de schatting.
     */
    const grensBegin = () => {
      const g = huis.grens;
      if (!g?.punten?.length || !erfEtage() || !EG) return null;
      if (g.bewaard) return { bron: g.bron, punten: g.punten.map((q) => [q[0], q[1]]) };
      const e = erfEtage();
      if (bewaarde?.tekening?.[e.id]?.length) {
        const om = grensOmTekening();
        if (om) {
          const zelfde = om.length === g.punten.length && om.every((q, i) => Math.abs(q[0] - g.punten[i][0]) < 0.15 && Math.abs(q[1] - g.punten[i][1]) < 0.15);
          return { bron: zelfde ? g.bron : 'eigen', punten: zelfde ? g.punten.map((q) => [q[0], q[1]]) : om };
        }
      }
      return { bron: g.bron, punten: g.punten.map((q) => [q[0], q[1]]) };
    };
    st.grens = grensBegin();
    // Bewaard of door de bewoner veranderd: dan gaat de grens mee naar de dienst.
    st.grensEigen = !!huis.grens?.bewaard;
    // Nog niets getekend op het erf: de tuin volgt meteen de grens (een L-vorm), zonder te bewaren.
    if (st.grens && !bewaarde?.tekening?.[erfEtage()?.id]?.length) grensVul(st.grens.punten);
    onthoudBegin();
    /** Past de grens op het papier? Anders blijft hij waar hij was. */
    const grensPast = (punten) => {
      const e = erfEtage();
      const vl = e ? st.vloeren[e.id] : null;
      if (!vl) return false;
      // Het papier loopt van -MARGE tot W - MARGE ruitjes; een halve meter van de rand af.
      const [u0, v0, u1, v1] = [-MARGE * CEL + 0.5, -MARGE * CEL + 0.5, (vl.W - MARGE) * CEL - 0.5, (vl.H - MARGE) * CEL - 0.5];
      return punten.every(([u, v]) => u >= u0 && v >= v0 && u <= u1 && v <= v1);
    };
    /** Een grens tijdens het slepen op het papier houden: elke hoek binnen de rand. */
    const grensKlem = (punten) => {
      const e = erfEtage();
      const vl = e ? st.vloeren[e.id] : null;
      if (!vl || !punten) return punten;
      const [u0, v0, u1, v1] = [-MARGE * CEL + 0.5, -MARGE * CEL + 0.5, (vl.W - MARGE) * CEL - 0.5, (vl.H - MARGE) * CEL - 0.5];
      return punten.map(([u, v]) => [r1(klem(u, u0, u1)), r1(klem(v, v0, v1))]);
    };
    /** De ruitjes van het huis en de gebouwen op het erf (vaste vakken): die blijven altijd binnen de grens. */
    let vastWas = { versie: -1, lijst: [] };
    const vastePunten = () => {
      if (vastWas.versie === versie) return vastWas.lijst;
      const e = erfEtage();
      const vl = e ? st.vloeren[e.id] : null;
      const lijst = [];
      if (vl) for (let y = 0; y < vl.H; y++) for (let x = 0; x < vl.W; x++) if (vastId(vl, vl.cel[y * vl.W + x])) lijst.push(celMidden(x, y));
      vastWas = { versie, lijst };
      return lijst;
    };
    /** Valt er met deze grens iets van het huis of een gebouw buiten? */
    const vastErbuiten = (punten) => vastePunten().some((q) => !EG.binnen(punten, q));
    /** Een nieuwe grens: onthouden voor Stap terug, de tuin erbij of eraf, en bewaren. */
    const zetGrens = (punten, bron = 'eigen', ookOmVast = false) => {
      if (!punten || !EG?.goed(punten) || !grensPast(punten) || (!ookOmVast && vastErbuiten(punten))) return false;
      stap();
      const was = st.grens ? EG.maat(st.grens.punten) : null;
      st.grens = { bron, punten: punten.map((q) => [r1(q[0]), r1(q[1])]) };
      st.grensEigen = true;
      st.grensNu = null;
      grensVul(st.grens.punten);
      // Groter of ergens anders dan het was: het beeld past zich aan, zodat je het hele erf ziet.
      const nu = EG.maat(st.grens.punten);
      if (!was || nu.u < was.u || nu.v < was.v || nu.u + nu.b > was.u + was.b || nu.v + nu.d > was.v + was.d) {
        st.zoom = null;
        st.eigen = null;
        kijkNaar(zoomDoel());
      }
      klaar();
      return true;
    };
    /** Naar de grens van het kadaster, de schatting of een leeg vel: er gaat niets weg. */
    const kiesGrens = (bron) => zetGrens(huis.grenzen?.[bron] ?? null, bron, true);
    /** Wat op het erf (deels) buiten de grens ligt, per ruimte met zijn naam en hoeveel m² erbuiten. */
    let buitenWas = { sleutel: '', lijst: [] };
    const buitenDeGrens = () => {
      const e = erfEtage();
      const vl = e ? st.vloeren[e.id] : null;
      if (!vl || !st.grens || !EG) return [];
      const sleutel = `${versie}|${JSON.stringify(st.grens.punten)}`;
      if (buitenWas.sleutel === sleutel) return buitenWas.lijst;
      const tel = {};
      for (let y = 0; y < vl.H; y++) {
        for (let x = 0; x < vl.W; x++) {
          const c = vl.cel[y * vl.W + x];
          if (c === BUITEN || EG.binnen(st.grens.punten, celMidden(x, y))) continue;
          tel[c] = (tel[c] ?? 0) + 1;
        }
      }
      const lijst = Object.entries(tel)
        .map(([id, n]) => ({ id: Number(id), naam: naamVan(vl.ruimtes[id]) ?? null, vast: vastId(vl, Number(id)), m2: Math.round(n * CEL * CEL) }))
        .filter((x) => x.m2 > 0)
        .sort((a, b) => b.m2 - a.m2);
      buitenWas = { sleutel, lijst };
      return lijst;
    };
    /** De grens om alles wat er nu staat, ook wat erbuiten lag. */
    const grensEromheen = () => zetGrens(grensOmTekening(st.grens?.punten ?? null));
    /** Wat buiten de grens ligt weghalen; een vast vak (het huis, een gebouw) blijft. */
    const haalBuitenWeg = () => {
      const e = erfEtage();
      const vl = e ? st.vloeren[e.id] : null;
      if (!vl || !st.grens) return;
      stap();
      for (let y = 0; y < vl.H; y++) {
        for (let x = 0; x < vl.W; x++) {
          const i = y * vl.W + x;
          const c = vl.cel[i];
          if (c === BUITEN || vastId(vl, c) || EG.binnen(st.grens.punten, celMidden(x, y))) continue;
          vl.cel[i] = BUITEN;
        }
      }
      ordenen(vl);
      st.kies = null;
      klaar();
    };
    /** De stippen op de grens bij het erf: elke hoek, en midden op elke rand die lang genoeg is. */
    const erfGrepen = () => {
      const e = erfEtage();
      if (!e || st.etage !== e.id || st.stand !== 'kamers' || !st.grens || !EG) return [];
      const p = st.grensNu ?? st.grens.punten;
      const uit = p.map(([u, v], i) => ({ soort: 'hoek', i, px: X(MARGE + u / CEL), py: Y(MARGE + v / CEL) }));
      for (const r of EG.randen(p)) {
        const [ax, ay] = [X(MARGE + r.a[0] / CEL), Y(MARGE + r.a[1] / CEL)];
        const [bx, by] = [X(MARGE + r.b[0] / CEL), Y(MARGE + r.b[1] / CEL)];
        if (Math.hypot(bx - ax, by - ay) >= 70) uit.push({ soort: 'rand', i: r.i, liggend: r.liggend, px: (ax + bx) / 2, py: (ay + by) / 2 });
      }
      return uit;
    };
    /** Ligt het punt (in px) op de grens? Dan de rand. */
    const grensRandBij = (px, py, afstand) => {
      if (!st.grens || !EG) return null;
      for (const r of EG.randen(st.grens.punten)) {
        const [ax, ay] = [X(MARGE + r.a[0] / CEL), Y(MARGE + r.a[1] / CEL)];
        const [bx, by] = [X(MARGE + r.b[0] / CEL), Y(MARGE + r.b[1] / CEL)];
        const langs = r.liggend ? px >= Math.min(ax, bx) && px <= Math.max(ax, bx) : py >= Math.min(ay, by) && py <= Math.max(ay, by);
        const dwars = r.liggend ? Math.abs(py - ay) : Math.abs(px - ax);
        if (langs && dwars <= afstand) return { soort: 'rand', i: r.i, liggend: r.liggend };
      }
      return null;
    };
    /** Een rand een getypte lengte geven: de rand na deze schuift mee. */
    const grensRandLengte = (i, lengte) => {
      if (!st.grens || !EG || !(lengte >= 1)) return false;
      const p = st.grens.punten;
      const r = EG.randen(p)[i];
      if (!r) return false;
      const na = (i + 1) % p.length;
      const d = r1(lengte - r.lengte) * (r.liggend ? Math.sign(r.b[0] - r.a[0]) : Math.sign(r.b[1] - r.a[1]));
      return zetGrens(EG.randNaar(p, na, d), 'eigen');
    };

    /* ---------- kijken: van ruitjes naar het scherm */
    let B = 600;
    let Hpx = 500;
    let kijk = null;
    let k = 1;
    let ox = 0;
    let oy = 0;
    let bedekt = 0;
    const heleKijk = () => {
      // Het hele huis, over alle etages: in de app kan er een kelder onder de begane grond liggen, op alleen het hoofdhuis.
      // Buiten (het erf) heeft zijn eigen beeld, en telt binnen niet mee (19 november 2026).
      const opErf = !!etageVan(st.etage)?.buiten;
      const os = huis.etages.filter((e) => !!e.buiten === opErf).map((e) => omtrek(st.vloeren[e.id]));
      const o = { x0: Math.min(...os.map((x) => x.x0)), y0: Math.min(...os.map((x) => x.y0)), x1: Math.max(...os.map((x) => x.x1)), y1: Math.max(...os.map((x) => x.y1)) };
      // Op het erf ook de hele erfgrens (stap 7), ook waar er nog niets getekend is.
      if (opErf && st.grens && EG) {
        const g = EG.maat(st.grens.punten);
        o.x0 = Math.min(o.x0, MARGE + g.u / CEL);
        o.y0 = Math.min(o.y0, MARGE + g.v / CEL);
        o.x1 = Math.max(o.x1, MARGE + (g.u + g.b) / CEL);
        o.y1 = Math.max(o.y1, MARGE + (g.v + g.d) / CEL);
      }
      const rand = st.stand === 'vorm' ? 16 : 7;
      // Een deur die naar buiten draait, valt niet buiten beeld (22 november 2026: de achterdeur van Ricardo viel bovenin weg).
      if (!opErf && st.stand !== 'vorm') {
        for (const e of huis.etages.filter((x) => !x.buiten)) {
          for (const g of st.vloeren[e.id]?.openingen ?? []) {
            if (g.soort === 'raam' || g.soort === 'schuifpui') continue;
            const w = (g.tot - g.van) / (g.soort === 'dubbel' ? 2 : 1);
            if (g.as === 'y') {
              o.y0 = Math.min(o.y0, g.op - w);
              o.y1 = Math.max(o.y1, g.op + w);
            } else {
              o.x0 = Math.min(o.x0, g.op - w);
              o.x1 = Math.max(o.x1, g.op + w);
            }
          }
        }
      }
      if (st.stand === 'vorm') {
        const randpunten = [...omgeving().flatMap((q) => q.punten), ...opErfBlokken().flatMap((q) => [[q.u, q.v], [q.u + q.b, q.v + q.d]])];
        for (const [x, y] of randpunten) {
          o.x0 = Math.min(o.x0, MARGE + x / CEL);
          o.x1 = Math.max(o.x1, MARGE + x / CEL);
          o.y0 = Math.min(o.y0, MARGE + y / CEL);
          o.y1 = Math.max(o.y1, MARGE + y / CEL);
        }
      }
      const uit = { x0: o.x0 - rand, y0: o.y0 - rand - 3, x1: o.x1 + rand, y1: o.y1 + rand };
      // Onderaan staat Straat: op een klein scherm lag de erfgrens eroverheen.
      if (opErf) uit.y0 -= 12 / Math.min(B / (uit.x1 - uit.x0), Hpx / (uit.y1 - uit.y0));
      // Ligt er een kaart met een vraag boven in beeld, dan staat het erf eronder.
      if (opErf && bedekt > 0 && bedekt < Hpx * 0.4) uit.y1 += bedekt / Math.min(B / (uit.x1 - uit.x0), (Hpx - bedekt) / (uit.y1 - uit.y0));
      return uit;
    };
    /** Het dak bij Dak: wat lager is dan 1,5 m gestreept (niet onder een dakkapel), de nok, en de dakkapellen met hun grepen. */
    /**
     * Wat de kaarten vinden (ronde 2): het afdak als eigen stuk met zijn naam (Nieuw tot je het zag), op een
     * etage erboven gestreept; de stippen van een gebouw op maat; en tijdens het zoeken een straal rond het huis.
     */
    let afdakPil = null;
    /*
     * De erfgrens bij het erf (stap 7, schets G): een groene stippellijn met stippen op de hoeken en midden op de
     * randen. Wat erbuiten ligt, wordt grijs gearceerd: het blijft staan tot je kiest.
     */
    const grensLaag = () => {
      const e = erfEtage();
      if (!e || st.etage !== e.id || st.stand !== 'kamers' || !st.grens) return '';
      const p = st.grensNu ?? st.grens.punten;
      const pad = `M${p.map(([u, v]) => `${X(MARGE + u / CEL).toFixed(1)} ${Y(MARGE + v / CEL).toFixed(1)}`).join('L')}Z`;
      let s = `<defs><pattern id="ht-buiten-grens" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="rgb(11 20 36 / 0.55)"/><line x1="0" y1="0" x2="0" y2="8" stroke="rgb(148 163 184 / 0.35)" stroke-width="2.5"/></pattern></defs>`;
      // Grijs gearceerd: alleen wat er getekend is buiten de grens (per rij ruitjes, gelijke rijen samen).
      if (!st.grensNu && buitenDeGrens().length) {
        const vl = st.vloeren[e.id];
        const stukken = [];
        let vorige = new Map();
        for (let y = 0; y <= vl.H; y++) {
          const nu = new Map();
          if (y < vl.H) {
            let x0 = -1;
            for (let x = 0; x <= vl.W; x++) {
              const uit = x < vl.W && vl.cel[y * vl.W + x] !== BUITEN && !EG.binnen(st.grens.punten, celMidden(x, y));
              if (uit && x0 < 0) x0 = x;
              if (!uit && x0 >= 0) {
                const sl = `${x0},${x}`;
                nu.set(sl, vorige.get(sl) ?? y);
                x0 = -1;
              }
            }
          }
          for (const [sl, y0] of vorige) if (!nu.has(sl) || nu.get(sl) !== y0) stukken.push([...sl.split(',').map(Number), y0, y]);
          vorige = nu;
        }
        const r = stukken.map(([x0, x1, y0, y1]) => `M${X(x0).toFixed(1)} ${Y(y0).toFixed(1)}H${X(x1).toFixed(1)}V${Y(y1).toFixed(1)}H${X(x0).toFixed(1)}Z`).join('');
        if (r) s += `<path class="ht-buiten-grens" d="${r}" fill="url(#ht-buiten-grens)" pointer-events="none"/>`;
      }
      s += `<path class="ht-erfgrens" d="${pad}" fill="none" stroke="#0b1424" stroke-width="5" stroke-linejoin="round" pointer-events="none"/>`;
      s += `<path class="ht-erfgrens" d="${pad}" fill="none" stroke="#6ee7b7" stroke-width="2.5" stroke-dasharray="8 5" stroke-linejoin="round" pointer-events="none"/>`;
      const greep = actie?.type === 'grens' ? actie.greep : null;
      for (const g of erfGrepen()) {
        const aan = greep && greep.soort === g.soort && greep.i === g.i;
        s += g.soort === 'hoek'
          ? `<circle class="ht-grensgreep" cx="${g.px.toFixed(1)}" cy="${g.py.toFixed(1)}" r="${aan ? 9 : 7}" fill="#0b1424" stroke="#6ee7b7" stroke-width="2.5" pointer-events="none"/>`
          : `<rect class="ht-grensgreep" x="${(g.px - (g.liggend ? 11 : 4)).toFixed(1)}" y="${(g.py - (g.liggend ? 4 : 11)).toFixed(1)}" width="${g.liggend ? 22 : 8}" height="${g.liggend ? 8 : 22}" rx="4" fill="${aan ? '#6ee7b7' : '#0b1424'}" stroke="#6ee7b7" stroke-width="2" pointer-events="none"/>`;
      }
      // Tijdens het slepen: de maat van het erf.
      if (st.grensNu) {
        const m = global.erfGrens.maat(st.grensNu);
        const [xm, ym] = [X(MARGE + (m.u + m.b / 2) / CEL), Y(MARGE + m.v / CEL)];
        const tekst = `${nl(m.b)} × ${nl(m.d)} m`;
        const bw = tekst.length * 7 + 20;
        s += `<g transform="translate(${(xm - bw / 2).toFixed(1)} ${(ym - 34).toFixed(1)})" pointer-events="none"><rect width="${bw.toFixed(0)}" height="24" rx="9" fill="#0b1424" stroke="#6ee7b7" stroke-width="1.4"/><text x="${(bw / 2).toFixed(1)}" y="16.5" text-anchor="middle" ${FONT} font-size="12" font-weight="700" fill="#b6f0d6">${esc(tekst)}</text></g>`;
      }
      return s;
    };
    const kaartLaag = (vorm) => {
      let s = grensLaag();
      afdakPil = null;
      const af = afdakVak();
      const P = (u, w) => [X(MARGE + u / CEL), Y(MARGE + w / CEL)];
      const vak = (u0, v0, u1, v1, extra) => {
        const [x0, y0] = P(u0, v1);
        const [x1, y1] = P(u1, v0);
        return `<rect x="${Math.min(x0, x1).toFixed(1)}" y="${Math.min(y0, y1).toFixed(1)}" width="${Math.abs(x1 - x0).toFixed(1)}" height="${Math.abs(y1 - y0).toFixed(1)}" ${extra}/>`;
      };
      const beneden = benedenId();
      // Alleen de etage waar het afdak tot in reikt (Ricardo 20 november 2026: bij hem de 1e, niet de zolder):
      // de vloer van die etage ligt lager dan de bovenkant van het afdak.
      const lagen = huis.etages.filter((e) => !e.buiten);
      const ib = lagen.findIndex((e) => e.id === beneden);
      const ie = lagen.findIndex((e) => e.id === st.etage);
      const vloer = ie >= 0 && ib >= 0 && ie < ib ? lagen.slice(ie + 1, ib + 1).reduce((n, e) => n + (e.hoogte ?? 2.8), 0) : null;
      const erboven = vloer != null && af != null && vloer < af.a.hoog;
      if (af && vorm && st.etage === beneden) {
        const aan = st.kies?.soort === 'afdak';
        s += `<defs><pattern id="ht-afdak" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="rgb(110 231 183 / 0.16)"/><line x1="0" y1="0" x2="7" y2="0" stroke="#6ee7b7" stroke-width="1.6" opacity="0.7"/></pattern></defs>`;
        s += vak(af.u0, af.v0, af.u1, af.v1, `fill="url(#ht-afdak)" stroke="${aan ? '#6fd3ff' : '#6ee7b7'}" stroke-width="${aan ? 3 : 1.4}" pointer-events="none"`);
        const tekst = `${afdakGezien() ? '' : `${T('ht.afdak.nieuw')} · `}${T(af.a.uitbouw ? 'ht.uitbouw.label' : 'ht.afdak.label', { maat: nl(af.a.diep) })}`;
        const [xr] = P(af.u1, 0);
        const [, ym] = P(0, (af.v0 + af.v1) / 2);
        const bw = tekst.length * 6.6 + 18;
        const x = Math.min(B - bw - 4, xr + 12);
        afdakPil = { x, y: ym + 6, b: bw, h: 24 };
        s += `<g transform="translate(${x.toFixed(1)} ${(ym + 18).toFixed(1)})" pointer-events="none"><rect x="0" y="-12" width="${bw.toFixed(0)}" height="24" rx="9" fill="#0b1424" stroke="#6ee7b7" stroke-width="1.4"/><text x="${(bw / 2).toFixed(1)}" y="4.5" text-anchor="middle" ${FONT} font-size="11.5" font-weight="700" fill="#b6f0d6">${esc(tekst)}</text></g>`;
        s += `<line x1="${(xr + 2).toFixed(1)}" y1="${ym.toFixed(1)}" x2="${(x + 4).toFixed(1)}" y2="${(ym + 12).toFixed(1)}" stroke="#6ee7b7" stroke-width="1.4" pointer-events="none"/>`;
      }
      // Op een etage boven het afdak: daar is geen huis, het afdak ligt eronder.
      if (af && st.stand === 'kamers' && erboven) {
        s += `<defs><pattern id="ht-afdak-boven" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="rgb(110 231 183 / 0.05)"/><line x1="0" y1="0" x2="0" y2="9" stroke="rgb(110 231 183 / 0.35)" stroke-width="3"/></pattern></defs>`;
        s += vak(af.u0, af.v0, af.u1, af.v1, 'fill="url(#ht-afdak-boven)" pointer-events="none"');
        const [xm, ym] = P((af.u0 + af.u1) / 2, (af.v0 + af.v1) / 2);
        s += `<text x="${xm.toFixed(1)}" y="${(ym + 4).toFixed(1)}" text-anchor="middle" ${FONT} font-size="11.5" font-weight="700" fill="#b6f0d6" paint-order="stroke" stroke="#0b1424" stroke-width="3" pointer-events="none">${esc(T(af.a.uitbouw ? 'ht.uitbouw.eronder' : 'ht.afdak.eronder'))}</text>`;
      }
      // De stippen om een gebouw op maat te trekken.
      for (const g of blokGrepen()) s += `<circle cx="${g.px.toFixed(1)}" cy="${g.py.toFixed(1)}" r="8" fill="#0b1424" stroke="#6fd3ff" stroke-width="2.5" pointer-events="none"/>`;
      // Tijdens het zoeken: een straal die rond het huis draait.
      const h = hoofdBlok();
      if (vorm && huis.kijk?.bezig && h) {
        const [cx, cy] = P(h.u + h.b / 2, h.v + h.d / 2);
        const R = (16 / CEL) * k;
        const [ex, ey] = [cx + R * Math.cos(0.7), cy - R * Math.sin(0.7)];
        s += `<defs><radialGradient id="ht-straal" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${R.toFixed(1)}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#6fd3ff" stop-opacity="0.35"/><stop offset="1" stop-color="#6fd3ff" stop-opacity="0"/></radialGradient></defs>`;
        s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${R.toFixed(1)}" fill="none" stroke="#6fd3ff" stroke-opacity="0.18" stroke-dasharray="3 6" pointer-events="none"/>`;
        s += `<g class="ht-zwaai" pointer-events="none"><path d="M${cx.toFixed(1)} ${cy.toFixed(1)} L${(cx + R).toFixed(1)} ${cy.toFixed(1)} A${R.toFixed(1)} ${R.toFixed(1)} 0 0 0 ${ex.toFixed(1)} ${ey.toFixed(1)} Z" fill="url(#ht-straal)"/><animateTransform attributeName="transform" type="rotate" from="0 ${cx.toFixed(1)} ${cy.toFixed(1)}" to="-360 ${cx.toFixed(1)} ${cy.toFixed(1)}" dur="3.2s" repeatCount="indefinite"/></g>`;
      }
      return s;
    };
    const dakLaag = () => {
      const m = dakMaat();
      if (!m) return '';
      const P = (u, w) => [X(MARGE + u / CEL), Y(MARGE + w / CEL)];
      const vak = (u0, v0, u1, v1, extra) => {
        const [x0, y0] = P(u0, v1);
        const [x1, y1] = P(u1, v0);
        return `<rect x="${Math.min(x0, x1).toFixed(1)}" y="${Math.min(y0, y1).toFixed(1)}" width="${Math.abs(x1 - x0).toFixed(1)}" height="${Math.abs(y1 - y0).toFixed(1)}" ${extra}/>`;
      };
      const opAC = (a0, a1, c0, c1, extra) => (m.langs ? vak(c0, a0, c1, a1, extra) : vak(a0, c0, a1, c1, extra));
      let s = `<defs><pattern id="ht-laag" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="rgb(255 255 255 / 0.03)"/><line x1="0" y1="0" x2="0" y2="9" stroke="rgb(255 255 255 / 0.18)" stroke-width="3"/></pattern></defs>`;
      const hier = opDezeEtage();
      const strook = laagStrook(st.etage);
      let label = null;
      for (const kant of [0, 1]) {
        const w = strook[kant];
        if (w < 0.2) continue;
        const [c0, c1] = kant === 0 ? [m.c0, m.c0 + w] : [m.c0 + m.lc - w, m.c0 + m.lc];
        const gaten = hier.filter(({ k }) => k.kant === kant).map(({ k }) => [m.a0 + k.van, m.a0 + k.tot]).sort((x, y) => x[0] - y[0]);
        let a = m.a0;
        const stukken = [];
        for (const [g0, g1] of gaten) {
          if (g0 > a) stukken.push([a, g0]);
          a = Math.max(a, g1);
        }
        if (a < m.a0 + m.la) stukken.push([a, m.a0 + m.la]);
        for (const [a0, a1] of stukken) s += opAC(a0, a1, c0, c1, 'fill="url(#ht-laag)" pointer-events="none"');
        // Het label op het langste stuk, dicht bij de gevel: niet in een dakkapel.
        const lang = stukken.sort((x, y) => y[1] - y[0] - (x[1] - x[0]))[0];
        if (lang && lang[1] - lang[0] > 1.6 && (!label || w > label.w)) label = { w, a: (lang[0] + lang[1]) / 2, c: kant === 0 ? m.c0 + Math.min(w / 2, 0.45) : m.c0 + m.lc - Math.min(w / 2, 0.45) };
      }
      if (label) {
        const [x, y] = m.langs ? P(label.c, label.a) : P(label.a, label.c);
        s += `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle" ${FONT} font-size="11.5" font-weight="600" fill="rgb(255 255 255 / 0.6)" pointer-events="none">${esc(T('ht.dakkapel.laag'))}</text>`;
      }
      // De nok: een stippellijn over het huis.
      const nc = m.c0 + m.naar[0];
      const [[nx0, ny0], [nx1, ny1]] = m.langs ? [P(nc, m.a0), P(nc, m.a0 + m.la)] : [P(m.a0, nc), P(m.a0 + m.la, nc)];
      s += `<line x1="${nx0.toFixed(1)}" y1="${ny0.toFixed(1)}" x2="${nx1.toFixed(1)}" y2="${ny1.toFixed(1)}" stroke="rgb(255 255 255 / 0.4)" stroke-width="1.5" stroke-dasharray="3 5" pointer-events="none"/>`;
      s += `<text x="${(Math.max(nx0, nx1) + 8).toFixed(1)}" y="${(Math.min(ny0, ny1) + (m.langs ? -8 : 4)).toFixed(1)}" ${FONT} font-size="11.5" font-weight="700" fill="rgb(255 255 255 / 0.5)" pointer-events="none">${esc(T('ht.dakkapel.nok'))}</text>`;
      // De dakkapellen op deze etage.
      const uitKaart = hoofdBlok()?.kapelBron === 'kaart';
      for (const { k, i } of hier) {
        const r = kapelRecht(k, m);
        const [x0, y0] = P(r.u0, r.v1);
        const [x1, y1] = P(r.u1, r.v0);
        const [l, t2, b, h] = [Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)];
        const gekozen = st.kies?.soort === 'kapel' && st.kies.i === i;
        s += `<rect x="${l.toFixed(1)}" y="${t2.toFixed(1)}" width="${b.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="rgb(111 211 255 / ${gekozen ? 0.26 : 0.18})" stroke="#6fd3ff" stroke-width="${gekozen ? 3.5 : 2.5}" ${uitKaart ? 'stroke-dasharray="7 5"' : ''}/>`;
        const [cx, cy] = [l + b / 2, t2 + h / 2];
        s += `<text x="${cx.toFixed(1)}" y="${(cy + 2).toFixed(1)}" text-anchor="middle" ${FONT} font-size="12.5" font-weight="700" fill="#eef3f7" pointer-events="none">${esc(T('ht.dakkapel.naam'))}</text>`;
        if (b > 90 && h > 40) s += `<text x="${cx.toFixed(1)}" y="${(cy + 16).toFixed(1)}" text-anchor="middle" ${FONT} font-size="11" font-weight="600" fill="rgb(169 230 255 / 0.85)" pointer-events="none">${esc(T(uitKaart ? 'ht.afdak.vanKaart' : 'ht.dakkapel.staan'))}</text>`;
        if (gekozen) {
          // De maat langs de nok, en grepen op de twee zijkanten die je rekt.
          const breed = `${nl(k.tot - k.van)} m`;
          const [px, py] = m.langs ? [l - 34, cy] : [cx, t2 - 20];
          s += `<g transform="translate(${px.toFixed(1)} ${py.toFixed(1)})" pointer-events="none"><rect x="-27" y="-13" width="54" height="26" rx="9" fill="#0b1424" stroke="#6ee7b7" stroke-width="1.5"/><text y="5" text-anchor="middle" ${FONT} font-size="13" font-weight="700" fill="#6ee7b7">${esc(breed)}</text></g>`;
          const grepen = m.langs ? [[cx, t2], [cx, t2 + h]] : [[l, cy], [l + b, cy]];
          for (const [gx, gy] of grepen) s += m.langs ? `<rect x="${(gx - 22).toFixed(1)}" y="${(gy - 5).toFixed(1)}" width="44" height="10" rx="5" fill="#6fd3ff" stroke="#0b1424" stroke-width="2" pointer-events="none"/>` : `<rect x="${(gx - 5).toFixed(1)}" y="${(gy - 22).toFixed(1)}" width="10" height="44" rx="5" fill="#6fd3ff" stroke="#0b1424" stroke-width="2" pointer-events="none"/>`;
        }
      }
      return s;
    };
    /** Welke dakkapel onder de vinger ligt, en of het een zijkant (rekken) is of het midden (schuiven). */
    const kapelOp = (p, tolPx) => {
      const m = dakMaat();
      if (!m) return null;
      const tol = (tolPx * CEL) / k;
      const [u, w] = [(p.x - MARGE) * CEL, (p.y - MARGE) * CEL];
      const [a, c] = m.langs ? [w, u] : [u, w];
      for (const { k: kk, i } of opDezeEtage()) {
        const r = kapelRecht(kk, m);
        const [ra0, ra1, rc0, rc1] = m.langs ? [r.v0, r.v1, r.u0, r.u1] : [r.u0, r.u1, r.v0, r.v1];
        if (a < ra0 - tol || a > ra1 + tol || c < rc0 - tol || c > rc1 + tol) continue;
        const wat = Math.abs(a - ra0) <= tol ? 'van' : Math.abs(a - ra1) <= tol ? 'tot' : 'schuif';
        return { i, wat, m };
      }
      return null;
    };
    const zetKijk = (kk) => {
      kijk = kk;
      k = Math.min(B / (kk.x1 - kk.x0), Hpx / (kk.y1 - kk.y0));
      ox = (B - (kk.x1 - kk.x0) * k) / 2 - kk.x0 * k;
      oy = Hpx - (Hpx - (kk.y1 - kk.y0) * k) / 2 + kk.y0 * k;
    };
    const X = (x) => ox + x * k;
    const Y = (y) => oy - y * k;
    let anim = null;
    const kijkNaar = (doel, meteen) => {
      cancelAnimationFrame(anim);
      if (meteen || !kijk) {
        zetKijk(doel);
        teken();
        return;
      }
      const van = { ...kijk };
      const t0 = performance.now();
      const loop = (t) => {
        const f = Math.min(1, (t - t0) / 260);
        const e = 1 - (1 - f) ** 3;
        zetKijk({ x0: van.x0 + (doel.x0 - van.x0) * e, y0: van.y0 + (doel.y0 - van.y0) * e, x1: van.x1 + (doel.x1 - van.x1) * e, y1: van.y1 + (doel.y1 - van.y1) * e });
        teken();
        if (f < 1) anim = requestAnimationFrame(loop);
      };
      anim = requestAnimationFrame(loop);
    };
    const zoomDoel = () => {
      if (st.eigen) return st.eigen;
      if (st.zoom == null && st.ruim) {
        // Er komt een stuk bij: rondom het huis ruimte om het te trekken.
        const [h, o] = [heleKijk(), omtrek(vloer())];
        return { x0: Math.max(0, Math.min(h.x0, o.x0 - st.ruim)), y0: Math.max(0, Math.min(h.y0, o.y0 - st.ruim)), x1: Math.min(vloer().W, Math.max(h.x1, o.x1 + st.ruim)), y1: Math.min(vloer().H, Math.max(h.y1, o.y1 + st.ruim)) };
      }
      if (st.zoom == null) return heleKijk();
      const m = maten(vloer())[st.zoom];
      if (!m) return heleKijk();
      const rand = Math.max(8, Math.round(Math.max(m.x1 - m.x0, m.y1 - m.y0) * 0.14));
      return { x0: m.x0 - rand, y0: m.y0 - rand, x1: m.x1 + rand, y1: m.y1 + rand };
    };
    function pasAan() {
      const r = svg.getBoundingClientRect();
      B = Math.max(200, Math.round(r.width));
      Hpx = Math.max(200, Math.round(r.height));
      svg.setAttribute('viewBox', `0 0 ${B} ${Hpx}`);
      zetKijk(zoomDoel());
      teken();
    }

    /* ---------- apparaten: waar staan ze */
    const kamerPlek = () => {
      const uit = {};
      for (const [etage, v] of Object.entries(st.vloeren)) for (const [id, r] of Object.entries(v.ruimtes)) if (r.kamer) uit[r.kamer] = { etage, id: Number(id) };
      // Een kamer onder de trap (punt C van Lent) staat in het vak van de trap.
      for (const [etage, v] of Object.entries(st.vloeren)) for (const [id, r] of Object.entries(v.ruimtes)) if (r.onder && kamers[r.onder]) uit[r.onder] ??= { etage, id: Number(id) };
      // Een kamer met alleen vakken per zone (besluit 373): de kamer staat in het eerste vak van een zone.
      for (const [k, w] of Object.entries(uit)) if (k.includes('~')) uit[k.split('~')[0]] ??= w;
      return uit;
    };
    /** De apparaten van deze etage met hun plek in ruitjes: bewaard, of gekozen naar hun soort. */
    function apparaatPunten() {
      const v = vloer();
      // Bewaard (zie onthoud in huistekenen-vloer.js): Thuis vraagt dit bij elke stap van het draaien.
      const m = matenBewaard(v);
      const waar = kamerPlek();
      const uit = [];
      const zonder = {};
      for (const a of st.apparaten) {
        // Op de vliering (besluit 362): niet in de tekening van een kamer.
        if (a.vliering) continue;
        // Een lampgroep staat als één lamp (besluit 403); zet de bewoner zijn lampen apart, dan staan die er elk (373).
        if (a.leden?.length && a.apart && st.apparaten.some((x) => x.groep === a.id)) continue;
        if (a.groep && !groepApart(a)) continue;
        // Een deel buiten zonder eigen vak (de border in de tuin): zijn apparaten staan in de ruimte zelf (19 november 2026).
        const w = a.kamer ? (waar[a.kamer] ?? (kamers[a.kamer]?.deelVan ? waar[kamers[a.kamer].deelVan] : null)) : null;
        if (!w || w.etage !== st.etage) continue;
        const p = a.plek;
        const cel = p && p.etage === st.etage ? v.cel[Math.floor(p.y) * v.W + Math.floor(p.x)] : null;
        // Een buitenunit op het huis of de garage (besluit 376) houdt zijn kamer: zijn plek ligt dan niet in die kamer.
        const zelf = cel != null && (cel === w.id || (a.soort === 'buitenunit' && cel !== BUITEN && vastId(v, cel)));
        if (zelf) uit.push({ a, x: p.x, y: p.y, ruimte: w.id, zelf: true });
        // Ook wie zelf een plek heeft telt mee in de verdeling: zo verspringt de rest niet als je er één verzet.
        (zonder[w.id] ??= []).push({ a, zelf });
      }
      for (const [id, lijst] of Object.entries(zonder)) {
        const r = m[id]?.r;
        if (!r) continue;
        const bb = r.x1 - r.x0;
        const dd = r.y1 - r.y0;
        const per = {};
        for (const { a, zelf } of lijst) {
          const groep = a.soort === 'licht' || a.soort === 'rookmelder' ? 'midden' : a.soort === 'airco' ? 'achter' : a.soort === 'screen' ? 'voor' : a.soort === 'meter' || a.soort === 'beweging' || a.soort === 'thermostaat' || a.soort === 'opening' ? 'rechts' : 'links';
          (per[groep] ??= []).push(zelf ? null : a);
        }
        const zet = (a, x, y) => a && uit.push({ a, x: klem(x, r.x0 + 2, r.x1 - 2), y: klem(y, r.y0 + 2, r.y1 - 2), ruimte: Number(id), zelf: false });
        (per.midden ?? []).forEach((a, i, l) => {
          const kol = l.length <= 3 ? l.length : Math.ceil(l.length / 2);
          const rij = l.length <= 3 ? 0 : Math.floor(i / kol);
          const rijenN = l.length <= 3 ? 1 : 2;
          zet(a, r.x0 + (bb * ((i % kol) + 0.5)) / kol, r.y0 + (dd * (rij + 1)) / (rijenN + 1) - (rijenN === 1 ? dd * 0.08 : 0));
        });
        // Iets uit het midden: daar staat bij twee zones de naam van de tweede.
        (per.achter ?? []).forEach((a, i, l) => zet(a, r.x0 + bb * ((i + 1) / (l.length + 1) + (l.length === 1 ? 0.2 : 0)), r.y1 - 3));
        (per.voor ?? []).forEach((a, i, l) => zet(a, r.x0 + (bb * (i + 1)) / (l.length + 1), r.y0 + 2));
        (per.rechts ?? []).forEach((a, i, l) => zet(a, r.x1 - 3, r.y0 + (dd * (i + 1)) / (l.length + 1)));
        (per.links ?? []).forEach((a, i, l) => zet(a, r.x0 + 3, r.y0 + (dd * (i + 1)) / (l.length + 1)));
      }
      return uit;
    }
    /** Hoe een plek heet in gewone woorden. */
    function plekNaam(p) {
      if (!p.zelf) return T('ht.plek.sunarc');
      const v = vloer();
      const tot = (dx, dy) => {
        let n = 0;
        let x = Math.floor(p.x);
        let y = Math.floor(p.y);
        while (n < 400 && v.cel[y * v.W + x] === p.ruimte) {
          x += dx;
          y += dy;
          n++;
        }
        return n;
      };
      const kanten = [[T('ht.plek.links'), tot(-1, 0)], [T('ht.plek.rechts'), tot(1, 0)], [T('ht.plek.voor'), tot(0, -1)], [T('ht.plek.achter'), tot(0, 1)]].sort((a, b) => a[1] - b[1]);
      return kanten[0][1] <= 5 ? kanten[0][0] : T('ht.plek.midden');
    }

    /** Wat er tijdens een gebaar bovenop ligt (een vak in wording, de maten bij een muur). */
    let over = '';
    // teken: in kit/huistekenen-teken.js (opgesplitst op 22 november 2026). Wat het deel van de tekenaar deelt:
    const cteken = {};
    Object.defineProperties(cteken, {
      svg: { get: () => svg },
      kijk: { get: () => kijk },
      st: { get: () => st },
      actie: { get: () => actie },
      vloer: { get: () => vloer },
      ox: { get: () => ox },
      oy: { get: () => oy },
      k: { get: () => k },
      onder: { get: () => onder },
      metOpeningen: { get: () => metOpeningen },
      zonesOp: { get: () => zonesOp },
      X: { get: () => X },
      Y: { get: () => Y },
      greepPlek: { get: () => greepPlek },
      kaartLaag: { get: () => kaartLaag },
      dakLaag: { get: () => dakLaag },
      over: { get: () => over },
      t: { get: () => t },
      B: { get: () => B },
      Hpx: { get: () => Hpx },
      soortVan: { get: () => soortVan },
      /** Het huis zoals getekend bij Huis: (tekenaar, breed, hoog) => svg-inhoud, van de pagina (opties.huisTekening). */
      huisTekening: { get: () => opties.huisTekening ?? null },
      omgeving: { get: () => omgeving },
      opErfBlokken: { get: () => opErfBlokken },
      erfSchuren: { get: () => erfSchuren },
      etageVan: { get: () => etageVan },
      naamVan: { get: () => naamVan },
      naamIn: { get: () => naamIn },
      laagGroep: { get: () => laagGroep },
      laagVrij: { get: () => laagVrij },
      hoofdBlok: { get: () => hoofdBlok },
      benedenId: { get: () => benedenId },
      buurMuren: { get: () => buurMuren },
      buurKantVan: { get: () => buurKantVan },
      bijBlokken: { get: () => bijBlokken },
      maatVan: { get: () => maatVan },
      apparaatPunten: { get: () => apparaatPunten },
    });
    const tekenDeel = global.htTeken(cteken);
    function teken(...a) {
      return tekenDeel.teken(...a);
    }
    function scharnierStip(...a) {
      return tekenDeel.scharnierStip(...a);
    }
    function heelKnop(...a) {
      return tekenDeel.heelKnop(...a);
    }
    const { laag, pil } = tekenDeel;
    /** Wat de vinger nu doet (een muur schuiven, een vak trekken, ...); het gebaar zet het, het tekenen en de uitleg lezen het. */
    let actie = null;
    // gebaar: in kit/huistekenen-gebaar.js (opgesplitst op 22 november 2026). Wat het deel van de tekenaar deelt:
    const cgebaar = {};
    Object.defineProperties(cgebaar, {
      svg: { get: () => svg },
      B: { get: () => B },
      Hpx: { get: () => Hpx },
      ox: { get: () => ox },
      k: { get: () => k },
      oy: { get: () => oy },
      vloer: { get: () => vloer },
      st: { get: () => st },
      metOpeningen: { get: () => metOpeningen },
      vastId: { get: () => vastId },
      X: { get: () => X },
      Y: { get: () => Y },
      zonesOp: { get: () => zonesOp },
      apparaatPunten: { get: () => apparaatPunten },
      onder: { get: () => onder },
      heleKijk: { get: () => heleKijk },
      anim: { get: () => anim },
      zetKijk: { get: () => zetKijk },
      teken: { get: () => teken },
      zoomDoel: { get: () => zoomDoel },
      kijkNaar: { get: () => kijkNaar },
      actie: { get: () => actie, set: (w) => {
          actie = w;
        } },
      huis: { get: () => huis },
      benedenId: { get: () => benedenId },
      blokGrepen: { get: () => blokGrepen },
      erfGrepen: { get: () => erfGrepen },
      grensRandBij: { get: () => grensRandBij },
      grensKlem: { get: () => grensKlem },
      zetGrens: { get: () => zetGrens },
      vastErbuiten: { get: () => vastErbuiten },
      heelKnop: { get: () => heelKnop },
      scharnierStip: { get: () => scharnierStip },
      kapelOp: { get: () => kapelOp },
      meld: { get: () => meld },
      afdakVak: { get: () => afdakVak },
      afdakPil: { get: () => afdakPil },
      maatVan: { get: () => maatVan },
      bijBlokken: { get: () => bijBlokken },
      opties: { get: () => opties },
      r1: { get: () => r1 },
      etageVan: { get: () => etageVan },
      foto: { get: () => foto },
      over: { get: () => over, set: (w) => {
          over = w;
        } },
      pil: { get: () => pil },
      laag: { get: () => laag },
      naamVan: { get: () => naamVan },
      naamIn: { get: () => naamIn },
      blokMaatBewaar: { get: () => blokMaatBewaar },
      kapelBewaar: { get: () => kapelBewaar },
      klaar: { get: () => klaar },
      stap: { get: () => stap },
      muurErboven: { get: () => muurErboven },
      nieuwVak: { get: () => nieuwVak },
      kamers: { get: () => kamers },
      kamerPlek: { get: () => kamerPlek },
      zetApparaat: { get: () => zetApparaat },
      afdakZie: { get: () => afdakZie },
      gebouwOp: { get: () => gebouwOp },
      noem: { get: () => noem },
      pasAan: { get: () => pasAan },
      buurKantVan: { get: () => buurKantVan },
      buurGrepen: { get: () => buurGrepen },
      indeling: { get: () => opties.indeling ?? null },
    });
    const gebaarDeel = global.htGebaar(cgebaar);
    function buurVoor(...a) {
      return gebaarDeel.buurVoor(...a);
    }
    function verplaatsbaar(...a) {
      return gebaarDeel.verplaatsbaar(...a);
    }
    function greepPlek(...a) {
      return gebaarDeel.greepPlek(...a);
    }
    function heelHuis(...a) {
      return gebaarDeel.heelHuis(...a);
    }
    function muurOpnieuw(...a) {
      return gebaarDeel.muurOpnieuw(...a);
    }
    const { punt, ruimteOp, muurVan } = gebaarDeel;
    /* ---------- wat je kunt doen */
    function nieuwVak(r) {
      // Bij Vorm (besluit 373): een getekend vak is een eigen gebouw. Eerst de vraag wat het is; het smelt niet in het huis.
      if (st.stand === 'vorm' && opties.gebouw) {
        st.nieuwVorm = { x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 };
        st.kies = { soort: 'nieuw' };
        st.gebouwFout = '';
        teken();
        return meld();
      }
      const v = kopie(vloer());
      const id = v.volg++;
      v.ruimtes[id] = {};
      let n = vulRecht(v, r.x0, r.y0, r.x1, r.y1, id, st.stand === 'vorm' ? 'alleen' : false);
      // Over het huis op het erf heen trek je geen vak: dat blijft staan.
      const was = vloer();
      for (let i = 0; i < v.cel.length; i++) {
        if (v.cel[i] === id && vastId(was, was.cel[i])) {
          v.cel[i] = was.cel[i];
          n--;
        }
      }
      if (n <= 0) return teken();
      // Tot de rand: een strookje van minder dan 30 cm tussen het vak en een muur gaat erin op.
      smalBijVak(v, id, r.x0, r.y0, r.x1, r.y1);
      for (let i = 0; i < v.cel.length; i++) if (v.cel[i] === id && vastId(was, was.cel[i])) v.cel[i] = was.cel[i];
      stap();
      // Wat helemaal onder het nieuwe vak verdween, geeft zijn naam eraan door: dan was het vak over die ruimte heen getrokken.
      const oud = vloer();
      const weg = Object.keys(oud.ruimtes).filter((x) => !v.cel.includes(Number(x)));
      if (weg.length === 1) v.ruimtes[id] = { ...oud.ruimtes[weg[0]] };
      ordenen(v);
      st.vloeren[st.etage] = v;
      if (st.wapen?.kamer && !v.ruimtes[id].kamer) {
        for (const x of Object.values(v.ruimtes)) if (x.kamer === st.wapen.kamer) delete x.kamer;
        v.ruimtes[id] = { kamer: st.wapen.kamer };
        st.wapen = null;
      }
      st.kies = st.stand === 'vorm' ? null : { soort: 'ruimte', id };
      klaar();
    }
    /**
     * De naam van de ruimte midden in een gebouw op de begane grond (besluit 373), of null. Ligt er een kleiner
     * gebouw over, dan het midden van het grootste stuk dat vrij ligt: anders leende een laag deel de naam van de garage.
     */
    function naamIn(b) {
      return naamOp(vrijeStukken(b, bijBlokken())[0] ?? b);
    }
    /** De naam van de ruimte midden in een stuk { u, v, b, d } op de begane grond, of null. */
    function naamOp(m) {
      const v = st.vloeren[benedenId()];
      if (!v) return null;
      const [x, y] = [Math.floor(MARGE + (m.u + m.b / 2) / CEL), Math.floor(MARGE + (m.v + m.d / 2) / CEL)];
      const id = x >= 0 && y >= 0 && x < v.W && y < v.H ? v.cel[y * v.W + x] : BUITEN;
      return id === BUITEN || !v.ruimtes[id] ? null : (naamVan(v.ruimtes[id]) ?? null);
    }
    /**
     * Een laag deel van de kaart (besluit 374): alle stukken die eraan vastzitten, zoals een L om het huis. Zo is
     * het één deel met één naam, ook al bewaart de dienst het in rechthoeken.
     */
    function laagGroep(id) {
      const lijst = bijBlokken().filter((b) => b.laag);
      const start = lijst.find((b) => b.id === id);
      if (!start) return [];
      const langs = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);
      const raak = (a, b) => (langs(a.u, a.u + a.b, b.u, b.u + b.b) > 0.3 && langs(a.v, a.v + a.d, b.v, b.v + b.d) > -0.1) || (langs(a.v, a.v + a.d, b.v, b.v + b.d) > 0.3 && langs(a.u, a.u + a.b, b.u, b.u + b.b) > -0.1);
      const groep = [start];
      for (let i = 0; i < groep.length; i++) for (const b of lijst) if (!groep.includes(b) && raak(groep[i], b)) groep.push(b);
      return groep;
    }
    /** Wat van een laag deel te zien is: de stukken van de groep zonder wat eroverheen getekend is (een garage). */
    function laagVrij(id) {
      return laagGroep(id).flatMap((b) => vrijeStukken(b, bijBlokken()));
    }
    /**
     * Een nieuw deel bij Vorm (besluit 374, Vorm en kamers gescheiden): een getekend vak, of een grijs gebouw van de
     * kaart. Bij het huis is het een deel met een eigen dak, zonder naam: wat erin zit, noem je bij Etages en kamers. Los
     * op het erf is het een schuur, die je bij Erf noemt. De dienst bewaart het; daarna laadt de pagina opnieuw.
     */
    function deelErbij(los) {
      const h = hoofdBlok();
      const k = st.kies;
      if (!h || !opties.gebouw || !k || st.gebouwBezig) return;
      let wat = null;
      if (k.soort === 'nieuw' && st.nieuwVorm) {
        const r = st.nieuwVorm;
        const vak = { u: r1((r.x0 - MARGE) * CEL - h.u), v: r1((r.y0 - MARGE) * CEL - h.v), b: r1((r.x1 - r.x0) * CEL), d: r1((r.y1 - r.y0) * CEL) };
        wat = { nieuw: los ? 'tuinhuis' : 'uitbouw', vak, ...(los ? { los: true } : {}) };
      } else if (k.soort === 'omgeving') wat = { erbij: k.i, soort: los ? 'tuinhuis' : 'uitbouw', ...(los ? {} : { binnen: true }) };
      if (!wat) return;
      st.gebouwBezig = true;
      st.gebouwFout = '';
      meld();
      Promise.resolve(opties.gebouw(wat)).finally(() => {
        st.gebouwBezig = false;
        meld();
      });
    }
    /**
     * Een serre of berging die op het erf tegen het huis ligt (besluit 376). Hoort hij bij het huis, dan wordt hij bij
     * Vorm een deel van het huis (een serre van glas), met zijn naam bij Etages en kamers, en tekent Thuis hem mee. Geeft
     * de soort van dat deel, of null: niet op het erf, geen rechthoek, of niet tegen het huis.
     */
    function erfBijHuis(id) {
      const e = erfEtage();
      if (!e || st.etage !== e.id || !opties.gebouw || !hoofdBlok()) return null;
      const v = st.vloeren[e.id];
      const r = v?.ruimtes[id];
      if (!r || vastId(v, id)) return null;
      const n = String(naamVan(r) ?? '').toLowerCase();
      const soort = /serre|veranda|tuinkamer|conservatory|sunroom/.test(n) ? 'serre' : /berging|bijkeuken|storage|utility/.test(n) ? 'uitbouw' : null;
      const mm = soort ? maten(v)[id] : null;
      if (!mm?.recht) return null;
      const huisOp = (x, y) => x >= 0 && y >= 0 && x < v.W && y < v.H && v.ruimtes[v.cel[y * v.W + x]]?.kamer === HUIS_OP_ERF;
      for (let x = mm.x0; x < mm.x1; x++) if (huisOp(x, mm.y0 - 1) || huisOp(x, mm.y1)) return soort;
      for (let y = mm.y0; y < mm.y1; y++) if (huisOp(mm.x0 - 1, y) || huisOp(mm.x1, y)) return soort;
      return null;
    }
    /** Ja, deel van het huis (besluit 376): de dienst maakt het deel, zet de naam binnen en geeft het erf aan het huis. */
    function erfNaarHuis(id) {
      const soort = erfBijHuis(id);
      const h = hoofdBlok();
      if (!soort || !h || st.gebouwBezig) return;
      const v = st.vloeren[st.etage];
      const r = v.ruimtes[id];
      const mm = maten(v)[id];
      const vak = { u: r1((mm.x0 - MARGE) * CEL - h.u), v: r1((mm.y0 - MARGE) * CEL - h.v), b: r1((mm.x1 - mm.x0) * CEL), d: r1((mm.y1 - mm.y0) * CEL) };
      const naam = naamVan(r);
      const ruimte = r.kamer ? { kamer: r.kamer } : { naam, ...(/berging/i.test(naam) ? { soort: 'berging' } : {}) };
      st.gebouwBezig = true;
      st.gebouwFout = '';
      meld();
      Promise.resolve(opties.gebouw({ nieuw: soort, vak, etage: benedenId(), ruimte, uitErf: true })).finally(() => {
        st.gebouwBezig = false;
        meld();
      });
    }
    /**
     * Wat er in een deel zit (besluit 374): de namen van de ruimtes op de begane grond in de stukken die van het deel
     * te zien zijn, of er een vak zonder naam in ligt, en welke ruimte je kiest als je erheen gaat.
     */
    function inDeel(id) {
      const b = bijBlokken().find((q) => q.id === id);
      const v = st.vloeren[benedenId()];
      if (!b || !v) return { namen: [], leeg: null, eerste: null };
      const stukken = b.laag ? laagVrij(id) : vrijeStukken(b, bijBlokken());
      const tel = new Map();
      for (const p of stukken) {
        for (let y = Math.round(MARGE + p.v / CEL); y < Math.round(MARGE + (p.v + p.d) / CEL); y++) {
          for (let x = Math.round(MARGE + p.u / CEL); x < Math.round(MARGE + (p.u + p.b) / CEL); x++) {
            const c = x >= 0 && y >= 0 && x < v.W && y < v.H ? v.cel[y * v.W + x] : BUITEN;
            if (c !== BUITEN && v.ruimtes[c]) tel.set(c, (tel.get(c) ?? 0) + 1);
          }
        }
      }
      // Alleen een ruimte die voor minstens de helft in het deel ligt; een kamer van het huis die er een stukje in
      // steekt, hoort er niet bij.
      const heel = new Map();
      for (const c of v.cel) if (tel.has(c)) heel.set(c, (heel.get(c) ?? 0) + 1);
      const ids = [...tel.entries()].filter(([c, n]) => n * 2 >= (heel.get(c) ?? 0)).sort((a, q) => q[1] - a[1]).map(([c]) => c);
      const namen = [...new Set(ids.map((c) => naamVan(v.ruimtes[c])).filter(Boolean))];
      const leeg = ids.find((c) => !naamVan(v.ruimtes[c])) ?? null;
      return { namen, leeg, eerste: leeg ?? ids[0] ?? null };
    }
    /** Naar Etages en kamers, op de begane grond, met de ruimte in dit deel gekozen (het lege vak eerst). */
    function naarKamers(id) {
      const w = inDeel(id);
      st.etage = benedenId();
      st.stand = 'kamers';
      st.kapelErbij = null;
      st.wapen = null;
      st.zoom = null;
      st.eigen = null;
      st.kies = w.eerste != null ? { soort: 'ruimte', id: w.eerste } : null;
      kijkNaar(zoomDoel());
      meld();
    }
    /**
     * In welk deel naast het hoofdhuis een ruimte op de begane grond ligt (besluit 374): het deel waar het meeste van de
     * ruimte in ligt, het kleinste als er twee over elkaar liggen (een garage in het lage deel). Null in het huis zelf.
     */
    function deelVan(rid) {
      if (st.etage !== benedenId()) return null;
      const v = vloer();
      const h = hoofdBlok();
      const delen = bijBlokken().filter((b) => !losBuiten(b));
      const tel = new Map();
      let n = 0;
      for (let i = 0; i < v.cel.length; i++) {
        if (v.cel[i] !== rid) continue;
        n++;
        const [x, y] = [(i % v.W - MARGE + 0.5) * CEL, (Math.floor(i / v.W) - MARGE + 0.5) * CEL];
        if (h && x >= h.u && x <= h.u + h.b && y >= h.v && y <= h.v + h.d) continue;
        const b = delen.filter((q) => x >= q.u && x <= q.u + q.b && y >= q.v && y <= q.v + q.d).sort((p, q) => p.b * p.d - q.b * q.d)[0];
        if (b) tel.set(b.id, (tel.get(b.id) ?? 0) + 1);
      }
      const best = [...tel.entries()].sort((a, q) => q[1] - a[1])[0];
      return best && best[1] * 2 >= n ? (delen.find((q) => q.id === best[0]) ?? null) : null;
    }
    /** Zeggen wat een ruimte is. Stond die kamer al ergens, dan wisselen ze. */
    function noem(id, wat) {
      const v = vloer();
      if (!v.ruimtes[id]) return;
      stap();
      const oud = { ...v.ruimtes[id] };
      if (wat.kamer) {
        const ander = Object.entries(v.ruimtes).find(([x, r]) => Number(x) !== id && r.kamer === wat.kamer);
        if (ander) v.ruimtes[ander[0]] = { ...oud, blok: v.ruimtes[ander[0]].blok };
      }
      // Een open grens blijft open (besluit 372), ook met een andere naam.
      const samen = oud.samen ? { samen: oud.samen } : {};
      v.ruimtes[id] = wat.kamer ? { kamer: wat.kamer, ...samen } : wat.naam ? { naam: wat.naam, soort: wat.soort, ...samen } : { ...samen };
      // Een zone (besluit 373): een stippellijn naar de vakken van dezelfde kamer ernaast; de andere muren tik je zelf open.
      if (wat.open && wat.kamer) {
        const van = wat.kamer.split('~')[0];
        for (const b of buren(id)) if (v.ruimtes[b]?.kamer?.split('~')[0] === van) zetOpen(v, id, b, true);
      }
      st.wapen = null;
      // Genoemd is klaar: het blad blijft open, maar het vak is los. Zo trekt de volgende veeg altijd een nieuw vak.
      st.kies = { soort: 'ruimte', id, los: true };
      klaar();
    }
    /** Twee ruimtes worden één: de muur ertussen is weg. `blijft` houdt zijn naam. */
    function voegSamen(blijft, weg) {
      const v = vloer();
      stap();
      for (let i = 0; i < v.cel.length; i++) if (v.cel[i] === weg) v.cel[i] = blijft;
      ordenen(v);
      st.kies = { soort: 'ruimte', id: blijft };
      klaar();
    }
    /** De ruimtes die een muur delen met deze. */
    function buren(id) {
      const v = vloer();
      const uit = new Set();
      for (let y = 0; y < v.H; y++) {
        for (let x = 0; x < v.W; x++) {
          if (v.cel[y * v.W + x] !== id) continue;
          for (const b of [x > 0 ? v.cel[y * v.W + x - 1] : BUITEN, x < v.W - 1 ? v.cel[y * v.W + x + 1] : BUITEN, y > 0 ? v.cel[(y - 1) * v.W + x] : BUITEN, y < v.H - 1 ? v.cel[(y + 1) * v.W + x] : BUITEN]) if (b !== BUITEN && b !== id) uit.add(b);
        }
      }
      return [...uit];
    }
    /** Wat er aan weerszijden van de gekozen muur ligt, halverwege. */
    function muurKanten(run) {
      const v = vloer();
      const j = Math.floor((run.van + run.tot) / 2);
      const a = run.as === 'x' ? ruimteOp(v, run.op - 1, j) : ruimteOp(v, j, run.op - 1);
      const b = run.as === 'x' ? ruimteOp(v, run.op, j) : ruimteOp(v, j, run.op);
      return [a, b];
    }
    /** Wat er aan weerszijden van de gekozen muur ligt, op de plek waar je tikte (of halverwege). */
    function grensKanten() {
      const run = st.kies?.run;
      if (!run) return [BUITEN, BUITEN];
      const v = vloer();
      const j = st.kies.bij != null ? klem(Math.floor(st.kies.bij), run.van, run.tot - 1) : Math.floor((run.van + run.tot) / 2);
      return run.as === 'x' ? [ruimteOp(v, run.op - 1, j), ruimteOp(v, run.op, j)] : [ruimteOp(v, j, run.op - 1), ruimteOp(v, j, run.op)];
    }
    /** Is de grens die je tikte open (besluit 372)? */
    function grensIsOpen() {
      const [a, b] = grensKanten();
      return isOpen(vloer(), a, b);
    }
    /** De gekozen grens open maken of weer een muur: beide kamers blijven, ze worden zones van één ruimte. */
    function grensOpen(open) {
      if (st.kies?.soort !== 'muur') return;
      const [a, b] = grensKanten();
      if (a === BUITEN || b === BUITEN || a === b || isOpen(vloer(), a, b) === !!open) return;
      stap();
      zetOpen(vloer(), a, b, !!open);
      klaar();
    }
    /** De delen van de ruimte waar deze ruimte in ligt (zichzelf als er geen open grens is). */
    const ruimteDelen = (id) => samenMet(vloer(), id);
    function muurWeg() {
      if (st.kies?.soort !== 'muur') return;
      const [a, b] = muurKanten(st.kies.run);
      if (a === BUITEN || b === BUITEN) return;
      const v = vloer();
      const m = maten(v);
      // De ruimte met een kamer blijft; bij twee de grootste.
      const sterk = (id) => (v.ruimtes[id]?.kamer ? 2 : naamVan(v.ruimtes[id]) ? 1 : 0) * 1e6 + (m[id]?.n ?? 0);
      const [blijft, weg] = sterk(a) >= sterk(b) ? [a, b] : [b, a];
      voegSamen(blijft, weg);
    }
    /**
     * De gekozen muur een stap, of naar een maat vanaf de gevel. Een maat voorbij waar de strook ernaast nog een strook
     * kan zijn, zet de muur tot tegen de volgende muur: de strook gaat op in de ruimte aan de andere kant, zoals bij
     * slepen (besluit 371). Niet bij een vaste ruimte of een kamer van de verwarming.
     */
    function muurZet(nieuw) {
      if (st.kies?.soort !== 'muur') return;
      const run = st.kies.run;
      const begin = kopie(vloer());
      const opErf = !!etageVan(st.etage)?.buiten;
      const warm = new Set(huis.kamersHa?.verwarming ?? []);
      const gewoon = muurRuimte(begin, run, opErf);
      const ruimte = muurRuimte(begin, run, opErf, (id) => !vastId(begin, id) && !warm.has(begin.ruimtes[id]?.kamer));
      let op = klem(Math.round(nieuw), ruimte.min, ruimte.max);
      if (op > gewoon.max && ruimte.samen?.max) op = ruimte.samen.max.op;
      else if (op > gewoon.max) op = gewoon.max;
      if (op < gewoon.min && ruimte.samen?.min) op = ruimte.samen.min.op;
      else if (op < gewoon.min) op = gewoon.min;
      if (op === run.op) return;
      stap();
      st.vloeren[st.etage] = muurNaar(begin, run, op);
      ordenen(vloer());
      muurErboven(run, op);
      st.kies = { soort: 'muur', run: muurOpnieuw({ ...run, op }) };
      klaar();
    }
    /**
     * Bij Vorm een buitenmuur verschoven: dezelfde muur op de etages erboven gaat mee, zodat de muren boven elkaar
     * blijven staan. Op de begane grond dus alles erboven; op de 1e de zolder, en de begane grond blijft.
     */
    function muurErboven(oud, op) {
      if (st.stand !== 'vorm' || oud.soort !== 2 || etageVan(st.etage)?.buiten) return;
      const binnen = huis.etages.filter((e) => !e.buiten);
      const i = binnen.findIndex((e) => e.id === st.etage);
      for (const e of i > 0 ? binnen.slice(0, i) : []) {
        const v = st.vloeren[e.id];
        if (!v?.cel) continue;
        const r = randen(v, isMuur).find((x) => x.soort === 2 && x.as === oud.as && Math.abs(x.op - oud.op) <= 1 && Math.min(x.tot, oud.tot) - Math.max(x.van, oud.van) >= Math.min(x.tot - x.van, oud.tot - oud.van) / 2);
        if (!r) continue;
        const ruimte = muurRuimte(v, r);
        const naar = klem(op + (r.op - oud.op), ruimte.min, ruimte.max);
        if (naar === r.op) continue;
        st.vloeren[e.id] = muurNaar(v, r, naar);
        ordenen(st.vloeren[e.id]);
      }
    }
    /** Een ruimte weghalen: hij wordt weer deel van de ruimte waar hij het meest aan grenst. */
    function haalWeg(id) {
      const v = vloer();
      if (!v.ruimtes[id]) return;
      // Op het erf gaat een stuk naar de oprit of de tuin ernaast, niet naar het huis of een gebouw (besluit 375).
      if (erfEtage()?.id === st.etage) {
        stap();
        const cellen = [];
        for (let i = 0; i < v.cel.length; i++) if (v.cel[i] === id) cellen.push(i);
        if (naarErfBuur(v, cellen, (c) => vastId(v, c)).length) v.ruimtes[id] = {};
        ordenen(v);
        st.kies = null;
        klaar();
        return;
      }
      const b = buurVoor(v, id);
      stap();
      if (b == null) v.ruimtes[id] = {};
      else {
        for (let i = 0; i < v.cel.length; i++) if (v.cel[i] === id) v.cel[i] = b;
        ordenen(v);
      }
      st.kies = null;
      klaar();
    }
    /**
     * Een andere bron voor de buitenkant: de gebouwen van die bron. De kamers
     * blijven staan waar ze nog in het huis vallen; wat erbij komt is een vak
     * zonder naam.
     */
    function kiesBron(id, opties = {}) {
      if (!huis.bronnen?.[id] || id === st.bron) return;
      // Zelf tekenen als kopie van de kaartvorm (stap 5): de gebouwen van nu, dus de tekening blijft heel.
      if (id === 'zelf' && opties.kopie) huis.bronnen.zelf = { ...huis.bronnen.zelf, blokken: JSON.parse(JSON.stringify(huis.bronnen[st.bron]?.blokken ?? [])) };
      st.kopie = id === 'zelf' && !!opties.kopie;
      // Een leeg vel, ook als er eerder zelf getekend was: niet de tekening van toen.
      st.leeg = id === 'zelf' && !!opties.leeg;
      const opnieuw = nogBegin();
      stap();
      st.bron = id;
      st.eigen = null;
      zetBlokken();
      // Nog niets getekend: elke etage begint opnieuw op deze vorm. Het erf komt van de dienst, als de pagina opnieuw laadt.
      if (opnieuw) begin();
      for (const e of opnieuw ? [] : huis.etages) {
        const oud = st.vloeren[e.id];
        const nv = nieuweVloer(huis.maat, e.blokken);
        const erbij = nv.volg;
        for (let i = 0; i < nv.cel.length; i++) if (nv.cel[i] !== BUITEN && oud.cel[i] !== BUITEN) nv.cel[i] = oud.cel[i] + erbij;
        for (const [rid, r] of Object.entries(oud.ruimtes)) nv.ruimtes[Number(rid) + erbij] = r;
        nv.volg = erbij + oud.volg;
        nv.zones = oud.zones ?? {};
        // De deuren en ramen gaan mee; wat niet meer op een muur staat, valt bij het bewaren weg (de vorige bron houdt ze).
        nv.openingen = oud.openingen ?? [];
        ordenen(nv);
        st.vloeren[e.id] = nv;
      }
      if (opnieuw) onthoudBegin();
      st.kies = null;
      zetKijk(zoomDoel());
      klaar();
    }
    /** Een lamp met een eigen soort: een lamp van een groep, of een losse lamp; niet de groep die zijn lampen toont. */
    function isLamp(a) {
      return a?.soort === 'licht' && (a.groep ? groepApart(a) : !(a.apart && st.apparaten.some((x) => x.groep === a.id)));
    }
    /** Of de lampen van de groep van deze lamp apart staan (besluit 403); een lamp waarvan de groep er niet is, staat los. */
    function groepApart(lamp) {
      const g = st.apparaten.find((x) => x.id === lamp.groep);
      return !g || !!g.apart;
    }
    /** Een lampgroep als één lamp, of zijn lampen elk apart in de tekening en op Thuis (besluit 403). */
    function zetApart(id, apart) {
      // Vanuit het blad van een lamp van de groep (0.306.2) gaat het om de groep van die lamp.
      const x = st.apparaten.find((y) => y.id === id);
      const g = x?.groep ? st.apparaten.find((y) => y.id === x.groep) : x;
      if (!g?.leden?.length || !!g.apart === apart) return;
      stap();
      if (apart) {
        g.apart = true;
        // Een lamp zonder eigen plek begint in de kamer van de groep, niet op een oude plek van vroeger (0.306.2).
        if (g.kamer) for (const l of st.apparaten) if (l.groep === g.id && !l.plek) l.kamer = g.kamer;
      } else delete g.apart;
      st.kies = { soort: 'apparaat', id: g.id };
      klaar();
    }
    /** Wat voor lamp het is (besluit 373): plafonnière, plafondspot, staande lamp of wandlamp. Aan en uit blijft de groep. */
    function zetLamp(id, soort) {
      const dev = st.apparaten.find((x) => x.id === id);
      if (!isLamp(dev) || dev.lamp === soort) return;
      stap();
      dev.lamp = soort;
      st.kies = { soort: 'apparaat', id };
      klaar();
    }
    function zetApparaat(id, kamer, plek) {
      const dev = st.apparaten.find((x) => x.id === id);
      if (!dev) return;
      stap();
      dev.kamer = kamer;
      delete dev.vliering;
      if (plek) dev.plek = plek;
      else {
        delete dev.plek;
        // Zonder plek hangt een screen niet meer voor een raam, en zit een sensor niet meer op een deur (besluit 403).
        delete dev.raam;
      }
      st.wapen = null;
      const w = kamerPlek()[kamer];
      if (w && w.etage !== st.etage) {
        st.etage = w.etage;
        st.zoom = null;
      }
      st.kies = { soort: 'apparaat', id };
      klaar();
    }
    function kiesIndeling(i) {
      const e = etageVan(st.etage);
      const lijst = indelingen(huis.kamers.filter((x) => x.etage === st.etage), e.blokken);
      if (!lijst[i]) return;
      stap();
      st.vloeren[st.etage] = vloerUitIndeling(huis.maat, e.blokken, lijst[i].bomen);
      st.kies = null;
      klaar();
    }
    /** De muren van de etage eronder overnemen, zonder namen. */
    function zoalsBeneden() {
      const e = onder();
      if (!e) return;
      stap();
      const v = vloer();
      const b = st.vloeren[e.id];
      const om = {};
      for (let i = 0; i < v.cel.length; i++) {
        if (v.cel[i] === BUITEN || b.cel[i] === BUITEN) continue;
        om[b.cel[i]] ??= v.volg++;
        v.cel[i] = om[b.cel[i]];
      }
      const houd = { ...v.ruimtes };
      v.ruimtes = {};
      for (const id of new Set(v.cel)) if (id !== BUITEN) v.ruimtes[id] = Object.values(om).includes(id) ? {} : (houd[id] ?? {});
      ordenen(v);
      st.kies = null;
      klaar();
    }
    function leeg() {
      stap();
      st.vloeren[st.etage] = nieuweVloer(huis.maat, etageVan(st.etage).blokken);
      st.kies = null;
      klaar();
    }
    /** Buiten opnieuw vanaf de kaart (20 november 2026, Ricardo): het erf, het huis en de gebouwen zoals de eerste keer; Stap terug haalt het terug. */
    function vanKaart() {
      const e = etageVan(st.etage);
      if (!e?.buiten) return;
      stap();
      st.vloeren[e.id] = huis.begin?.[e.id] ? vloerUitIndeling(huis.maat, e.blokken, huis.begin[e.id]) : nieuweVloer(huis.maat, e.blokken);
      // Net van de kaart, dus het past: de vraag of het huis nog klopt op het erf hoort hier niet.
      herstelErf();
      if (st.grens) grensVul(st.grens.punten);
      st.erfMis = false;
      beginBewaard = true;
      st.kies = null;
      st.zoom = null;
      klaar();
    }

    const t = {
      CEL,
      huis,
      st,
      kamers,
      op: (f) => luisteraars.push(f),
      /** Het blad en de rest opnieuw, als de pagina iets veranderde (de kaarten zoeken). */
      ververs: () => meld(),
      teken,
      pasAan,
      vloer,
      maten: () => maten(vloer()),
      omtrek: () => omtrek(vloer()),
      naamVan,
      soortVan,
      buren,
      muurKanten,
      apparaatPunten,
      plekNaam,
      kamerPlek,
      naamIn,
      laagGroep,
      laagVrij,
      bezig: () => actie,
      heelHuis,
      // De erfgrens (stap 7): naar een andere bron, eromheen, weghalen wat erbuiten ligt, een rand op lengte.
      kiesGrens,
      grensEromheen,
      haalBuitenWeg,
      buitenDeGrens,
      grensRandLengte,
      /** Naar een andere pagina (de app): `verborgen`, of `apparaat` met { id, kamer }. Weg in de schets. */
      naar: opties.naar ?? null,
      /**
       * Stap 3 (Kamers en indeling weg): de indeling van de pagina, als die er is. `gegevens()` geeft wat de
       * bladen tonen (etage, buiten, soorten, verborgen), `doe(actie, waarde)` bewaart. Zonder (de schets) geen bladen.
       */
      indeling: opties.indeling ?? null,
      /** Vaste vakken (het huis op het erf): niet in de lijsten. */
      vast: opties.vast ?? [],
      /** Nu bewaren, ook zonder dat er iets veranderde: wat de kaart voorstelde, klopt (19 november 2026). */
      bewaarNu() {
        beginBewaard = true;
        bewaar();
        meld();
      },
      /** Een blad van de indeling tonen, of weer weg (null). */
      toonBlad(naam) {
        st.blad = naam ? { naam, etage: st.etage, stand: st.stand } : null;
        st.kies = null;
        meld();
      },
      /** Stap 4: de kaarten vragen (na de melding), als de pagina dat kan. */
      kijk: opties.kijk ?? null,
      /** Stap 5: hoe je begint (kaart, zelf, standaard), als de pagina dat kan. */
      manier: opties.manier ?? null,
      metOpeningen,
      openingMuur: (o) => openingMuur(vloer(), o),
      /** Een deur, raam of voordeur op de gekozen muur, waar je tikte. */
      plaatsOpening(soort) {
        const kz = st.kies;
        if (kz?.soort !== 'muur' || !kz.run) return;
        const run = kz.run;
        const w = Math.min(OPENING_BREED[soort] ?? 9, run.tot - run.van - 2);
        if (w < 5) return;
        const mid = kz.bij ?? (run.van + run.tot) / 2;
        const van = Math.round(klem(mid - w / 2, run.van + 1, run.tot - 1 - w));
        const v = vloer();
        stap();
        const lijst = v.openingen ?? [];
        const id = `o${Math.max(0, ...lijst.map((o) => Number(o.id.slice(1)) || 0)) + 1}`;
        v.openingen = [...lijst, { id, soort, as: run.as, op: run.op, van, tot: van + w }];
        st.kies = { soort: 'opening', id };
        // Een voordeur erbij: de deurbel komt ernaast, als hij nog geen plek had.
        if (soort === 'voordeur') deurbelBijVoordeur();
        klaar();
      },
      /** De gekozen opening een andere soort, scharnier, kant of schuifrichting (20 november 2026). */
      openingZet(wat, w) {
        const v = vloer();
        const o = (v.openingen ?? []).find((x) => x.id === st.kies?.id);
        if (!o) return;
        stap();
        if (wat === 'soort' && OPENING_SOORTEN.includes(w)) {
          const was = o.soort;
          o.soort = w;
          // Breder of smaller als de soort een andere maat heeft, om het midden, binnen de muur.
          const run = muurVan(v, o);
          if (run && (OPENING_BREED[w] ?? 9) !== (OPENING_BREED[was] ?? 9)) {
            const bw = Math.min(OPENING_BREED[w] ?? 9, run.tot - run.van - 2);
            const van = Math.round(klem((o.van + o.tot) / 2 - bw / 2, run.van + 1, run.tot - 1 - bw));
            o.van = van;
            o.tot = van + bw;
          }
          // Een screen hangt alleen voor een raam; een sensor blijft op zijn deur of raam (besluit 403).
          if (w !== 'raam') for (const a of st.apparaten) if (a.raam === o.id && a.soort === 'screen') delete a.raam;
          if (w === 'voordeur') deurbelBijVoordeur();
        } else if (wat === 'scharnier' && (w === 'van' || w === 'tot')) o.scharnier = w;
        else if (wat === 'kant' && (w === '1' || w === '-1')) o.kant = Number(w);
        else if (wat === 'schuift' && (w === 'van' || w === 'tot')) o.schuift = w;
        klaar();
      },
      openingKant: (o) => o.kant ?? openingBinnen(vloer(), o),
      openingBinnen: (o) => openingBinnen(vloer(), o),
      /** De gekozen opening breder (+1) of smaller (-1), tien centimeter per stap, om zijn midden. */
      openingBreed(d) {
        const v = vloer();
        const o = (v.openingen ?? []).find((x) => x.id === st.kies?.id);
        const run = o && muurVan(v, o);
        if (!run) return;
        const w = klem(o.tot - o.van + d, 5, Math.min(40, run.tot - run.van - 2));
        const van = Math.round(klem((o.van + o.tot) / 2 - w / 2, run.van + 1, run.tot - 1 - w));
        if (w === o.tot - o.van && van === o.van) return;
        stap();
        o.van = van;
        o.tot = van + w;
        klaar();
      },
      /** Een radiator erbij in een kamer (besluit 333): hij komt onder het dichtstbijzijnde raam; weghalen gaat met Verbergen. */
      radiatorErbij(kamer) {
        if (!kamer) return;
        stap();
        const nrs = st.apparaten.filter((a) => a.id.startsWith(`radiator:${kamer}:`)).map((a) => Number(a.id.split(':')[2]) || 0);
        st.apparaten.push({ id: `radiator:${kamer}:${Math.max(1, ...nrs) + 1}`, naam: T('ht.app.radiator'), soort: 'radiator', kamer });
        klaar();
      },
      openingWeg() {
        const v = vloer();
        const id = st.kies?.id;
        if (!(v.openingen ?? []).some((x) => x.id === id)) return;
        stap();
        v.openingen = v.openingen.filter((x) => x.id !== id);
        for (const a of st.apparaten) if (a.raam === id) delete a.raam;
        st.kies = null;
        klaar();
      },
      /** De trap in een ruimte: naar welke kant hij omhoog gaat. */
      zetTrap(id, richting) {
        const r = vloer().ruimtes[id];
        if (!r || !TRAP_RICHTING[richting]) return;
        stap();
        r.omhoog = richting;
        klaar();
      },
      /** Wat onder de trap zit: niets (''), trapkast, meterkast of een kamer. */
      zetTrapOnder(id, wat) {
        const r = vloer().ruimtes[id];
        if (!r) return;
        stap();
        if (wat) r.onder = wat;
        else delete r.onder;
        klaar();
      },
      /** 0.185.0: een gebouw van de kaart erbij ({ erbij, soort }) of weg ({ weg }); de pagina bewaart en laadt opnieuw. */
      gebouw: opties.gebouw ?? null,
      /** Ronde 2 versie 2: de straat aan een kant zetten; de pagina bewaart en laadt opnieuw. */
      straat: opties.straat ?? null,
      /** Ronde 2: het afdak gezien (het label Nieuw gaat weg). */
      afdakZie() {
        afdakZie();
        teken();
      },
      afdakVak,
      overstek,
      maatVan,
      omgeving,
      /** Een gebouw weg: zijn ruitjes op de begane grond worden weer buiten, en de tekening wordt bewaard. */
      blokWeg(id) {
        const b = bijBlokken().find((q) => q.id === id);
        const beneden = huis.beneden ?? huis.etages.at(-1)?.id;
        const v = b && st.vloeren[beneden];
        if (!v) return;
        stap();
        const rest = huis.etages.find((e) => e.id === beneden).blokken.filter((q) => q.id !== id);
        const inRest = (x, y) => rest.some((q) => x >= MARGE + q.u / CEL && x < MARGE + (q.u + q.b) / CEL && y >= MARGE + q.v / CEL && y < MARGE + (q.v + q.d) / CEL);
        for (let y = Math.round(MARGE + b.v / CEL); y < Math.round(MARGE + (b.v + b.d) / CEL); y++) for (let x = Math.round(MARGE + b.u / CEL); x < Math.round(MARGE + (b.u + b.b) / CEL); x++) if (!inRest(x, y)) v.cel[y * v.W + x] = BUITEN;
        ordenen(v);
        st.kies = null;
        klaar();
      },
      zetStand(s) {
        // Een appartement met verdiepingen erboven heeft geen eigen dak (20 november 2026): dan naar Vorm.
        if (s === 'dak' && global.woningDeel && !global.woningDeel.eigenDak(huis.woning)) s = 'vorm';
        // Vorm en het huis in 3D gaan over het huis zelf: vanaf buiten naar de begane grond.
        if ((s === 'vorm' || s === 'huis') && etageVan(st.etage)?.buiten) st.etage = huis.beneden ?? huis.etages.filter((e) => !e.buiten).at(-1)?.id;
        // Dak (stap 4 punt 3): de etage onder het dak, als je niet al op een etage onder het schuine dak stond.
        if (s === 'dak' && !kapelEtages().includes(st.etage)) st.etage = dakEtage() ?? st.etage;
        st.kapelErbij = null;
        st.stand = s;
        st.kies = null;
        st.wapen = null;
        st.zoom = null;
        st.eigen = null;
        kijkNaar(zoomDoel());
        meld();
      },
      zetEtage(id) {
        st.etage = id;
        if (etageVan(id)?.buiten && (st.stand === 'vorm' || st.stand === 'huis' || st.stand === 'dak')) st.stand = 'kamers';
        // Bij Huis zet een etage aantikken die etage open, ook als het huis dicht was.
        if (st.stand === 'huis') st.dicht = false;
        st.kies = null;
        st.wapen = null;
        st.zoom = null;
        kijkNaar(zoomDoel(), true);
        meld();
      },
      kies(k2) {
        st.kies = k2;
        teken();
        meld();
      },
      /** De buitenmuur het dichtst bij een plek op het scherm, tot zoveel beeldpunten ervandaan. */
      buitenmuurBij: (clientX, clientY, px) => gebaarDeel.buitenmuurBij(punt({ clientX, clientY }), px),
      wapen(w) {
        st.wapen = w;
        st.kies = null;
        teken();
        meld();
      },
      zoom(id) {
        st.zoom = id;
        st.eigen = null;
        if (id != null) st.kies = { soort: 'ruimte', id };
        kijkNaar(zoomDoel());
        meld();
      },
      noem,
      vak: nieuwVak,
      deelErbij,
      erfBijHuis,
      erfNaarHuis,
      inDeel,
      naarKamers,
      deelVan,
      /** Naar Dak met dit deel gekozen (besluit 374): daar staan zijn dak en zijn hoogte. */
      naarDak(id) {
        t.zetStand('dak');
        // Een deel staat op de begane grond; daar is het te zien en aan te tikken.
        st.etage = benedenId();
        st.kies = { soort: 'blok', id };
        kijkNaar(zoomDoel());
        teken();
        meld();
      },
      /** Het vak dat net bij Vorm getekend is, in meters (besluit 373), of null. */
      nieuwVorm: () => (st.kies?.soort === 'nieuw' && st.nieuwVorm ? { b: r1((st.nieuwVorm.x1 - st.nieuwVorm.x0) * CEL), d: r1((st.nieuwVorm.y1 - st.nieuwVorm.y0) * CEL) } : null),
      haalWeg,
      stappen,
      zetStappen,
      /** Een kamer die naar een andere etage verhuisde: zijn vak van eerst houdt geen naam over. */
      losVanKamer(kamer) {
        for (const [e, vl] of Object.entries(st.vloeren)) {
          const { naam = null } = huis.begin?.[e]?.erf ?? {};
          for (const [id, r] of Object.entries(vl.ruimtes)) if (r.kamer?.split('~')[0] === kamer) vl.ruimtes[id] = naam ? { naam } : {};
        }
      },
      kiesBron,
      /** Het huis op het erf weer gelijk aan de vorm (stap 1): alleen na een keuze, met stap terug. */
      pasErfAan() {
        stap();
        herstelErf();
        st.erfMis = false;
        klaar();
      },
      /** Laat zo: de vraag gaat weg tot de pagina opnieuw opent; er verandert niets. */
      laatErf() {
        st.erfMis = false;
        meld();
      },
      /** Of een gebouw bij Vorm op het erf staat (20 november 2026), en de etage Buiten. */
      opErf: (id) => opErfBlokken().some((q) => q.id === id),
      erfEtage: () => huis.etages.find((e) => e.buiten)?.id ?? null,
      buurVoor: (id) => buurVoor(vloer(), id),
      verplaatsbaar: (id) => verplaatsbaar(vloer(), id),
      zones: () => zonesOp(vloer()),
      /** In welke zone een apparaat staat: aan welke kant van de stippellijn. */
      zetLamp,
      zetApart,
      zoneVan(p) {
        const zz = zonesOp(vloer()).find((x) => x.id === p.ruimte);
        return zz ? (zz.namen[(zz.z.as === 'x' ? p.x : p.y) < zz.z.op ? 0 : 1] ?? null) : null;
      },
      bronPlaatje: (id, b, h) => klein(nieuweVloer(huis.maat, huis.bronnen[id].blokken), kamers, b, h),
      MARGE,
      voegSamen,
      muurWeg,
      grensKanten,
      grensIsOpen,
      grensOpen,
      ruimteDelen,
      muurZet,
      muurErboven,
      zetApparaat,
      kiesIndeling,
      zoalsBeneden,
      leeg,
      vanKaart,
      /* Het dak en de dakkapellen (stap 4 punt 3). */
      dakMaat,
      dakEtage,
      kapelEtages,
      laagStrook,
      vloerHoogte,
      hoofdBlok,
      opBuurMuur,
      buurKantVan,
      kapelErbij() {
        const m = dakMaat();
        if (!m) return;
        const strook = laagStrook(st.etage);
        st.kapelErbij = { kant: strook[1] >= strook[0] ? 1 : 0, etage: kapelEtages().includes(st.etage) ? st.etage : dakEtage() };
        st.kies = null;
        teken();
        meld();
      },
      kapelKeus(wat, w) {
        if (!st.kapelErbij) return;
        st.kapelErbij = { ...st.kapelErbij, [wat]: wat === 'kant' ? Number(w) : w };
        meld();
      },
      kapelZet() {
        const m = dakMaat();
        const keus = st.kapelErbij;
        if (!m || !keus) return;
        const breed = r1(Math.min(3, Math.max(0.6, m.la - 1)));
        const van = r1((m.la - breed) / 2);
        const diep = r1(Math.max(0.5, Math.min(2, m.naar[keus.kant] - 0.6)));
        st.kapellen.push({ kant: keus.kant, van, tot: r1(van + breed), diep, etage: keus.etage === dakEtage() ? null : keus.etage });
        st.kapelErbij = null;
        if (st.etage !== (keus.etage ?? dakEtage())) st.etage = keus.etage ?? dakEtage();
        st.kies = { soort: 'kapel', i: st.kapellen.length - 1 };
        kapelBewaar();
        teken();
        meld();
      },
      kapelNiet() {
        st.kapelErbij = null;
        meld();
      },
      kapelAnders(i, wat, d) {
        const m = dakMaat();
        const kk = st.kapellen[i];
        if (!m || !kk) return;
        if (wat === 'kant') kk.kant = kk.kant === 0 ? 1 : 0;
        else if (wat === 'etage') {
          const lijst = kapelEtages();
          const nu = kk.etage ?? dakEtage();
          const volgende = lijst[(lijst.indexOf(nu) + 1) % Math.max(1, lijst.length)] ?? nu;
          kk.etage = volgende === dakEtage() ? null : volgende;
          st.etage = volgende;
        } else if (wat === 'breed') {
          const breed = klem(r1(kk.tot - kk.van + d), 0.6, m.la);
          kk.tot = r1(Math.min(m.la, kk.van + breed));
          kk.van = r1(kk.tot - breed);
        } else if (wat === 'diep') kk.diep = r1(klem(kk.diep + d, 0.5, Math.max(0.5, m.naar[kk.kant] - 0.3)));
        kapelBewaar();
        teken();
        meld();
      },
      kapelWeg(i) {
        st.kapellen.splice(i, 1);
        st.kies = null;
        kapelBewaar();
        teken();
        meld();
      },
      indelingen: () => indelingen(huis.kamers.filter((x) => x.etage === st.etage), etageVan(st.etage).blokken),
      plaatje: (i, b, h) => {
        const e = etageVan(st.etage);
        const lijst = indelingen(huis.kamers.filter((x) => x.etage === st.etage), e.blokken);
        return lijst[i] ? klein(vloerUitIndeling(huis.maat, e.blokken, lijst[i].bomen), kamers, b, h) : '';
      },
      /** Nog niets ingedeeld: elke ruimte is nog een heel blok zonder naam. */
      isLeeg: () => !etageVan(st.etage)?.buiten && Object.values(vloer().ruimtes).every((r) => !r.kamer && !r.naam) && Object.keys(vloer().ruimtes).length <= etageVan(st.etage).blokken.length,
      terug() {
        const f = st.terug.pop();
        if (!f) return;
        st.vooruit.push(foto());
        zetFoto(f);
        st.zoom = null;
        zetKijk(zoomDoel());
        klaar();
      },
      vooruit() {
        const f = st.vooruit.pop();
        if (!f) return;
        st.terug.push(foto());
        zetFoto(f);
        st.zoom = null;
        zetKijk(zoomDoel());
        klaar();
      },
      /** Hoeveel er boven in beeld bedekt is (een kaart met een vraag), in pixels. */
      zetBoven(px) {
        const nieuw = Math.round(px);
        if (Math.abs(nieuw - bedekt) < 2) return;
        bedekt = nieuw;
        if (st.eigen || st.zoom != null || actie?.type) return;
        zetKijk(zoomDoel());
        teken();
      },
      opnieuw() {
        stap();
        begin();
        st.kies = null;
        st.zoom = null;
        zetKijk(zoomDoel());
        klaar();
      },
      /** Een deur of raam vlak bij een punt op het scherm, binnen 80 cm (besluit 403): voor een raam- of deursensor. */
      deurOp(clientX, clientY) {
        const p = punt({ clientX, clientY });
        const v = vloer();
        let best = null;
        for (const o of v.openingen ?? []) {
          if (!openingMuur(v, o)) continue;
          const dw = Math.abs((o.as === 'x' ? p.x : p.y) - o.op);
          const l = o.as === 'x' ? p.y : p.x;
          const d = Math.hypot(dw, Math.max(0, o.van - l, l - o.tot));
          if (d <= 8 && (!best || d < best.d)) best = { d, o };
        }
        return best?.o ?? null;
      },
      /** Een raam- of deursensor op een deur of raam (besluit 403): binnen ertegenaan, in de kamer aan die kant. */
      zetOpDeur(id, o) {
        const dev = st.apparaten.find((x) => x.id === id);
        const v = vloer();
        if (!dev || !o) return;
        const kant = openingBinnen(v, o);
        const mid = (o.van + o.tot) / 2;
        const plek = o.as === 'x' ? { etage: st.etage, x: o.op + kant * 2, y: mid } : { etage: st.etage, x: mid, y: o.op + kant * 2 };
        const ri = ruimteOp(v, plek.x, plek.y);
        const kamer = ri !== BUITEN ? v.ruimtes[ri]?.kamer : null;
        if (!kamer) return;
        stap();
        dev.kamer = kamer;
        delete dev.vliering;
        dev.plek = plek;
        dev.raam = o.id;
        st.wapen = null;
        st.kies = { soort: 'apparaat', id };
        klaar();
      },
      /** Voor iets dat van buiten de tekening wordt gesleept (een apparaat uit de strook): wat ligt daar. */
      plekOp(clientX, clientY) {
        const p = punt({ clientX, clientY });
        const id = ruimteOp(vloer(), p.x, p.y);
        return id !== BUITEN && vloer().ruimtes[id]?.kamer ? { ruimte: id, kamer: vloer().ruimtes[id].kamer, plek: { etage: st.etage, x: p.x, y: p.y } } : null;
      },
      zweef(clientX, clientY, sensor = false) {
        const w = clientX == null ? null : t.plekOp(clientX, clientY);
        const doel = w?.ruimte ?? null;
        // Een raam- of deursensor (besluit 403): elke deur en elk raam licht op, de dichtstbijzijnde het sterkst.
        const o = sensor && clientX != null && metOpeningen ? t.deurOp(clientX, clientY) : null;
        if ((actie?.doel ?? null) === doel && (actie?.kandidaat?.o ?? null) === o && !!actie?.sensor === (sensor && clientX != null)) return;
        actie = doel == null && !o && !(sensor && clientX != null) ? null : { type: 'zweef', doel, kandidaat: o ? { o } : {}, ...(sensor && clientX != null ? { sensor: true } : {}) };
        teken();
      },
    };
    requestAnimationFrame(pasAan);
    return t;
  }

  /* ================================================================ het blad ernaast */

  /* ---------- de straat en wat de plattegrond weet (ronde 2 versie 2, schets Wand-Huis-Kaarten #straat en #buitenland) */
  const { kapKant, kapHoogte, kapPalen, kapDozen, isSchuur } = global.htVloer;
  global.huistekenen = { kapKant, kapHoogte, kapPalen, kapDozen, isSchuur, maak, paneel, stapel, strook, uitleg, CEL, MARGE, BUITEN, randen, isMuur, isOpen, maten, afdruk, onthoud, omtrek, TINT, SOORT_TINT, APP_KLEUR, muurDelen, openingBinnen, TRAP_RICHTING };
})(typeof window !== 'undefined' ? window : globalThis);
