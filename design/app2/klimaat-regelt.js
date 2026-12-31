/*
 * Schets Klimaat › Wie regelt (31 december 2026): per kamer aanzetten dat SunArc zelf regelt. Bouwt voort op de drie
 * standen van besluit 312 (leert, kijkt mee, regelt) en het vangnet van besluit 363. De getallen zijn voorbeelden.
 *   (zonder)   de lijst: de badkamer is klaar, de rest kijkt mee of leert nog
 *   #vraag     tik op de schakelaar: wat SunArc gaat doen, en wat je ervan merkt
 *   #aan       de badkamer regelt: wat hij nu doet en deed, met de weg terug
 *   #vangnet   SunArc viel uit: wat er teruggezet is
 *   #nog       een kamer die nog niet mag: wat er ontbreekt
 * klimaatRegelt.teken(el, 'wand' | 'tel')
 */
(function (global) {
  'use strict';
  // Deze twee staan nog niet in iconen.js; overgenomen uit vernieuwd.js.
  const EIGEN = {
    schild: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"/><path d="m9 12 2 2 4-4"/>',
    hand: '<path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12m0-6.5v-1a1.5 1.5 0 0 1 3 0V12m0-6a1.5 1.5 0 0 1 3 0v6m0-3.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1.5a6 6 0 0 1-4.6-2.2L5 15.5a1.5 1.5 0 0 1 2.3-1.9L8 14.5"/>',
  };
  const ik = (n) => EIGEN[n] ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${EIGEN[n]}</svg>` : global.iconen?.svg?.(n) ?? '';
  const stand = location.hash.slice(1);
  const aan = stand === 'aan';
  const uitval = stand === 'vangnet';

  const KAMERS = [
    aan ? { id: 'bad', naam: 'Badkamer', icoon: 'badkamer', zin: 'Verwarmt naar 20° · klaar om 07:00', pil: ['regelt', 'SunArc regelt'], knop: 'aan' }
      : uitval ? { id: 'bad', naam: 'Badkamer', icoon: 'badkamer', zin: 'Sinds 03:12 op 16°', pil: ['terug', 'Teruggezet'], knop: 'wacht' }
        : { id: 'bad', naam: 'Badkamer', icoon: 'badkamer', zin: 'Klaar om te regelen', pil: ['klaar', 'Kijkt mee'], knop: 'uit' },
    { id: 'woon', naam: 'Woonkamer', icoon: 'woonkamer', zin: 'Nog 1 ding nodig', pil: ['mee', 'Kijkt mee'], knop: 'dicht' },
    { id: 'zolder', naam: 'Zolder', icoon: 'kamer', zin: 'Nog 2 dingen nodig', pil: ['mee', 'Kijkt mee'], knop: 'dicht' },
    { id: 'slaap', naam: 'Slaapkamer', icoon: 'slaapkamer', zin: 'Gaat mee met de zolder', pil: ['volgt', 'Volgt'], knop: '' },
  ];

  const schuif = (k) => k ? `<span class="kr-schuif ${k}"><i></i></span>` : '<span></span>';
  const rij = (k, gekozen) => `<li class="kr-rij ${k.pil[0]}${gekozen === k.id ? ' open' : ''}">
      <span class="zv-ik">${ik(k.icoon)}</span>
      <span class="km-tekst"><b>${k.naam}</b><small>${k.zin}</small></span>
      <span class="kr-pil">${k.pil[1]}</span>${schuif(k.knop)}</li>`;
  const punt = (goed, kop, zin) => `<li class="${goed ? 'goed' : 'mist'}"><i>${goed ? '✓' : '·'}</i><span><b>${kop}</b>${zin ? `<small>${zin}</small>` : ''}</span></li>`;

  const BLAD = {
    vraag: () => `<div class="kr-kop"><b>De badkamer laten regelen?</b><button class="km-sluit" aria-label="Sluiten">×</button></div>
      <ul class="kr-doet">
        <li>${ik('klimaat')}<span><b>SunArc zet de verwarming zelf aan en uit</b><small>20° rond het douchen, verder 18°, 's nachts 16°.</small></span></li>
        <li>${ik('meter')}<span><b>Alleen als je hoofdzekering het aankan</b><small>De verwarming vraagt 1.150 W.</small></span></li>
        <li>${ik('hand')}<span><b>Draai je zelf aan de knop, dan geldt dat</b><small>Tot het volgende dagdeel. Daarna gaat SunArc verder.</small></span></li>
        <li>${ik('schild')}<span><b>Valt SunArc uit, dan zet Home Assistant hem terug</b><small>Na 15 minuten, en je krijgt een melding.</small></span></li>
      </ul>
      <p class="kr-noot">Je oude regeling laat de badkamer los zolang dit aan staat. Zet je het uit, dan neemt die het meteen weer over.</p>
      <div class="kr-knoppen"><button class="kv-neem groot">Laat SunArc regelen</button><button class="km-chip">Nog niet</button></div>`,
    aan: () => `<div class="kr-kop"><b>Badkamer</b><span class="kr-pil regelt">SunArc regelt</span></div>
      <div class="kr-nu"><b>Verwarmt naar 20°</b><small>Om 06:35 aangezet, zodat het om 07:00 warm is. Nu 18,9°.</small></div>
      <span class="zv-label">Wat hij deed</span>
      <ol class="kr-dag"><li><time>06:35</time><span>Aan, voor het douchen</span></li><li><time>22:00</time><span>Gisteren naar 16°, de nacht begon</span></li><li><time>19:40</time><span>Gisteren zette jij 21°. Dat bleef tot 22:00</span></li></ol>
      <div class="kr-telt"><span><b>1 dag</b><small>regelt</small></span><span><b>1 keer</b><small>zelf bijgesteld</small></span><span><b>0 keer</b><small>vangnet</small></span></div>
      <div class="kr-knoppen"><button class="km-chip">Stop met regelen</button></div>`,
    vangnet: () => `<div class="kr-kop"><b>SunArc viel uit om 02:57</b></div>
      <p class="kr-noot los">Na 15 minuten heeft Home Assistant de badkamer teruggezet. Je oude regeling neemt het nu waar.</p>
      <ol class="kr-dag"><li><time>03:12</time><span>Badkamer naar het nachtdoel van 16°</span></li><li><time>03:31</time><span>SunArc werkt weer</span></li><li class="straks"><time>03:41</time><span>Na 10 goede minuten regelt SunArc weer</span></li></ol>
      <p class="kr-noot">Dat gaat hooguit twee keer per dag vanzelf. Daarna wacht SunArc tot jij het aanzet.</p>
      <div class="kr-knoppen"><button class="km-chip">Laat het bij de oude regeling</button></div>`,
    nog: () => `<div class="kr-kop"><b>Zolder</b><span class="kr-pil">Kijkt mee</span></div>
      <p class="kr-noot los">SunArc mag deze kamer regelen als alles hieronder klopt.</p>
      <ul class="kr-punten">${punt(true, '14 dagen gemeten', 'waarvan 7 met verwarmen')}${punt(true, 'Weet wat de airco vraagt', 'ongeveer 800 W')}${punt(true, 'Het vangnet is getest')}${punt(false, 'De temperatuur past bij de kamer', 'Je vraagt 20°, het wordt er meestal 18°.')}${punt(false, 'Je stelt weinig zelf bij', 'Nu 3 keer per week, hooguit 1 keer is goed.')}</ul>
      <div class="kr-knoppen"><button class="kv-neem groot">Zet het doel op 18°</button></div>`,
  };
  const kies = BLAD[stand];
  const wie = stand === 'nog' ? 'zolder' : 'bad';

  const voet = `<div class="kr-stop"><span><b>Alles stoppen</b><small>Alle kamers in één keer terug naar je oude regeling.</small></span><button class="km-chip"${aan || uitval ? '' : ' disabled'}>Stop alles</button></div>`;

  function teken(el, vorm) {
    const lijst = `<ol class="kr-lijst">${KAMERS.map((k) => rij(k, kies ? wie : '')).join('')}</ol>`;
    if (kies && vorm === 'wand') el.innerHTML = `<div class="kr-twee"><div class="kr-links">${lijst}${voet}</div><section class="km-blad kr-blad">${kies()}</section></div>`;
    else if (kies) el.innerHTML = `<section class="kr-blad los">${kies()}</section>${lijst}`;
    else el.innerHTML = lijst + voet;
  }
  const zin = aan ? 'SunArc regelt 1 van de 3 kamers. Tik op een kamer voor wat hij doet.' : uitval ? 'Het vangnet greep in. SunArc regelt nu even niets.' : 'Kies per kamer of SunArc de verwarming en airco zelf zet. Eén kamer is er klaar voor.';
  global.klimaatRegelt = { teken, ik, kop: () => ['Wie regelt', zin], tel: aan ? '1 van 3 kamers regelt' : uitval ? 'even gestopt' : 'badkamer is klaar' };
})(window);
