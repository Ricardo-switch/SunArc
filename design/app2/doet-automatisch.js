/*
 * Schets (1 januari 2027): het blad Wat SunArc doet, zolang er nergens een kamer aan staat. Automatisch regelen staat
 * voorop: per kamer de schakelaar, wat er nu gebeurt, wat SunArc zou doen en wat er nog nodig is. De getallen zijn
 * voorbeelden. De balk Leren, Kijkt mee, Regelt en de regel Klimaat vervallen: het leken knoppen, en het stond dubbel.
 */
(function (global) {
  'use strict';
  const KAMERS = [
    ['Woonkamer', '20,4°', 'Airco verwarmt naar 20°', 'Niets, de kamer is al op temperatuur', 'vermogen van de airco, vangnet testen'],
    ['Slaapkamer', '18,7°', 'Airco staat uit', 'Niets', '7 dagen met verwarmen of koelen, vermogen van de airco, vangnet testen'],
  ];
  const kamer = ([naam, temp, nu, zou, nog]) => `<div class="da-kamer"><span class="da-naam"><b>${naam}</b><small>${temp}</small></span><span class="kr-schuif is-dicht"><i></i></span>
    <div class="da-regels"><span>Nu</span><b>${nu}</b><span>SunArc zou</span><b>${zou}</b></div>
    <span class="da-nog"><span>Nog nodig: ${nog}</span><i>›</i></span></div>`;
  const regelen = `<section class="ar"><div class="ar-kop"><span class="ar-ik">${global.iconen?.svg?.('klimaat') ?? ''}</span><b>Automatisch regelen</b><small>Staat uit. SunArc kijkt mee en zet zelf nog niets aan.</small></div>
    ${KAMERS.map(kamer).join('')}<button class="da-groot">Naar Automatisch regelen</button></section>`;
  const zon = `<section><div class="da-deel"><h3>Apparaten op zon</h3><a>Verdelen ›</a></div>
    <div class="da-zon"><b>Wasmachine</b><span>Wacht op zon</span></div><div class="da-zon"><b>Wasdroger</b><span>Klaar</span></div></section>
    <span class="da-onder">SunArc kijkt mee sinds 29 november. <a>Naar Vandaag ›</a></span>`;
  global.doetAutomatisch = (el, vorm) => {
    el.innerHTML = `<div class="da-kop"><h2>Wat SunArc doet</h2><button class="da-klaar">Klaar</button></div>${vorm === 'wand' ? `<div class="da-twee"><div>${regelen}</div><div class="da-rechts">${zon}</div></div>` : regelen + zon}`;
  };
})(window);
