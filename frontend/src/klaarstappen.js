/*
 * De stappen van Klaarzetten (besluit 246, schets Wand-Klaarzetten): dezelfde
 * rij op de pagina Klaarzetten, bij Functies en op de tegel Inrichten. Een stap
 * vinkt zichzelf af zodra SunArc hem ziet en heeft hooguit één knop: een
 * pagina in Home Assistant, een pagina in de app, of de spraakassistent maken.
 */
'use strict';

(function (global) {
  const { esc, haal, deur } = global.app;

  /** Wat telt: klaar en open. Kan erbij en niet te zien tellen niet mee. */
  const open = (f) => f.stappen.filter((s) => s.stand === 'open');

  /** Een ring met hoe ver een functie is; helemaal klaar is een vinkje. */
  function ring(f) {
    // Niets dat telt: een lege ring, geen vinkje.
    const deel = f.van ? f.klaar / f.van : 0;
    const r = 14;
    const o = 2 * Math.PI * r;
    if (deel >= 1) return '<svg class="kz-ring" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="14" fill="rgba(110,231,183,0.14)"/><path d="M11 17.5l4 4 8-9" fill="none" stroke="var(--mint)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const boog = f.van ? `<circle cx="17" cy="17" r="${r}" fill="none" stroke="var(--zon)" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="${(o * Math.max(0.04, deel)).toFixed(1)} ${o.toFixed(1)}" transform="rotate(-90 17 17)"/>` : '';
    return `<svg class="kz-ring" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="${r}" fill="none" stroke="rgb(var(--wit) / 0.12)" stroke-width="3.5"/>${boog}</svg>`;
  }

  /** De knop van een stap: alleen bij wat nog open is of niet te zien. */
  function knop(s) {
    if (s.stand === 'klaar') return `<span class="kz-doe klaar">${esc(t('kz.klaar'))}</span>`;
    if (s.app) return `<a class="kz-doe ha" href="${esc(s.app)}">${esc(t('kz.open'))}</a>`;
    if (s.ha) return global.app.inHA() ? `<button type="button" class="kz-doe ha naar" data-ha-pad="${esc(s.ha)}">${esc(t('kz.inHA'))}</button>` : `<span class="kz-doe mini">${esc(t('kz.inHA'))}</span>`;
    return '';
  }

  /** Eén stap: een nummer (of vinkje), wat het is, en zijn knop. De eerste open stap is aan de beurt. */
  function stap(s, i, nu) {
    const teken = s.stand === 'klaar' ? '✓' : s.stand === 'onbekend' ? '?' : s.stand === 'kan' ? '·' : String(i + 1);
    return `<li class="${s.stand}${nu ? ' nu' : ''}"><i aria-hidden="true">${teken}</i><b>${esc(s.titel)}</b><span>${esc(s.zin)}</span>${knop(s)}</li>`;
  }

  const NAMEN = { whisper: 'Whisper', piper: 'Piper', openwakeword: 'openWakeWord' };
  /*
   * Stem klaarzetten (aanvulling besluit 203): één knop onder de stappen. Hij
   * opent in Home Assistant de pagina van de add-on die aan de beurt is, en
   * SunArc kijkt mee tot de spraakassistent er staat.
   */
  function gidsKnop(g) {
    if (!g) return '';
    const naam = g.volgende === 'model' ? t('kz.gids.model') : NAMEN[g.volgende] ?? g.volgende;
    const label = g.volgende === 'assistent' ? t('kz.gids.maak') : g.aan ? t('kz.gids.verder', { naam }) : t('kz.gids.begin');
    return `<div class="kz-gids"><button type="button" class="kz-doe zelf${g.volgende === 'assistent' ? '' : ' naar'}" data-kz-gids>${esc(label)}</button><span>${esc(t(g.volgende === 'assistent' ? 'kz.gids.maakZin' : g.aan ? 'kz.gids.kijkt' : 'kz.gids.zin'))}</span></div>`;
  }

  function lijst(stappen, f = null) {
    const eerste = stappen.findIndex((s) => s.stand === 'open');
    return `<ol class="kz-rij">${stappen.map((s, i) => stap(s, i, i === eerste)).join('')}</ol>${gidsKnop(f?.gids)}`;
  }

  /** Bij Functies: wat nog open is van een functie, met een weg naar alles. */
  function nog(f, kop) {
    const o = open(f);
    if (!o.length) return '';
    return `<div class="kz-nog"><header><span>${esc(kop ?? f.zin)}</span><a href="klaarzetten.html#${esc(f.id)}">${esc(t('kz.alles'))}</a></header>${lijst(o, f)}</div>`;
  }

  /*
   * De tik op Stem klaarzetten: SunArc kijkt mee en zegt welke pagina in Home
   * Assistant open moet. Wie daarna terugkomt, komt weer op deze pagina uit
   * (basis.js, terugUitHA), niet op Thuis.
   */
  async function gids(knopje, klaar) {
    knopje.disabled = true;
    const res = await deur('api/stem-in-huis', { gids: true }).catch(() => null);
    // Niet gelukt: de knop zegt waarom.
    if (!res?.ok) {
      knopje.textContent = res?.status === 403 ? t('groep.beheerder') : t('groep.nietBewaard');
      return;
    }
    const uit = await res.json().catch(() => null);
    if (uit?.pad) {
      global.app.onthoudPagina(location.pathname.split('/').pop() + location.search + location.hash);
      if (!global.app.naarHAScherm(uit.pad)) global.app.vergeetPagina();
    }
    void klaar();
  }

  /** Zolang er iets loopt (de gids, of de spraakassistent maken): elke paar tellen opnieuw lezen. */
  let volgKlok = null;
  function volg(functies, klaar) {
    clearTimeout(volgKlok);
    if ((functies ?? []).some((f) => f.kijkt)) volgKlok = setTimeout(() => void klaar(), 2500);
  }

  /** Klikken op een stap: Home Assistant openen, of SunArc iets laten doen. */
  function klik(e, klaar) {
    const ha = e.target.closest('[data-ha-pad]');
    const zelf = e.target.closest('[data-kz-gids]');
    if (ha && ha.closest('.kz-rij')) {
      global.app.naarHAScherm(ha.dataset.haPad);
      return true;
    }
    if (zelf) {
      if (!zelf.disabled) void gids(zelf, klaar);
      return true;
    }
    return false;
  }

  const laad = () => haal('api/klaarzetten');

  global.klaarstappen = { open, ring, lijst, nog, klik, laad, volg };
})(window);
