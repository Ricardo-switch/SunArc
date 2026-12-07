/*
 * Een radiatorknop verwarmt pas als de cv brandt, en zones in de zinnen (schets,
 * 7 december 2026), voor Wand-Thuis-Cv en Tel-Thuis-Cv. Bouwt verder op de
 * schets Wat SunArc doet (thuis-doet.js) met dezelfde achtergrond en strook.
 *
 * Aanleiding: om 05:44 zei Thuis "De woonkamer wordt verwarmd" terwijl de Nest
 * uit stond. De radiatorknop in de keuken stond op 20° bij 19,3°, zette zijn
 * klep open en meldde "verwarmt". Maar een knop maakt geen warmte: zonder de
 * Nest brandt de cv niet en blijft de radiator koud.
 *
 * Wat anders is dan nu:
 * - **Een radiatorknop verwarmt pas als de cv brandt**, dus als de thermostaat
 *   die de ketel aanzet (de Nest) zegt dat hij stookt. Staat de klep open en
 *   brandt de cv niet, dan zegt de knop "Klep open, de cv brandt niet". Dat telt
 *   niet als verwarmen: niet in de kop, niet in de strook, niet in de tekening
 *   (de radiator blijft koud).
 * - **Zones in de zinnen.** Een zone van een kamer (besluit 306, 372) heeft
 *   een eigen naam en meestal een eigen meter (de knop meet zelf). De kop en de
 *   zin noemen de zone: "De woonkamer en de keuken worden verwarmd". In het blad
 *   staat de zone als eigen regel onder haar kamer. Een zone "Met de kamer"
 *   regelt mee met de kamer; dat verandert de regeling niet.
 * - **Een knop die wacht.** Zet je een knop met de hand hoger terwijl beneden
 *   alles op temperatuur is, dan brandt de cv niet en wacht de kamer. Thuis
 *   zegt dat, en waarom. Zelf de Nest hoger zetten (de ketelvraag) komt pas als
 *   SunArc je klimaat schakelt (stap B).
 *
 * De achtergrond is die van Wat SunArc doet (voorbeeldhuis, 10:15); de getallen
 * zijn die van het huis van Ricardo, met de keuken als zone van de woonkamer.
 *
 * Hash: de stand, en -blad voor het blad Wat SunArc doet.
 *   #nu         zoals het nu is: de knop telt als verwarmen, de kop klopt niet
 *   (geen)      straks: klep open, de cv brandt niet, alles rustig
 *   #samen      de Nest stookt: de woonkamer en de keuken worden verwarmd
 *   #slaapkamer de slaapkamer met de hand op 21°, beneden op temperatuur
 */
(function () {
  'use strict';

  const MEEKIJKEN = { kleur: 'var(--ijs)', naam: 'Kijkt mee', onder: 'schakelt je klimaat nog niet', sinds: 'sinds 13 januari' };

  const STANDEN = {
    nu: {
      ...MEEKIJKEN,
      kop: 'De woonkamer wordt verwarmd',
      zin: 'Het is er 19,3°, het doel is 16°.',
      zou: 'Zou de woonkamer nu niet verwarmen',
      tel: { ja: 1, van: 2 },
      kamers: [
        { naam: 'Woonkamer', temp: '19,3°', echt: 'Radiatorknop keuken verwarmt naar 20°', zou: 'Niets doen, het is er warm genoeg', gelijk: false },
        { naam: 'Badkamer', temp: '20°', echt: 'Thermostaat staat op 20° en staat stil', zou: 'Niets doen', gelijk: true },
      ],
      knop: { naam: 'Radiatorknop keuken', stand: 'Verwarmt naar 20°', kleur: 'var(--zon)' },
    },
    rustig: {
      ...MEEKIJKEN,
      kop: 'Rustige ochtend',
      zin: 'Woonkamer 19,3°, keuken 19,1°. In de keuken staat de radiatorknop open, maar de cv brandt niet.',
      zou: 'Zou nu hetzelfde doen',
      tel: { ja: 3, van: 3 },
      kamers: [
        { naam: 'Woonkamer', temp: '19,3°', echt: 'Nest staat uit', zou: 'Niets doen', gelijk: true },
        { naam: 'Keuken', zone: 'zone', temp: '19,1°', echt: 'Radiatorknop op 20°, klep open, de cv brandt niet', zou: 'Niets doen', gelijk: true },
        { naam: 'Badkamer', temp: '20°', echt: 'Thermostaat staat op 20° en staat stil', zou: 'Niets doen', gelijk: true },
      ],
      knop: { naam: 'Radiatorknop keuken', stand: 'Klep open, de cv brandt niet', kleur: 'var(--gedempt)' },
    },
    samen: {
      ...MEEKIJKEN,
      kop: 'De woonkamer en de keuken worden verwarmd',
      zin: 'Woonkamer 19,6°, het doel is 20,5°. Keuken 19,4°, de radiatorknop staat op 20°.',
      zou: 'Zou nu hetzelfde doen',
      tel: { ja: 3, van: 3 },
      kamers: [
        { naam: 'Woonkamer', temp: '19,6°', echt: 'Nest verwarmt naar 20,5°', zou: 'Hetzelfde doen', gelijk: true },
        { naam: 'Keuken', zone: 'zone', temp: '19,4°', echt: 'Radiatorknop verwarmt naar 20°', zou: 'Hetzelfde doen', gelijk: true },
        { naam: 'Badkamer', temp: '20,4°', echt: 'Thermostaat staat op 20° en staat stil', zou: 'Niets doen', gelijk: true },
      ],
      knop: { naam: 'Radiatorknop keuken', stand: 'Verwarmt naar 20°', kleur: 'var(--zon)' },
    },
    slaapkamer: {
      ...MEEKIJKEN,
      kop: 'De slaapkamer wacht op de cv',
      zin: 'Radiatorknop op 21°, het is er 18,2°. Beneden is het warm genoeg, dus de cv brandt niet.',
      zou: 'Zou nu hetzelfde doen',
      tel: { ja: 3, van: 3 },
      kamers: [
        { naam: 'Woonkamer', temp: '20,6°', echt: 'Nest staat op 20,5° en staat stil', zou: 'Niets doen', gelijk: true },
        { naam: 'Keuken', zone: 'zone', temp: '20,3°', echt: 'Radiatorknop staat op 20°, klep dicht', zou: 'Niets doen', gelijk: true },
        { naam: 'Slaapkamer', temp: '18,2°', echt: 'Met de hand op 21° tot 13:00. Klep open, de cv brandt niet', zou: null, gelijk: null },
        { naam: 'Badkamer', temp: '20,4°', echt: 'Thermostaat staat op 20° en staat stil', zou: 'Niets doen', gelijk: true },
      ],
      knop: { naam: 'Radiatorknop slaapkamer', stand: 'Klep open, de cv brandt niet', kleur: 'var(--gedempt)' },
      wacht: 'De radiator wordt pas warm als de cv brandt. Zodra SunArc je klimaat schakelt, zet het daarvoor zelf de Nest even hoger.',
    },
  };

  const FASEN = ['Leren', 'Kijkt mee', 'Regelt'];
  const pijl = '<i class="d-pijl" aria-hidden="true">›</i>';
  const stip = '<span class="stip" aria-hidden="true"></span>';
  const telZin = (t) => `${t.ja} van ${t.van} kamers gelijk`;
  const blokjes = (t) => `<span class="blokjes" aria-hidden="true">${Array.from({ length: t.van }, (_, i) => `<i class="${i < t.ja ? 'ja' : ''}"></i>`).join('')}</span>`;

  function strook(s, scherm) {
    if (scherm === 'tel') return `<button type="button" class="doet strook" style="--k: ${s.kleur}">${stip}<span class="d-twee"><span><b>${s.naam}</b> · ${s.onder}</span><span class="d-zou">${s.zou}</span></span>${pijl}</button>`;
    const tel = `<span class="d-tel">${blokjes(s.tel)}${telZin(s.tel)}</span>`;
    return `<button type="button" class="doet strook" style="--k: ${s.kleur}"><span class="d-wie">${stip}<b>SunArc ${s.naam.toLowerCase()}</b></span><span class="d-zou">${s.zou}</span>${tel}${pijl}</button>`;
  }

  /** Een kamer, of een zone onder haar kamer. Met de hand telt niet mee: dan geen "SunArc zou". */
  function rij(k) {
    const naam = `<span${k.zone ? ' class="zone"' : ''}><b>${k.naam}</b><small>${k.zone ? `${k.temp} · ${k.zone}` : k.temp}</small></span>`;
    if (k.zou == null) return `<div class="sb-kamer hand">${naam}<span class="echt">${k.echt}</span><span class="zouhij buiten">Met de hand, telt niet mee</span><span></span></div>`;
    return `<div class="sb-kamer">${naam}<span class="echt">${k.echt}</span><span class="zouhij">${k.zou}</span><span class="gelijk ${k.gelijk ? 'ja' : 'nee'}" aria-label="${k.gelijk ? 'gelijk' : 'anders'}">${k.gelijk ? '=' : '≠'}</span></div>`;
  }

  function blad(s) {
    const fasen = `<span class="sb-fase" role="img" aria-label="${FASEN[1]}">${FASEN.map((f, i) => `<i class="${i === 1 ? 'nu' : ''}">${f}</i>`).join('')}</span>`;
    const kamers = '<h3>Nu per kamer</h3><div class="sb-kamer kop"><span></span><span>Nu in huis</span><span>SunArc zou</span><span></span></div>' + s.kamers.map(rij).join('');
    const wacht = s.wacht ? `<p class="sb-wacht">${s.wacht}</p>` : '';
    const zelf = `<h3>Radiatorknoppen</h3>
      <div class="sb-wel"><span><b>${s.knop.naam}</b><small>Volgt de cv van de Nest</small></span><span class="waarde" style="color: ${s.knop.kleur}">${s.knop.stand}</span></div>
      <h3>Apparaten op zon</h3>
      <div class="sb-wel"><span><b>Klimaat</b><small>Nog niet. Met de hand kan wel</small></span><span class="waarde" style="color: var(--gedempt)">Kijkt mee</span></div>`;
    return `<div class="bladkop"><h2 class="kop-2">Wat SunArc doet</h2><button type="button" class="knop knop-licht">Klaar</button></div>
      <div class="sb-kolommen">
        <div>
          <div class="sb-held"><span class="sb-stip" style="--k: ${s.kleur}"></span><b>${s.naam}</b><span class="onder">${s.sinds}, ${s.onder}</span>${fasen}</div>
          ${kamers}
          ${wacht}
        </div>
        <div>${zelf}<div class="sb-knoppen"><button type="button" class="knop">Naar Vandaag ›</button></div></div>
      </div>`;
  }

  function teken() {
    const scherm = document.body.dataset.scherm;
    const delen = location.hash.slice(1).split('-').filter(Boolean);
    const naam = Object.keys(STANDEN).find((n) => delen.includes(n)) ?? 'rustig';
    document.querySelector('.tekst').classList.toggle('lang', STANDEN[naam].kop.length > 30);
    const open = delen.includes('blad');
    const s = STANDEN[naam];
    document.querySelector('.scherm').style.backgroundImage = `url('screens/Doet-achtergrond-${scherm}.png')`;
    const stand = scherm === 'tel' ? '<span class="sep">·</span><span class="standregel"><span>Dag tot 22:00</span><i>›</i></span>' : '';
    document.querySelector('[data-groet]').innerHTML = `Goedemorgen${stand}`;
    document.querySelector('[data-kop]').textContent = s.kop;
    document.querySelector('[data-zin]').textContent = s.zin;
    document.querySelector('[data-doet]').innerHTML = strook(s, scherm);
    const b = document.querySelector('[data-blad]');
    b.hidden = !open;
    document.querySelector('[data-achter]').hidden = !open;
    if (open) b.innerHTML = blad(s);
  }

  addEventListener('hashchange', teken);
  teken();
})();
