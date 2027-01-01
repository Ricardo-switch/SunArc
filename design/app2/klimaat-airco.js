/*
 * Schets Klimaat › Meten en regeling bij een airco (1 januari 2027, vraag van Ricardo). Een airco heeft geen vast
 * vermogen en meet zelf vaak warmer dan de kamer. Daarom twee getallen, en een correctie die SunArc leert.
 *   #geleerd      hij geeft kWh of stroom door: meestal geleerd, hoogstens ingevuld, correctie geleerd
 *   #leeg         hij geeft niets door: alleen hoogstens, nog niet ingevuld
 *   #kamersensor  de airco regelt al op de sensor in de kamer: geen correctie nodig
 *   #link         SunArc Link is te oud en kwam via HACS
 * klimaatVermogen.teken(el, 'wand' | 'tel')
 */
(function (global) {
  'use strict';
  const ik = (n) => global.iconen?.svg?.(n) ?? '';
  const stand = location.hash.slice(1) || 'geleerd';
  const leeg = stand === 'leeg';
  const kamer = stand === 'kamersensor';
  const regel = (i, kop, zin, goed) => `<div class="kv-meet${goed ? ' goed' : ''}"><span class="kv-ik">${ik(i)}</span><span><b>${kop}</b><small>${zin}</small></span></div>`;

  const vermogen = () => `<div class="km-keuze kv${leeg ? ' leeg' : ''}"><span class="zv-label">Vermogen</span>
      <div class="kv-rij"><span class="kv-naam"><b>Vraagt hoogstens</b><small>staat op het typeplaatje</small></span>
        <span class="kv-veld${leeg ? ' mist' : ''}"><input value="${leeg ? '' : '1900'}" placeholder="bijv. 1900" aria-label="Hoogste vermogen in watt"><i>W</i></span></div>
      <div class="kv-rij"><span class="kv-naam"><b>Vraagt meestal</b><small>${leeg ? 'nog niet bekend' : 'geleerd van wat de airco zelf doorgeeft'}</small></span>
        <span class="kv-nu${leeg ? '' : ' aan'}"><b>${leeg ? '–' : '510'}</b><i>W</i></span></div>
      <small>${leeg
        ? 'Zolang het hoogste getal ontbreekt, mag SunArc deze kamer niet zelf regelen. Meestal hoef je niet in te vullen: tot SunArc het weet, rekent het met het hoogste.'
        : 'Met het hoogste kijkt SunArc of je hoofdzekering het aankan. Met meestal kijkt het of er genoeg zon over is.'} <u>Meer in de handleiding</u></small></div>`;

  const correctie = () => {
    if (kamer) return `<div class="km-keuze kv"><span class="zv-label">Temperatuur</span>${regel('goed', 'De airco regelt op de sensor in de kamer', 'Hij meet 20,4° en de kamer is 20,4°. Er is geen correctie nodig.', true)}</div>`;
    if (leeg) return `<div class="km-keuze kv"><span class="zv-label">Temperatuur</span>${regel('klimaat', 'SunArc leert nog hoeveel de airco ernaast meet', 'Daarvoor moet hij een paar keer verwarmen. Tot dan zet SunArc hem hooguit 2° hoger.')}</div>`;
    return `<div class="km-keuze kv"><span class="zv-label">Temperatuur</span>
      <div class="ka-som"><span><small>In de kamer</small><b>20,4°</b></span><span><small>Meet de airco</small><b>27,7°</b></span><span class="uit"><small>Wil je 20°, dan zet SunArc hem op</small><b>27°</b></span></div>
      <div class="kv-rij"><span class="kv-naam"><b>Hoger instellen bij verwarmen</b><small>SunArc leerde dit zelf</small></span>
        <span class="ka-stap"><button aria-label="Lager">−</button><b>7°</b><button aria-label="Hoger">+</button></span></div>
      <small>Een airco hangt hoog en meet warme lucht. Zonder correctie stopt hij te vroeg. SunArc stopt op de temperatuur in de kamer. <u>Zelf laten leren</u></small></div>`;
  };

  const editor = () => `<div class="km-open">
      <div class="km-keuze"><span class="zv-label">Meten met</span>
        <div class="km-chips"><button class="km-chip aan">Thermostaat · 20,4°</button><button class="km-chip">Airco · ${kamer ? '20,4°' : '27,7°'}</button><button class="km-chip plus">Andere sensor…</button></div></div>
      ${vermogen()}${correctie()}</div>`;

  const link = () => `<div class="kv ka-link"><div class="ka-linkkop"><span class="kv-ik">${ik('huis')}</span><span><b>SunArc Link is te oud</b><small>Er staat 2.1.1, deze versie heeft 2.3.0 nodig</small></span></div>
      <p>Zonder de nieuwe versie werkt het vangnet niet, en kan SunArc geen kamers zelf regelen. Hij kwam via HACS, en daar staat de nieuwe versie nog niet.</p>
      <ol><li>SunArc zet de nieuwe versie neer en houdt hem daarna zelf bij</li><li>Jij herstart Home Assistant, dat duurt een paar minuten</li></ol>
      <div class="kv-knoppen"><button class="kv-neem groot">Laat SunArc het bijwerken</button><button class="km-chip">Later</button></div></div>`;

  function teken(el, vorm) {
    if (stand === 'link') return void (el.innerHTML = link());
    const pil = '20,4°';
    el.innerHTML = `<section class="km-blad ka-${vorm}${vorm === 'tel' ? ' smaltel' : ''}"><div class="km-bladkop"><b>${vorm === 'tel' ? 'Airco' : 'Woonkamer · airco'}</b><span class="km-temp">${pil}</span></div>${editor()}</section>`;
  }
  const KOP = stand === 'link' ? ['SunArc Link', 'De bel en Automatisch regelen zeggen het, met deze uitleg erbij.'] : ['Woonkamer', 'Waarmee deze kamer meet, en wat de airco vraagt.'];
  global.klimaatVermogen = { teken, kop: () => KOP };
})(window);
