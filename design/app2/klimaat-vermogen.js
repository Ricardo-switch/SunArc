/*
 * Schets Klimaat › Meten en regeling met het vermogen (31 december 2026, idee van Ricardo). Hoeveel stroom een
 * elektrische verwarming vraagt, stond verstopt in het formulier van de bron bij Hoe warm per kamer. Het zegt niet hoe
 * warm het wordt, maar wat er veilig aan mag. Daarom hoort het hier, met wat de slimme meter ervan zag ernaast.
 *   (zonder)      de lijst, met het vermogen in de rij
 *   #kamer        de badkamer open, ingevuld en gelijk aan de meting
 *   #leeg         de badkamer open, nog niet ingevuld
 *   #koppel       zelf ingevuld, en SunArc vond een stroommeter in de kamer (vraag van Ricardo, 31 december)
 *   #meter-aan    die meter gekoppeld, de verwarming is aan
 *   #meter-uit    die meter gekoppeld, de verwarming is uit
 *   #warm         de badkamer bij Hoe warm per kamer: alleen nog een regel hierheen
 *   #handleiding  het nieuwe stuk in de handleiding
 * klimaatVermogen.teken(el, 'wand' | 'tel')
 */
(function (global) {
  'use strict';
  const ik = (n) => global.iconen?.svg?.(n) ?? '';
  const stand = location.hash.slice(1);
  const leeg = stand === 'leeg';
  const koppel = stand === 'koppel';
  const aan = stand === 'meter-aan';
  const eigen = aan || stand === 'meter-uit';
  const open = stand === 'kamer' || leeg || koppel || eigen;

  const KAMERS = [
    { id: 'was', naam: 'Wasruimte', icoon: 'kamer', temp: '18,2°', meet: 'Bewegingssensor zolder', soort: 'eigen', regel: 'Eigen thermostaat' },
    { id: 'bad', naam: 'Badkamer', icoon: 'badkamer', temp: '18,5°', meet: 'Thermostaat badkamer', soort: 'eigen', regel: 'Eigen thermostaat', watt: true },
    { id: 'woon', naam: 'Woonkamer', icoon: 'woonkamer', temp: '20,3°', meet: 'Nest (beneden)', soort: 'eigen', regel: 'Eigen thermostaat' },
    { id: 'slaap', naam: 'Slaapkamer', icoon: 'slaapkamer', temp: '17,8°', meet: 'Thermometer slaapkamer', soort: 'mee', regel: 'Volgt Wasruimte' },
    { id: 'hal', naam: 'Hal', icoon: 'hal', temp: '18,9°', meet: 'Bewegingssensor hal', soort: 'geen', regel: 'Zonder thermostaat' },
  ];
  const watt = () => eigen ? `<small class="kv-w">Vloer en infraroodpaneel · ${aan ? 'nu 1.138 W' : 'nu 0 W'}</small>` : (leeg ? '<small class="kv-w let">Vermogen nog niet ingevuld</small>' : '<small class="kv-w">Vloer en infraroodpaneel · 1.150 W</small>');

  function vermogen() {
    if (eigen) {
      return `<div class="km-keuze kv"><span class="zv-label">Vermogen</span>
      <div class="kv-rij"><span class="kv-naam"><b>Vloer en infraroodpaneel</b><small>gemeten met Shelly badkamer</small></span>
        <span class="kv-nu${aan ? ' aan' : ''}"><b>${aan ? '1.138' : '0'}</b><i>W</i><small>${aan ? 'nu' : 'nu, hij is uit'}</small></span></div>
      <div class="kv-meet goed"><span class="kv-ik">${ik('meter')}</span><span><b>Vraagt 1.140 W als hij aan is</b><small>Dat leert SunArc van de Shelly. Je hoeft niets in te vullen.</small></span></div>
      <small>Met die 1.140 W kijkt SunArc of je hoofdzekering het aankan, voordat hij aangaat. <u>Meter loskoppelen</u></small></div>`;
    }
    const meting = leeg
      ? `<div class="kv-meet"><span class="kv-ik">${ik('meter')}</span><span><b>Je slimme meter zag ongeveer 1.140 W</b><small>Zoveel ging het verbruik omhoog als deze verwarming aanging.</small></span><button class="kv-neem">Neem over</button></div>`
      : `<div class="kv-meet goed"><span class="kv-ik">${ik('meter')}</span><span><b>Klopt met je slimme meter</b><small>Die gaat ongeveer 1.140 W omhoog als deze verwarming aangaat.</small></span></div>`;
    return `<div class="km-keuze kv${leeg ? ' leeg' : ''}"><span class="zv-label">Vermogen</span>
      <div class="kv-rij"><span class="kv-naam"><b>Vloer en infraroodpaneel</b><small>elektrisch, gaan samen aan</small></span>
        <span class="kv-veld${leeg ? ' mist' : ''}"><input value="${leeg ? '' : '1150'}" placeholder="bijv. 800" aria-label="Vermogen in watt"><i>W</i></span></div>
      ${koppel ? `<div class="kv-meet"><span class="kv-ik">${ik('meter')}</span><span><b>Shelly badkamer gevonden</b><small>Meet die alleen deze verwarming? Dan hoef je niets meer in te vullen.</small></span><button class="kv-neem">Koppel</button></div>` : meting}
      <small>${leeg
        ? 'Zolang dit ontbreekt, mag SunArc deze kamer niet zelf regelen: het weet dan niet of je hoofdzekering het aankan. Het getal staat op het typeplaatje.'
        : 'SunArc zet hem alleen aan als het past bij je hoofdzekering. Het getal staat op het typeplaatje.'} <u>Meer in de handleiding</u></small></div>`;
  }

  function editor() {
    return `<div class="km-open">
      <div class="km-keuze"><span class="zv-label">Meten met</span>
        <div class="km-chips"><button class="km-chip aan">Thermostaat badkamer · 18,5°</button><button class="km-chip plus">Sensor uit een andere kamer…</button></div></div>
      <div class="km-keuze"><span class="zv-label">Welke thermostaat</span>
        <div class="keuze km-seg"><button aria-pressed="true">Eigen thermostaat</button><button>Volgt een andere</button><button>Geen</button></div></div>
      ${vermogen()}
    </div>`;
  }

  function rij(k, naast) {
    const isOpen = open && k.id === 'bad';
    return `<li class="km-rij${isOpen ? ' open' : ''}">
        <span class="zv-ik">${ik(k.icoon)}</span>
        <span class="km-tekst"><b>${k.naam}</b><small>${k.meet}</small>${k.watt ? watt() : ''}</span>
        <span class="km-temp">${k.temp}</span>
        <span class="km-pil ${k.soort}">${k.regel}</span>
        <span class="km-pijl">${isOpen ? (naast ? '' : '⌃') : '›'}</span>
        ${isOpen && !naast ? editor() : ''}
      </li>`;
  }

  const warm = () => `<div class="kv-warm">
      <div class="kv-doel"><span><small>Overdag</small><b>18°</b></span><span><small>'s Nachts</small><b>16°</b></span></div>
      <span class="zv-label">Wat ervoor zorgt</span>
      <div class="kv-bron"><span class="zv-ik">${ik('klimaat')}</span><span class="km-tekst"><b>Vloer en infraroodpaneel</b><small>elektrisch · Thermostaat badkamer</small></span><span class="km-pijl">›</span></div>
      <div class="kv-link"><span>Vermogen <b>1.150 W</b></span><u>Meten en regeling ›</u></div>
    </div>`;

  const KOP = 'Vermogen van elektrische verwarming';
  const STUK = 'Verwarm je een kamer elektrisch, bijvoorbeeld met een infraroodpaneel, een kachel of een elektrische vloer? Vul dan in hoeveel watt die vraagt. SunArc zet hem alleen aan als het past bij wat er al draait, zodat je hoofdzekering heel blijft. Het getal staat op het typeplaatje of in het boekje. Gaan er twee samen aan, tel ze dan bij elkaar op. Zag je slimme meter hem een paar keer aangaan, dan staat erbij hoeveel dat was. Zonder dit getal regelt SunArc die kamer niet zelf.';
  const knoppen = '<div class="kv-knoppen"><button class="kv-neem groot">Naar Meten en regeling</button><button class="km-chip">Klopt iets niet?</button></div>';
  const handleiding = (vorm) => vorm === 'tel'
    ? `<div class="kv-zoek">typeplaatje</div><details class="kv-det" open><summary>${KOP}</summary><p>${STUK}</p>${knoppen}</details><details class="kv-det"><summary>De hoofdzekering</summary></details>`
    : `<div class="kv-hl"><div class="kv-hllijst"><div class="kv-zoek">typeplaatje</div><b class="nu">${KOP}</b><b>De hoofdzekering</b></div>
        <article><small>Klimaat</small><h3>${KOP}</h3><p>${STUK}</p>${knoppen}</article></div>`;

  function teken(el, vorm) {
    if (stand === 'warm') return void (el.innerHTML = warm());
    if (stand === 'handleiding') return void (el.innerHTML = handleiding(vorm));
    if (open && vorm === 'wand') {
      el.innerHTML = `<div class="km-twee"><ol class="km-lijst smal">${KAMERS.map((x) => rij(x, true)).join('')}</ol>
        <section class="km-blad"><div class="km-bladkop"><b>Badkamer</b><span class="km-temp">18,5°</span><button class="km-sluit" aria-label="Sluiten">×</button></div>${editor()}</section></div>`;
      return;
    }
    el.innerHTML = `<ol class="km-lijst${vorm === 'tel' ? ' smaltel' : ''}">${KAMERS.map((x) => rij(x, false)).join('')}</ol>`;
  }

  const KOPPEN = {
    warm: ['Badkamer', 'Hoe warm je het wilt, en wat daarvoor zorgt.'],
    handleiding: ['Handleiding', 'Het nieuwe stuk, gevonden met één woord.'],
  };
  global.klimaatVermogen = { teken, kop: () => KOPPEN[stand] ?? ['Meten en regeling', 'Waarmee elke kamer meet, welke thermostaat hem regelt, en hoeveel stroom hij vraagt. Tik op een kamer om het te veranderen.'] };
})(window);
