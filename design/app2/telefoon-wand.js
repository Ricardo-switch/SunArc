/*
 * Het verschil tussen de telefoon en de wand (schets bij Inrichten, stap Wie
 * woont hier): de woorden voor Wand-Telefoon-Wand en Tel-Telefoon-Wand. Elke
 * rij gaat links en rechts over hetzelfde, zodat je ze naast elkaar leest.
 */
(function (global) {
  const KOP = { telefoon: ['Telefoon', 'Van jou'], wand: ['Wand', 'Van iedereen in huis'] };
  /** Per onderwerp: het icoon, wat de telefoon doet en wat de wand doet. */
  const RIJEN = [
    ['persoon', ['Je eigen profiel', 'Je naam, je kleur en je eigen temperaturen.'], ['Geen eigen profiel', 'Een wand telt niet mee als bewoner.']],
    ['kaarten', ['Je kiest wat je ziet', 'Je kaarten en favorieten, in jouw volgorde.'], ['Volgt wie er thuis is', 'Met de kaarten en kleur van wiens comfort geldt.']],
    ['meldingen', ['Meldingen voor jou', 'Alleen wat jij wilt horen, ook als je weg bent.'], ['Meldingen in beeld', 'Wat aandacht vraagt, en wie er aanbelt.']],
    ['praten', ['Tik en praat', 'Met de microfoon, of typ je vraag.'], ['Zeg "Hé huis"', 'De wand luistert zonder tik, als je dat aanzet.']],
  ];
  const lijn = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IK = {
    persoon: lijn('<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c.7-4 3.5-6 7.2-6s6.500 2 7.200 6"/>'),
    kaarten: lijn('<rect x="4" y="4" width="7" height="9" rx="2"/><rect x="13" y="4" width="7" height="5" rx="2"/><rect x="4" y="15" width="7" height="5" rx="2"/><rect x="13" y="11" width="7" height="9" rx="2"/>'),
    meldingen: lijn('<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15z"/><path d="M10 21h4"/>'),
    praten: lijn('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>'),
  };
  /** De telefoon en de wand, met de app erin. */
  const beeld = (soort) => `<div class="tw-toestel tw-${soort}"><img src="beelden/schets-${soort}.jpg" alt="SunArc op ${soort === 'telefoon' ? 'de telefoon van Sam' : 'een tablet aan de wand, voor Sam en Noa'}"></div>`;
  const punt = (ik, [b, z]) => `<div class="tw-punt"><i>${IK[ik]}</i><div><b>${b}</b><span>${z}</span></div></div>`;
  const SAMEN = '<b>Je stelt het maar één keer in.</b> Wat je op je telefoon kiest, neemt de wand over zolang jouw comfort geldt.';
  global.telefoonWand = { KOP, RIJEN, IK, beeld, punt, SAMEN, kiezen: () => location.hash === '#kiezen' };
})(window);
