/* De standen van de schets Automatisch regelen: #klimaat, #start, #kamer, #thuis. */
(() => {
  const ik = (n) => klimaatRegelt.ik(n);
  const sch = (s = '') => `<span class="sch ${s}"><i></i></span>`;
  const rij = (naam, zin, s = '', k = '') => `<div class="ar-rij ${k}"><span><b>${naam}</b><small>${zin}</small></span>${sch(s)}</div>`;
  const kop = (zin) => `<div class="ar-kop"><span class="ik">${ik('schild')}</span><b>Automatisch regelen</b><small>${zin}</small></div>`;
  const kaart = {
    klimaat: `<section class="ar">${kop('SunArc regelt alle 3 de kamers')}${rij('Woonkamer', 'Nu 20,3°, niets nodig')}${rij('Badkamer', 'Nu 18,5°, niets nodig')}${rij('Zolder', 'Nu 18,6°, verwarmt naar 19°')}<div class="ar-voet"><span>Wat SunArc deed</span><span>›</span></div><div class="ar-voet"><span>Alles stoppen</span><span>›</span></div></section>`,
    start: `<section class="ar" style="background: rgb(var(--wit) / 0.06); border-color: rgb(var(--wit) / 0.14)">${kop('2 kamers zijn er klaar voor')}${rij('Woonkamer', 'Klaar, zet maar aan', 'uit')}${rij('Badkamer', 'Klaar, zet maar aan', 'uit')}${rij('Zolder', 'Nog 4 dagen meten', 'uit dicht', 'nog')}<p class="slot" style="padding: 10px 0 8px">SunArc meet altijd mee op de achtergrond. Aanzetten doe je zelf, per kamer.</p></section>`,
  };
  const kamers = `<span class="kopje">Hoe warm per kamer</span><div class="glas lijst"><div><b>Woonkamer</b><small>overdag 20°, 's nachts 16°</small></div><div><b>Badkamer</b><small>overdag 18°, 's nachts 16°</small></div><div><b>Zolder</b><small>overdag 19°, 's nachts 16°</small></div></div>`;
  const rest = `<span class="kopje">Het hele huis</span><div class="glas lijst"><div><b>Dagdelen</b><small>dag van 8 tot 22 uur</small></div><div><b>Meten en regeling</b><small>waarmee elke kamer meet</small></div></div>`;
  window.automatisch = {
    klimaat: () => `<span class="terug">‹ Instellingen</span><h1>Klimaat</h1>${kaart.klimaat}${kamers}${rest}`,
    start: () => `<span class="terug">‹ Instellingen</span><h1>Klimaat</h1>${kaart.start}${kamers}${rest}`,
    kamer: () => `<span class="terug">‹ Klimaat</span><div class="nu"><h1>Badkamer</h1><span>nu <b>18,5°</b></span></div>
      <section class="ar">${rij('Automatisch regelen', 'SunArc zet de verwarming hier aan en uit').replace('class="ar-rij', 'style="border: 0" class="ar-rij')}<div class="ar-voet"><span>Wat SunArc hier deed</span><span>›</span></div></section>
      <span class="kopje">Hoe warm</span><div class="glas lijst"><div><b>Overdag 18°</b><small>van 8 tot 22 uur</small></div><div><b>'s Nachts 16°</b><small>van 22 tot 6 uur</small></div><div><b>Extra warm 20°</b><small>doordeweeks van 7 tot 8 uur</small></div></div>
      <p class="slot">Stel je zelf iets bij, dan geldt dat tot het volgende dagdeel.</p>`,
    thuis: () => `<h1>Goedemorgen</h1><div class="doet"><i></i><span><b>SunArc regelt je klimaat</b><small>Zolder verwarmt naar 19°</small></span><span>›</span></div><div class="glas huis">het huis, zoals nu</div><p class="slot">Een tik op de strook opent Automatisch regelen. Staat er nog geen kamer aan, dan staat hier: "2 kamers kun je automatisch laten regelen".</p>`,
    kaart,
  };
})();
