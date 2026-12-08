/*
 * Deel van inrichten.js (opgesplitst op 22 november 2026): energie. Een gewoon script dat na
 * inrichten-klimaat.js laadt en zijn bovenste namen deelt met de andere delen van de pagina.
 */
'use strict';
/* global antwoorden, d, energieNu, esc, haal */
/* exported contractNu, naarRondleiding */
/** Het soort contract (stap 4): dezelfde rij als bij Energie › Contract en prijzen (contract.js). */
function contractNu() {
  const p = energieNu()?.prijzen ?? {};
  return contract.van(antwoorden().tarief, p.stroomDal != null) ?? (p.stroom != null ? 'enkel' : null);
}

/*
 * Naar Thuis, of naar de rondleiding (F24, blok 2c). Loopt het koppelen nog (besluit 202), dan eerst
 * wachten met de voortgang in beeld: Thuis openen kan pas als Home Assistant terug is. Na zeven
 * minuten gaat hij toch; de dienst geeft het eerder op.
 */
async function naarRondleiding(naar) {
  const tot = Date.now() + 7 * 60_000;
  let wacht = null;
  while (d.integ?.aanzetten?.bezig && Date.now() < tot) {
    if (!wacht) {
      wacht = document.createElement('div');
      wacht.className = 'aswacht';
      document.body.append(wacht);
    }
    wacht.innerHTML = `<div><h2 class="kop-2">${esc(koppelen.kop(d.integ))}</h2>${koppelen.inhoud(d.integ)}</div>`;
    await new Promise((klaar) => setTimeout(klaar, 2000));
    d.integ = await haal('api/integratie').catch(() => d.integ);
  }
  location.href = naar;
}
