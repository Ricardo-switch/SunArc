/*
 * Schets Klimaat › Verwarming (kwaliteitsronde 3, blok 11): elke hoofdverwarming met wat SunArc ervan wil weten, en
 * wat SunArc ermee doet. "Weet ik niet" is weg; wie het koos, ziet de vraag weer open (#leeg).
 *   #cv  #warmtepomp  #hybride  #stadsverwarming  #elektrisch  #airco  #leeg
 * De prijzen zijn een voorbeeld: gas € 1,25 per m³, stroom € 0,24 per kWh, warmte € 47,38 per GJ. Per kWh warmte:
 * gas 1,25 / (9,77 × 0,9) = € 0,14; warmtenet 47,38 / 277,8 = € 0,17; airco of warmtepomp (4 keer) 0,24 / 4 = € 0,06;
 * elektrisch 1 keer = € 0,24.
 * verwarmingSchets.teken(el, 'wand' | 'tel')
 */
(function (global) {
  'use strict';

  const IK = {
    cv: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M12 9.5c1.6 1.4 2.4 2.7 2.4 4a2.4 2.4 0 0 1-4.8 0c0-1.1.6-2 1.3-2.7.1.9.5 1.4 1.1 1.4 0-1 0-1.8 0-2.7z"/><path d="M9 6h6"/>',
    warmtepomp: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="10" cy="12" r="4"/><path d="M10 8v8M6 12h8"/><path d="M17 9v6"/>',
    hybride: '<rect x="2.5" y="6" width="11" height="12" rx="2"/><circle cx="8" cy="12" r="3"/><rect x="15.5" y="4" width="6" height="16" rx="1.6"/><path d="M18.5 10.5c.9.8 1.3 1.6 1.3 2.3a1.3 1.3 0 0 1-2.6 0c0-.6.3-1.1.7-1.5z"/>',
    stadsverwarming: '<path d="M3 17h18"/><path d="M3 13h18"/><path d="M7 13V7h4v6"/><path d="M15 17v-6h4"/><circle cx="7" cy="5" r="1.4"/>',
    elektrisch: '<rect x="4" y="4" width="16" height="12" rx="2"/><path d="M8 8v4M12 8v4M16 8v4"/><path d="M7 20h10"/><path d="M12 16v4"/>',
    airco: '<rect x="3" y="5" width="18" height="8" rx="2.5"/><path d="M6 10h12"/><path d="M8 16c0 1.5-1 2-1 3M12 16c0 1.5-1 2-1 3M16 16c0 1.5-1 2-1 3"/>',
  };
  const svg = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IK[n] ?? ''}</svg>`;
  const ik = (n) => global.iconen?.svg?.(n) ?? '';

  const SOORTEN = [
    { id: 'cv', naam: 'Cv-ketel', zin: 'Op gas' },
    { id: 'warmtepomp', naam: 'Warmtepomp', zin: 'Op stroom, lucht of bodem' },
    { id: 'hybride', naam: 'Hybride', zin: 'Warmtepomp en ketel samen' },
    { id: 'stadsverwarming', naam: 'Stadsverwarming', zin: 'Warmte uit een warmtenet' },
    { id: 'elektrisch', naam: 'Elektrisch', zin: 'Infrarood, vloer of kachels', nieuw: true },
    { id: 'airco', naam: "Alleen airco's", zin: 'Geen ketel of warmtepomp' },
  ];

  const THERMOSTAAT = (wat) => ({ soort: 'kies', label: `Thermostaat die ${wat}`, waarde: 'Nest (beneden) · Woonkamer', hint: 'Uit Home Assistant. Radiatorknoppen en airco’s staan per kamer bij Klimaat.' });

  /** Per soort: de vragen, en wat SunArc ermee doet (ic, kop, zin). `nieuw` = iets dat er nu niet is. */
  const PER = {
    cv: {
      vragen: [
        THERMOSTAAT('de ketel aanzet'),
        { soort: 'getal', label: 'Aanvoertemperatuur', waarde: '60', eenheid: '°C', hint: 'Op het scherm van de ketel of in zijn app. Leeg laten mag.' },
      ],
      doet: [
        { ic: 'airco', kop: 'Helpen bij de cv', zin: 'Een airco springt bij als hij goedkoper is dan gas. Een kWh warmte kost uit gas € 0,14, uit de airco € 0,06.' },
        { ic: 'prijzen', kop: 'Kosten', zin: 'Gas uit je meter, € 1,25 per m³ (Energie › Prijzen).' },
        { ic: 'thermostaat', kop: 'Vangnet', zin: 'Valt SunArc stil, dan krijgt de Nest zijn oude stand terug.' },
      ],
    },
    warmtepomp: {
      vragen: [
        { soort: 'seg', label: 'Waar haalt hij de warmte vandaan?', keuzes: ['Buitenlucht', 'Bodem'], aan: 0 },
        THERMOSTAAT('de warmtepomp aanzet'),
        { soort: 'getal', label: 'Aanvoertemperatuur', waarde: '35', eenheid: '°C', hint: 'Meestal 30 tot 45°. In de app van de warmtepomp. Leeg laten mag.' },
        { soort: 'kies', label: 'Stroommeter van de warmtepomp', waarde: 'Geen eigen meter', hint: 'Met een meter ziet Energie wat hij gebruikt.', nieuw: true },
      ],
      doet: [
        { ic: 'airco', kop: 'Helpen', zin: 'Een airco springt alleen bij als hij zuiniger is dan de warmtepomp. Meestal niet; met vorst soms wel, bij een warmtepomp op buitenlucht.', nieuw: true },
        { ic: 'zon', kop: 'Op zon', zin: 'Met zon op de panelen mag de warmtepomp een halve graad hoger: de vloer houdt het vast.', nieuw: true },
        { ic: 'prijzen', kop: 'Kosten', zin: 'Stroom, € 0,24 per kWh. Een kWh warmte kost zo € 0,06.' },
      ],
    },
    hybride: {
      vragen: [
        THERMOSTAAT('de hybride aanzet'),
        { soort: 'getal', label: 'Onder welke buitentemperatuur stookt de ketel?', waarde: '2', eenheid: '°C', hint: 'Staat in de app van de hybride. Leeg: 2°.', nieuw: true },
        { soort: 'getal', label: 'Aanvoertemperatuur', waarde: '45', eenheid: '°C', hint: 'Leeg laten mag.' },
      ],
      doet: [
        { ic: 'airco', kop: 'Helpen', zin: 'Boven 2° rekent SunArc met de warmtepomp, eronder met gas. Een airco springt vooral bij als de ketel stookt.', nieuw: true },
        { ic: 'prijzen', kop: 'Kosten', zin: 'Gas, € 1,25 per m³, en stroom, € 0,24 per kWh.' },
        { ic: 'thermostaat', kop: 'Vangnet', zin: 'Valt SunArc stil, dan krijgt de thermostaat zijn oude stand terug.' },
      ],
    },
    stadsverwarming: {
      vragen: [
        { ...THERMOSTAAT('de klep opent'), hint: 'Hij opent de klep van de afleverset, zoals een thermostaat een ketel aanzet.', nieuw: true },
        { soort: 'getal', label: 'Prijs per GJ', waarde: '47,38', eenheid: '€', voor: true, hint: 'Op je jaarnota. Zonder vastrecht: dat verandert niet met wat SunArc doet.', nieuw: true },
        { soort: 'kies', label: 'Warmtemeter', waarde: 'Geen meter in Home Assistant', hint: 'Een sensor in GJ, MWh of kWh. Zonder meter zie je uren, geen bedragen.', nieuw: true },
      ],
      doet: [
        { ic: 'airco', kop: 'Helpen', zin: 'Een airco springt vaak bij: een kWh warmte kost uit het warmtenet € 0,17, uit de airco € 0,06.', nieuw: true },
        { ic: 'boiler', kop: 'Warm water', zin: 'Komt uit de afleverset. SunArc vraagt niet naar een boiler.', nieuw: true },
        { ic: 'thermostaat', kop: 'Vangnet', zin: 'Valt SunArc stil, dan krijgt de thermostaat zijn oude stand terug.' },
      ],
    },
    elektrisch: {
      vragen: [
        { soort: 'chips', label: 'Wat heb je? Meer kan.', keuzes: ['Infraroodpanelen', 'Elektrische vloer', 'Elektrische kachels'], aan: [0, 1] },
        { soort: 'zin', tekst: 'Elk paneel en elke kachel staat per kamer bij Klimaat, met zijn stekker of schakelaar.', link: 'Naar de kamers' },
      ],
      doet: [
        { ic: 'airco', kop: 'Helpen', zin: 'Een airco maakt 3 tot 4 keer zoveel warmte per kWh. Heb je er een, dan gaat die voor.', nieuw: true },
        { ic: 'zon', kop: 'Op zon', zin: 'Met zon op de panelen stookt SunArc iets voor, met je eigen stroom.', nieuw: true },
        { ic: 'prijzen', kop: 'Kosten', zin: 'Stroom, € 0,24 per kWh warmte. Per kamer te zien bij Energie.', nieuw: true },
      ],
    },
    airco: {
      vragen: [{ soort: 'zin', tekst: 'De airco’s verwarmen. Ze staan per kamer bij Klimaat.', link: 'Naar de kamers' }],
      doet: [
        { ic: 'airco', kop: 'Verwarmen', zin: 'SunArc zet elke airco op het comfort van zijn kamer, het liefst met zon.' },
        { ic: 'prijzen', kop: 'Kosten', zin: 'Stroom, € 0,24 per kWh. Een kWh warmte kost zo € 0,06.' },
      ],
    },
  };

  const veld = (v) => {
    const nieuw = v.nieuw ? '<em class="vw-nieuw">nieuw</em>' : '';
    if (v.soort === 'zin') return `<p class="vw-zin">${v.tekst} <a>${v.link} ›</a></p>`;
    if (v.soort === 'seg') return `<div class="vw-veld"><span class="vw-label">${v.label}${nieuw}</span><div class="keuze">${v.keuzes.map((k, i) => `<button type="button" aria-pressed="${i === v.aan}">${k}</button>`).join('')}</div></div>`;
    if (v.soort === 'chips') return `<div class="vw-veld"><span class="vw-label">${v.label}${nieuw}</span><div class="vw-chips">${v.keuzes.map((k, i) => `<button type="button" class="${v.aan.includes(i) ? 'aan' : ''}">${v.aan.includes(i) ? '✓ ' : ''}${k}</button>`).join('')}</div></div>`;
    const binnen = v.soort === 'kies'
      ? `<div class="vw-invoer vw-kies"><span>${v.waarde}</span><i>⌄</i></div>`
      : `<div class="vw-invoer vw-getal">${v.voor ? `<i>${v.eenheid}</i>` : ''}<span>${v.waarde}</span>${v.voor ? '' : `<i>${v.eenheid}</i>`}</div>`;
    return `<div class="vw-veld"><span class="vw-label">${v.label}${nieuw}</span>${binnen}${v.hint ? `<small>${v.hint}</small>` : ''}</div>`;
  };

  function teken(el, scherm) {
    const id = location.hash.slice(1) || 'cv';
    const leeg = id === 'leeg';
    const s = PER[id];
    const tegels = `<div class="vw-tegels">${SOORTEN.map((x) => `<a class="vw-tegel${x.id === id ? ' aan' : ''}" href="#${x.id}"><span class="vw-ic">${svg(x.id)}</span><b>${x.naam}${x.nieuw ? '<em class="vw-nieuw">nieuw</em>' : ''}</b><small>${x.zin}</small></a>`).join('')}</div>`;
    const kop = `<div class="vw-vraagkop"><h3 class="kop-3">Waar komt de warmte vandaan?</h3>${leeg ? '<span class="vw-mist">Nog kiezen</span>' : ''}</div>`;
    const doet = s ? `<aside class="vw-doet"><h3>Wat SunArc ermee doet</h3><ul>${s.doet.map((d) => `<li><span class="vw-dic">${ik(d.ic)}</span><span><b>${d.kop}${d.nieuw ? '<em class="vw-nieuw">nieuw</em>' : ''}</b><small>${d.zin}</small></span></li>`).join('')}</ul></aside>` : '';
    const vragen = s ? `<div class="vw-vragen">${s.vragen.map(veld).join('')}</div>` : `<p class="vw-leeg">Kies wat er bij jou verwarmt. Daarna vraagt SunArc alleen wat erbij hoort.</p>`;
    el.innerHTML = scherm === 'wand'
      ? `${kop}${tegels}<div class="vw-onder">${vragen}${doet}</div>`
      : `${kop}${tegels}${vragen}${doet}`;
    el.classList.add(`vw-${scherm}`);
  }

  global.verwarmingSchets = { teken, SOORTEN };
})(window);
