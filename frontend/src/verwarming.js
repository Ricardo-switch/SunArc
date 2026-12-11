/*
 * Verwarming bij Klimaat (besluit 350, 397): waar de warmte vandaan komt, met per soort alleen wat erbij hoort, en
 * wat SunArc ermee doet. Stond eerst bij Energie; wie bij Klimaat zoekt, vindt het nu daar. Het
 * antwoord hoort bij de aansluiting (api/aansluiting), dus bewaren stuurt de aansluiting zoals Energie dat doet, met
 * alleen de verwarming anders. "Weet ik niet" is weg (besluit 397): iedereen weet wat er verwarmt.
 *   soortVerwarming.laad()  de aansluiting en het huis van de dienst
 *   soortVerwarming.vorm(k) het deel, voor wand en telefoon, met wat SunArc ermee doet; k = de kosten van Helpen bij
 *                           de verwarming (api/helpen), of null
 *   soortVerwarming.zin()   de korte zin in de lijst met delen
 *   soortVerwarming.stand() goed, leeg of null (nog niet geladen)
 *   soortVerwarming.na      wat er na laden of bewaren getekend moet worden
 */
const soortVerwarming = (function (global) {
  'use strict';
  const t = (k, p) => global.taal.t(k, p);
  const esc = (s) => global.app.esc(s);

  /** Wat de dienst zegt (api/aansluiting), of null. */
  let info = null;
  /** Het huis (api/huis), voor de thermostaten. */
  let huis = null;
  const BRONNEN = ['cv', 'warmtepomp', 'hybride', 'stadsverwarming', 'elektrisch', 'airco'];
  /** Een eigen tekening per soort, in de lijn van de kit. */
  const IK = {
    cv: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M12 9.5c1.6 1.4 2.4 2.7 2.4 4a2.4 2.4 0 0 1-4.8 0c0-1.1.6-2 1.3-2.7.1.9.5 1.4 1.1 1.4 0-1 0-1.8 0-2.7z"/><path d="M9 6h6"/>',
    warmtepomp: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="10" cy="12" r="4"/><path d="M10 8v8M6 12h8"/><path d="M17 9v6"/>',
    hybride: '<rect x="2.5" y="6" width="11" height="12" rx="2"/><circle cx="8" cy="12" r="3"/><rect x="15.5" y="4" width="6" height="16" rx="1.6"/><path d="M18.5 10.5c.9.8 1.3 1.6 1.3 2.3a1.3 1.3 0 0 1-2.6 0c0-.6.3-1.1.7-1.5z"/>',
    stadsverwarming: '<path d="M3 17h18"/><path d="M3 13h18"/><path d="M7 13V7h4v6"/><path d="M15 17v-6h4"/><circle cx="7" cy="5" r="1.4"/>',
    elektrisch: '<rect x="4" y="4" width="16" height="12" rx="2"/><path d="M8 8v4M12 8v4M16 8v4"/><path d="M7 20h10"/><path d="M12 16v4"/>',
    airco: '<rect x="3" y="5" width="18" height="8" rx="2.5"/><path d="M6 10h12"/><path d="M8 16c0 1.5-1 2-1 3M12 16c0 1.5-1 2-1 3M16 16c0 1.5-1 2-1 3"/>',
  };
  const svg = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IK[n]}</svg>`;
  /** De thermostaat die de hoofdverwarming aanzet (of de klep opent), per soort. */
  const THERMOSTAAT = { cv: 'energie.thermostaatKetel', warmtepomp: 'vw.thermostaat.warmtepomp', hybride: 'vw.thermostaat.warmtepomp', stadsverwarming: 'vw.thermostaat.stadsverwarming' };
  const ELEKTRISCH = ['infrarood', 'vloer', 'kachels'];
  /** De namen die Klimaat al voor zulke bronnen heeft, met een hoofdletter. */
  const ELEK_NAAM = { infrarood: 'bron.paneel', vloer: 'bron.vloer-elektrisch', kachels: 'bron.kachel' };
  const hoofd = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  /** Na een herstart van Home Assistant valt het vangnet terug op de oude stand van de thermostaat (terugplan.ts). */
  const CENTRAAL = ['cv', 'warmtepomp', 'hybride', 'stadsverwarming'];
  const OMSLAG = 2;
  const api = { laad, vorm, zin, stand, antwoord: () => info?.antwoorden?.verwarming ?? null, na: () => {} };

  async function laad() {
    const [a, h] = await Promise.allSettled([global.app.haal('api/aansluiting'), global.app.haal('api/huis')]);
    if (a.status === 'fulfilled') info = a.value;
    if (h.status === 'fulfilled') huis = h.value;
    api.na();
  }

  const v = () => info?.antwoorden?.verwarming ?? { soort: null, aanvoerC: null, thermostaat: null };
  /** Een oud antwoord "weet ik niet" telt als nog niet gekozen. */
  const soortNu = () => (BRONNEN.includes(v().soort) ? v().soort : null);

  function zin() {
    if (!info) return '…';
    const s = soortNu() ? t(`energie.soort.${soortNu()}`) : null;
    if (!s) return t('instellingen.nogKiezen');
    return v().aanvoerC && soortNu() !== 'stadsverwarming' && soortNu() !== 'elektrisch' ? t('energie.aanvoer', { soort: s, c: v().aanvoerC }) : s;
  }

  function stand() {
    return !info ? null : soortNu() ? 'goed' : 'leeg';
  }

  function thermostaatKeuze(x, soort) {
    const lijst = global.huismodel.thermostaten(huis);
    const voorstel = lijst[0];
    const nu = x.thermostaat ?? '';
    const opties = [['', voorstel ? t('energie.thermostaatUitHA', { naam: voorstel.naam, kamer: voorstel.kamer }) : t('energie.geenThermostaatHA')], ...lijst.map((y) => [y.sleutel, t('energie.naamKamer', { naam: y.naam, kamer: y.kamer })]), ['geen', t('inr.nietMee')]];
    return veld(
      t(THERMOSTAAT[soort]),
      `<select class="invoer" data-vw-thermostaat>${opties.map(([w, y]) => `<option value="${esc(w)}" ${w === nu ? 'selected' : ''}>${esc(y)}</option>`).join('')}</select>`,
      t('energie.thermostaatUitleg'),
    );
  }

  const veld = (label, binnen, uitleg) => `<label class="veldnaam vw-veld">${esc(label)}${binnen}</label>${uitleg ? `<p class="mini vw-uitleg">${esc(uitleg)}</p>` : ''}`;
  const getal = (data, waarde, { min, max, stap = 1, voor = '', na = '' }) =>
    `<span class="vw-getal">${voor ? `<i>${esc(voor)}</i>` : ''}<input class="invoer" type="number" inputmode="decimal" min="${min}" max="${max}" step="${stap}" ${data} value="${waarde ?? ''}">${na ? `<i>${esc(na)}</i>` : ''}</span>`;

  /** Wat er bij de soort hoort, en niets anders. */
  function vragen(x, soort) {
    const aanvoer = () =>
      veld(t('energie.aanvoerLabel'), getal('data-vw-aanvoer', x.aanvoerC, { min: 25, max: 90, na: '°C' }), t(soort === 'warmtepomp' ? 'vw.aanvoer.warmtepomp' : 'energie.aanvoerUitleg'));
    if (soort === 'cv' || soort === 'warmtepomp') return thermostaatKeuze(x, soort) + aanvoer();
    if (soort === 'hybride') return thermostaatKeuze(x, soort) + veld(t('vw.omslag'), getal('data-vw-omslag', x.omslagC, { min: -20, max: 15, na: '°C' }), t('vw.omslagZin', { c: `${OMSLAG}°` })) + aanvoer();
    if (soort === 'stadsverwarming') return thermostaatKeuze(x, soort) + veld(t('vw.gj'), getal('data-vw-gj', x.eurPerGj, { min: 1, max: 200, stap: 0.01, voor: '€' }), t('vw.gjZin'));
    if (soort === 'elektrisch') {
      const aan = new Set(x.elektrisch ?? []);
      return `<div class="vw-veld"><span class="veldnaam">${esc(t('vw.elek'))}</span><div class="keuzes vw-meer" role="group" aria-label="${esc(t('vw.elek'))}">${ELEKTRISCH.map((e) => `<button type="button" data-vw-elek="${e}" aria-pressed="${aan.has(e)}">${esc(hoofd(t(ELEK_NAAM[e])))}</button>`).join('')}</div></div>
        <p class="mini vw-uitleg">${esc(t('vw.perKamer'))}</p>`;
    }
    // Bij alleen airco's, of zolang er niets gekozen is, hoort er geen vraag bij.
    return '';
  }

  function vorm(kosten = null) {
    if (!info) return `<p class="klein">${esc(t('algemeen.laden'))}…</p>`;
    const x = v();
    const soort = soortNu();
    return `<div class="kopregel"><h2 class="kop-2">${esc(t('energie.verwarming'))}</h2></div>
    <div class="vw-vraag" data-verwarming>
      <div class="vw-vraagkop"><h3 class="kop-3">${esc(t('energie.waarWarmte'))}</h3>${soort ? '' : `<span class="vw-mist">${esc(t('instellingen.nogKiezen'))}</span>`}</div>
      <div class="vw-tegels" role="group" aria-label="${esc(t('energie.verwarming'))}">${BRONNEN.map((b) => `<button type="button" class="vw-tegel" data-vw-soort="${b}" aria-pressed="${b === soort}"><span class="vw-ic">${svg(b)}</span><b>${esc(t(`energie.bron.${b}`))}</b><small>${esc(t(`vw.zin.${b}`))}</small></button>`).join('')}</div>
      <div class="vw-onder"><div class="vw-vragen">${vragen(x, soort)}</div>${doet(kosten)}</div>
    </div>`;
  }

  const geld = (n) => global.taal.geld(n);

  /** Onder de tegels, op de wand rechts: wat SunArc met de soort doet. `kosten` zoals api/helpen ze geeft, of null. */
  function doet(kosten) {
    const soort = soortNu();
    if (!info || !soort) return '';
    const regels = [];
    const helpenZin = { cv: 'vw.doet.helpen.gas', warmtepomp: 'vw.doet.helpen.warmtepomp', hybride: 'vw.doet.helpen.hybride', stadsverwarming: 'vw.doet.helpen.stadsverwarming' }[soort];
    if (helpenZin) {
      const nu = kosten && kosten.ketel != null ? ` ${t('vw.doet.nu', { hoofd: geld(kosten.ketel), airco: geld(kosten.airco) })}` : '';
      regels.push(['klimaat', t('regeling.helpen'), t(helpenZin, { c: `${v().omslagC ?? OMSLAG}°` }) + nu, 'comfort.html#helpen']);
    }
    // Elektrisch heeft geen ketel om bij te helpen: een airco gaat gewoon voor.
    if (soort === 'elektrisch') regels.push(['klimaat', null, t('vw.doet.helpen.elektrisch'), null], ['opzon', t('indeling.rol.zon'), t('vw.doet.zon'), 'energie.html#zon']);
    if (soort === 'airco') regels.push(['airco', null, t('vw.doet.airco'), null]);
    if (CENTRAAL.includes(soort)) regels.push(['thermostaat', t('kp.vangnet'), t('vw.doet.vangnet'), null]);
    const ik = (n) => global.iconen?.svg?.(n) ?? '';
    return `<div class="vw-doet" data-vw-doet><h3 class="kop-3">${esc(t('vw.doet'))}</h3>${regels
      .map(([ic, kop, z, naar]) => `<div class="vw-regel"><span class="vw-dic">${ik(ic)}</span><div>${kop ? `<b>${naar ? `<a href="${naar}">${esc(kop)} ›</a>` : esc(kop)}</b>` : ''}<span>${esc(z)}</span></div></div>`)
      .join('')}</div>`;
  }

  /** De aansluiting zoals Energie hem stuurt, met de nieuwe verwarming; wat hier niet gekozen is, houdt de dienst. */
  function bewaar(nieuw) {
    const x = info.antwoorden;
    const opZon = Object.fromEntries(Object.entries(x.opZon ?? {}).filter(([, w]) => typeof w === 'boolean'));
    info = { ...info, antwoorden: { ...x, verwarming: nieuw } };
    api.na();
    global.groep.bewaarStraks(async () => {
      const uit = await global.groep.stuur('api/aansluiting', { panelen: x.panelen, zekering: x.zekering ?? null, tarief: x.tarief ?? null, verwarming: nieuw, voorkantZon: x.voorkantZon ?? null, dak: x.dak ?? null, elders: x.elders ?? {}, daken: x.daken ?? null, opZon, opZonUit: x.opZonUit ?? [], laden: x.laden ?? { aan: {}, rol: {}, instelling: {} }, accu: x.accu ?? { aan: {}, zelf: [], instelling: {} } });
      if (uit?.ok) {
        info = uit.antwoord;
        api.na();
      }
      return uit;
    });
  }

  /** Een getal uit een veld, binnen de grenzen, of null als het leeg is. */
  function leesGetal(el, min, max, stap = 1) {
    const n = Number(String(el.value).replace(',', '.'));
    if (el.value === '' || !Number.isFinite(n)) return null;
    return Math.min(max, Math.max(min, Math.round(n / stap) * stap));
  }

  document.addEventListener('click', (e) => {
    const doel = /** @type {HTMLElement} */ (e.target);
    if (!info) return;
    const knop = /** @type {HTMLElement | null} */ (doel.closest?.('[data-vw-soort]'));
    if (knop) return bewaar({ ...v(), soort: knop.dataset.vwSoort });
    const elek = /** @type {HTMLElement | null} */ (doel.closest?.('[data-vw-elek]'));
    if (elek) {
      const nu = new Set(v().elektrisch ?? []);
      if (nu.has(elek.dataset.vwElek)) nu.delete(elek.dataset.vwElek);
      else nu.add(elek.dataset.vwElek);
      bewaar({ ...v(), elektrisch: ELEKTRISCH.filter((x) => nu.has(x)) });
    }
  });
  document.addEventListener('change', (e) => {
    const el = /** @type {HTMLInputElement} */ (e.target);
    if (!info || !el.matches?.('[data-vw-thermostaat], [data-vw-aanvoer], [data-vw-omslag], [data-vw-gj]')) return;
    if (el.matches('[data-vw-thermostaat]')) return bewaar({ ...v(), thermostaat: el.value || null });
    if (el.matches('[data-vw-omslag]')) return bewaar({ ...v(), omslagC: leesGetal(el, -20, 15) });
    if (el.matches('[data-vw-gj]')) return bewaar({ ...v(), eurPerGj: leesGetal(el, 1, 200, 0.01) });
    bewaar({ ...v(), aanvoerC: leesGetal(el, 25, 90) });
  });

  return api;
})(window);

void soortVerwarming.laad();
