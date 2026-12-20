/*
 * Wat SunArc per soort vond, en wat daarvan nieuw is: de lijst van Apparaat
 * toevoegen en het getal op de knop Toevoegen bij Apparaten. Eén bron, zodat het
 * getal altijd klopt met Nieuw gevonden: eerst telde de knop ook een verborgen
 * laadpaal mee, die bij Toevoegen bij Verborgen staat.
 *
 * `toevoeglijst(bron)` krijgt de antwoorden van de dienst en onthoudt niets.
 */
(function (global) {
  'use strict';
  if (global.toevoeglijst) return;

  const t = (k, p) => global.t(k, p);

  /** De soorten in de volgorde van Apparaten, met hun icoon. */
  const ORDE = [
    ['klimaat', 'airco'],
    ['licht', 'lamp'],
    ['zonwering', 'screen'],
    ['cameras', 'camera'],
    ['water', 'boiler'],
    ['witgoed', 'witgoed'],
    ['auto', 'auto'],
    ['energie', 'batterij'],
    ['stekkers', 'stekker'],
    ['schakelaars', 'apparaat'],
    ['sensoren', 'beweging'],
  ];
  const WITGOED = new Set(['wasmachine', 'droger', 'vaatwasser', 'wasdroger']);
  const WATER = new Set(['boiler', 'jacuzzi']);

  const schakelaarZin = (s) => (s.ir ? t('toev.ir', { n: s.knoppen.length }) : s.knoppen.length > 1 ? t('toev.schakelaarKnoppen', { n: s.knoppen.length }) : t('toev.schakelaar'));

  /**
   * @param {{ huisData: any, aansluiting: any, schakelaars: any[], stekkers: any[], buffers: any[], losse?: any }} bron
   *   api/huis, api/aansluiting, de schakelaars, de slimme stekkers, de warmtebuffers van api/state, en de losse laadpalen.
   */
  function toevoeglijst({ huisData, aansluiting, schakelaars, stekkers, buffers, losse }) {
    /** Alle kamers, ook wat de bewoner verborg (besluit 362): een apparaat daar is niet nieuw. */
    const alleRuimtes = () => [...(huisData?.etages ?? []).flatMap((e) => e.ruimtes ?? []), ...(huisData?.verborgenKamers ?? [])];
    /** De ruimte waar een apparaat staat, of null. */
    function ruimteVan(id) {
      for (const r of alleRuimtes()) if ((r.apparaten ?? []).some((a) => a.id === id || a.actuatorId === id)) return r;
      return null;
    }
    const zonderKamer = () => new Set((huisData?.zonderRuimte ?? []).map((d) => d.id));
    const isStekker = (id) => /^stekker-/.test(id) || stekkers.some((x) => x.id === id) || buffers.some((b) => b.id === id && b.soort === 'stekker') || (aansluiting?.gevonden?.apparaten ?? []).some((a) => a.id === id && a.soort === 'stekker');
    const bijSchakelaar = () => new Set(schakelaars.flatMap((x) => [x.keuze?.stekker, x.opZonId]).filter(Boolean));
    const plekZin = (id, nieuwZin = t('toev.nogGeenKamer')) => ruimteVan(id)?.naam ?? nieuwZin;

    /**
     * Wat SunArc van een soort vond: { id, naam, icoon, zin, nieuw, wat }. `wat` zegt
     * welke regels het blad krijgt: stekker, witgoed, buffer, klimaat, licht, laden,
     * accu of schakelaar.
     */
    function itemsVan(soort) {
      const zonder = zonderKamer();
      const opZon = aansluiting?.antwoorden?.opZon ?? {};
      const vast = new Set((aansluiting?.configuratie?.apparaten ?? []).map((x) => x.id));
      const uit = [];
      const huisSoort = (s, icoon, wat, past = (a) => a.soort === s) => {
        // Een thermostaat of radiatorknop met zijn eigen icoon, niet dat van een airco.
        const ik = (a) => (s !== 'klimaat' ? icoon : a.klimaat?.kanKoelen ? 'airco' : a.radiatorknop ? 'verwarming' : 'klimaat');
        for (const r of alleRuimtes()) for (const a of r.apparaten ?? []) if (past(a)) uit.push({ id: a.id, naam: a.naam, icoon: ik(a), zin: r.naam, nieuw: false, wat });
        for (const d of huisData?.zonderRuimte ?? []) if (past(d)) uit.push({ id: d.id, naam: d.naam, icoon: ik(d), zin: t('toev.nogGeenKamer'), nieuw: true, wat });
      };
      if (soort === 'klimaat') huisSoort('klimaat', 'airco', 'klimaat');
      else if (soort === 'licht') huisSoort('licht', 'lamp', 'licht');
      // Zonwering, camera's en sensoren (besluit 422): zoals bij Apparaten, uit het huis.
      else if (soort === 'zonwering') huisSoort('screen', 'screen', 'zonwering');
      else if (soort === 'cameras') huisSoort('camera', 'camera', 'camera');
      else if (soort === 'sensoren') huisSoort('sensor', 'beweging', 'sensor', (a) => a.sensor === true);
      else if (soort === 'water') {
        for (const b of buffers) if (b.soort !== 'stekker') uit.push({ id: b.id, naam: b.naam, icoon: b.soort === 'jacuzzi' ? 'jacuzzi' : 'boiler', zin: plekZin(b.id, b.kop ?? ''), nieuw: false, wat: 'buffer' });
        for (const g of aansluiting?.gevonden?.apparaten ?? []) {
          if (!WATER.has(g.soort) || uit.some((x) => x.id === g.id)) continue;
          uit.push({ id: g.id, naam: g.naam, icoon: g.soort === 'jacuzzi' ? 'jacuzzi' : 'boiler', zin: plekZin(g.id), nieuw: !ruimteVan(g.id) && opZon[g.id] !== true, wat: 'buffer' });
        }
      } else if (soort === 'witgoed') {
        const alle = [...(aansluiting?.configuratie?.apparaten ?? []).filter((x) => !isStekker(x.id)), ...(aansluiting?.gevonden?.apparaten ?? []).filter((g) => WITGOED.has(g.soort))];
        for (const g of alle) {
          if (uit.some((x) => x.id === g.id)) continue;
          const zon = vast.has(g.id) || opZon[g.id] === true;
          uit.push({ id: g.id, naam: g.naam, icoon: 'witgoed', zin: [plekZin(g.id), zon ? t('w.opZon2') : null].filter(Boolean).join(' · '), nieuw: !zon && !vast.has(g.id) && !ruimteVan(g.id), wat: 'witgoed', opZon: zon });
        }
      } else if (soort === 'auto') {
        // Wat SunArc vond, doet mee; wat je verborg, staat bij Verborgen (stap 4).
        for (const d of aansluiting?.laden?.apparaten ?? []) if (d.aan) uit.push({ id: d.id, naam: d.naam, icoon: d.rol === 'laadpaal' ? 'laadpaal' : 'auto', zin: t(`laden.rol.${d.rol}`), nieuw: false, wat: 'laden' });
      } else if (soort === 'energie') {
        for (const d of aansluiting?.accu?.apparaten ?? []) if (d.aan) uit.push({ id: d.id, naam: d.naam, icoon: 'batterij', zin: t('apparaten.soort.energie'), nieuw: false, wat: 'accu' });
      } else if (soort === 'stekkers') {
        const bij = bijSchakelaar();
        const ids = new Set();
        for (const g of aansluiting?.gevonden?.apparaten ?? []) if (g.soort === 'stekker') ids.add(g.id);
        for (const b of buffers) if (b.soort === 'stekker') ids.add(b.id);
        // De slimme stekkers van api/stekker: ook die al op zon staan uit het instellingenbestand, zoals een ontvochtiger.
        for (const st of stekkers) ids.add(st.id);
        for (const d of huisData?.zonderRuimte ?? []) if (isStekker(d.id)) ids.add(d.id);
        for (const id of ids) {
          if (bij.has(id)) continue;
          const naam = (aansluiting?.gevonden?.apparaten ?? []).find((x) => x.id === id)?.naam ?? buffers.find((x) => x.id === id)?.naam ?? stekkers.find((x) => x.id === id)?.naam ?? (huisData?.zonderRuimte ?? []).find((x) => x.id === id)?.naam ?? id;
          const zon = opZon[id] === true || buffers.some((b) => b.id === id && b.soort === 'stekker');
          uit.push({ id, naam, icoon: 'stekker', zin: [plekZin(id), zon ? t('w.opZon2') : null].filter(Boolean).join(' · '), nieuw: zonder.has(id), wat: 'stekker' });
        }
      } else if (soort === 'schakelaars') {
        for (const s of schakelaars) uit.push({ id: s.id, naam: s.keuze?.naam || s.naam, icoon: s.ir ? 'warm' : 'apparaat', zin: s.keuze ? `${schakelaarZin(s)} · ${t(`toev.wat.${s.keuze.wat}`)}` : `${schakelaarZin(s)} · ${t('toev.nietIngesteld')}`, nieuw: !s.keuze, wat: 'schakelaar' });
      } else if (soort === 'losse') {
        for (const [id, l] of Object.entries(losse?.laadpalen ?? {})) uit.push({ id, naam: l.naam, icoon: 'laadpaal', zin: t('toev.losse.n', { n: l.sensoren.length }), nieuw: false, wat: 'losse' });
      } else if (soort === 'anders') {
        // Zonder kamer en van geen soort hierboven: alleen bij Nieuw gevonden, met Waar en Verbergen.
        // Witgoed staat ook in het huis, en heeft zijn eigen soort: anders telt het twee keer.
        const witgoed = new Set(itemsVan('witgoed').map((x) => x.id));
        for (const d of huisData?.zonderRuimte ?? []) if (!['klimaat', 'licht', 'screen', 'camera'].includes(d.soort) && d.sensor !== true && !isStekker(d.id) && !witgoed.has(d.id)) uit.push({ id: d.id, naam: d.naam, icoon: 'apparaat', zin: t('toev.nogGeenKamer'), nieuw: true, wat: 'buffer' });
      }
      // Verborgen (bij Toevoegen of in Je huis) staat nergens, ook niet als het in een andere lijst van de dienst nog voorkomt.
      const verborgen = new Set((huisData?.verborgen ?? []).map((d) => d.id));
      return uit.filter((x) => !verborgen.has(x.id));
    }

    /** Alles wat nieuw is, van elke soort, met de soort erbij. */
    function nieuwAlles() {
      return [...ORDE.map(([s]) => s), 'anders'].flatMap((s) => itemsVan(s).filter((x) => x.nieuw).map((x) => ({ ...x, soort: s })));
    }

    return { itemsVan, nieuwAlles, ruimteVan, zonderKamer };
  }

  global.toevoeglijst = Object.assign(toevoeglijst, { ORDE, schakelaarZin });
})(window);
