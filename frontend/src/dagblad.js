/*
 * Het blad achter de klok op Thuis (besluit 435): de datum voluit, de week, de
 * zon op en onder, en een kleine kalender van deze en volgende week. Een dag
 * met een stip heeft iets: het afval, een afspraak of een herinnering. Een tik
 * op die dag laat zien wat. De gegevens zijn die van Te doen.
 */
(function (global) {
  'use strict';

  const { esc } = global.app;
  const t = global.t;
  const DAG = 86_400_000;

  /** Middernacht, een aantal dagen verder; via de kalender, want een dag met de klokwissel heeft geen 24 uur. */
  function middernacht(ms, erbij = 0) {
    const d = new Date(ms);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + erbij).getTime();
  }

  /** De week zoals op een kalender: week 1 is de week met de eerste donderdag. */
  function weekVan(ms) {
    const d = new Date(ms);
    const donderdag = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate() + 3 - ((d.getDay() + 6) % 7)));
    return Math.floor((donderdag.getTime() - Date.UTC(donderdag.getUTCFullYear(), 0, 1)) / DAG / 7) + 1;
  }

  /** Wat er op een dag staat, op tijd; wat de hele dag duurt eerst. */
  function opDag(ms) {
    const data = global.tedoen?.data();
    if (!data?.aan) return [];
    const van = middernacht(ms);
    const tot = middernacht(ms, 1);
    const daar = (x) => x >= van && x < tot;
    return [
      ...data.afspraken.filter((a) => daar(a.startMs)).map((a) => ({ ms: a.startMs, heel: a.heleDag, afval: a.bron === 'afval', tekst: a.tekst, wie: a.wie ?? null, kleur: global.tedoen.kleurVan(a) })),
      ...data.herinneringen.filter((h) => daar(h.ms)).map((h) => ({ ms: h.ms, heel: false, afval: false, tekst: h.tekst, wie: h.eigen ? null : (h.naam ?? null), kleur: 'td-klok' })),
    ].sort((a, b) => Number(b.heel) - Number(a.heel) || a.ms - b.ms);
  }

  /** De inhoud van het blad; `gekozen` is een moment op de dag die open staat. */
  function html(gekozen, zon) {
    const nu = Date.now();
    const vandaag = middernacht(nu);
    const kies = middernacht(gekozen ?? nu);
    const voluit = (ms) => global.taal.datum(ms, { weekday: 'long', day: 'numeric', month: 'long' });
    const groot = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    const { opMs, onderMs } = zon?.dag ?? {};
    const onder = [t('dag.week', { n: weekVan(nu) }), opMs && onderMs ? t('dag.zon', { op: global.taal.klok(opMs), onder: global.taal.klok(onderMs) }) : null].filter(Boolean).join(' · ');
    const aan = global.tedoen?.data()?.aan === true;

    const maandag = middernacht(nu, -((new Date(nu).getDay() + 6) % 7));
    const dagen = Array.from({ length: 14 }, (_, i) => middernacht(maandag, i));
    const vakje = (ms) => {
      const items = opDag(ms);
      const kleuren = [...new Set(items.map((x) => x.kleur))].slice(0, 3);
      const label = [voluit(ms), items.length ? t(items.length === 1 ? 'dag.een' : 'dag.meer', { n: items.length }) : null].filter(Boolean).join(', ');
      return `<button type="button" class="db-dag${ms === vandaag ? ' vandaag' : ''}" data-db-dag="${ms}" aria-pressed="${ms === kies}" aria-label="${esc(label)}"${ms < vandaag ? ' disabled' : ''}><b>${new Date(ms).getDate()}</b><span>${kleuren.map((k) => `<i class="${k}"></i>`).join('')}</span></button>`;
    };
    const items = opDag(kies);
    const lijst = items.length
      ? items.map((x) => `<div class="tdp-item"><i class="${x.kleur}"></i><span>${esc(x.tekst)}</span>${x.wie ? `<em class="tdp-wie">${esc(x.wie)}</em>` : ''}<small>${esc(x.heel ? (x.afval ? '' : t('tedoen.heleDag')) : global.taal.klok(x.ms))}</small></div>`).join('')
      : `<div class="tdp-item leeg">${esc(t('dag.niets'))}</div>`;
    const kalender = aan
      ? `<div class="db-week" role="group" aria-label="${esc(t('dag.tweeWeken'))}">${dagen.slice(0, 7).map((ms) => `<small aria-hidden="true">${esc(global.taal.datum(ms, { weekday: 'short' }).replace('.', ''))}</small>`).join('')}${dagen.map(vakje).join('')}</div>
        <div class="db-lijst" aria-live="polite"><h3>${esc(kies === vandaag ? t('w.vandaag') : groot(voluit(kies)))}</h3>${lijst}</div>
        <a class="db-naar" href="tedoen.html">${esc(t('dag.naarTeDoen'))} ›</a>`
      : '';
    return `<div class="weerkop"><h2 class="kop-3">${esc(groot(voluit(nu)))}</h2><button class="sluit" type="button" aria-label="${esc(t('kz.sluit'))}">×</button></div>
      <p class="mini db-onder">${esc(onder)}</p>${kalender}`;
  }

  global.dagblad = { html, weekVan };
})(window);
