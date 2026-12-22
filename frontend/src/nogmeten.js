/*
 * Wat nog gemeten wordt (schets Wand-Energie-Nieuw): een
 * onderdeel dat vanzelf komt, blijft op zijn plek staan en telt af. Violet
 * telt af, oranje vraagt iets van de bewoner. Alleen nachten en dagen die echt
 * gemeten zijn tellen mee; er staat geen datum bij, want valt de meter een
 * nacht uit, dan schuift het op.
 */
(function (global) {
  'use strict';
  const { esc } = global.app;
  const t = (k, v) => global.t(k, v);

  /** "nog 6 nachten" of "nog 3 dagen", met een violette stip. */
  const label = (n, soort = 'nachten') => `<span class="nogtel">${esc(t(soort === 'nachten' ? 'nogmeten.nachten' : 'nogmeten.dagen', { n }))}</span>`;

  /** Hoeveel nachten er nog moeten, of 0 als er genoeg zijn of als het huis geen slimme meter heeft. */
  const nog = (telling) => (telling ? Math.max(0, telling.nodig - telling.nachten.length) : 0);

  /** Een staafje per nacht: vol is gemeten, gestippeld komt nog. */
  function nachten(telling) {
    const max = Math.max(1, ...telling.nachten);
    const staven = Array.from({ length: telling.nodig }, (_, i) => {
      const w = telling.nachten[i];
      return w == null ? '<i></i>' : `<i class="er" style="height: ${Math.max(8, (w / max) * 100).toFixed(0)}%"></i>`;
    }).join('');
    return `<div class="nognachten" role="img" aria-label="${esc(t('nogmeten.vanNachten', { n: telling.nachten.length, van: telling.nodig }))}">${staven}</div>`;
  }

  global.nogMeten = { label, nog, nachten };
})(window);
