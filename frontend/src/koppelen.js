/*
 * Koppelen met Home Assistant (rapport 3, blok 2c; aanvulling besluit 202). Eén
 * stuk voor drie plekken: de stap meteen na Welkom bij Inrichten, Toegang (waar
 * de melding in de bel heen gaat) en later het blad Vernieuwd. Het zegt wat de
 * koppeling doet, dat Home Assistant één keer opnieuw start, en volgt daarna
 * de stappen tot hij terug is: een vinkje, of waarom het niet lukte.
 *
 * Wat de add-on doet, staat in assistent-aan.ts: neerzetten, Home Assistant
 * herstarten (alleen na de tik op de knop) en toevoegen. De stand staat in de
 * dienst; laadt de pagina tijdens het herstarten opnieuw, dan ziet hij waar het is.
 *
 * `stand(i)` zegt hoe het ervoor staat, `klopt(i)` of er niets meer hoeft,
 * `inhoud(i)` geeft de uitleg met de knop of de voortgang, `start()` begint, en
 * `volg(i, opnieuw)` kijkt elke twee tellen zolang het loopt.
 */
'use strict';

const koppelen = (() => {
  const esc = (s) => window.app.esc(s);
  const t = (k, p) => window.taal.t(k, p);
  const STAPPEN = ['neerzetten', 'herstarten', 'toevoegen'];

  /**
   * Hoe de koppeling ervoor staat: bezig, klaar, hacs (staat er via HACS en is toegevoegd),
   * hacsToevoegen, toevoegen, bijwerken, overzetten (de oude naam), fout, of zelf (geen add-on:
   * dan gaat het via HACS met het adres en de sleutel).
   */
  function stand(i) {
    const a = i?.aanzetten;
    if (a?.bezig) return 'bezig';
    if (i?.staat === 'anders') return i.toegevoegd === false ? 'hacsToevoegen' : 'hacs';
    if (!a) return i?.toegevoegd === true ? 'klaar' : 'zelf';
    const nodig = i.oudeKoppeling === true ? 'overzetten' : i.toegevoegd !== true ? 'toevoegen' : i.geladen != null && i.versie != null && i.geladen !== i.versie ? 'bijwerken' : null;
    if (!nodig) return 'klaar';
    return a.fout ? 'fout' : nodig;
  }
  const klopt = (i) => ['klaar', 'hacs'].includes(stand(i));

  /** Wat je erbij krijgt (besluit 363 voor het vangnet en de schakelaar). */
  function wat(vink) {
    return `<ul class="kp-wat">${['praten', 'vangnet', 'schakelaar']
      .map((x) => `<li><span class="kp-ik${vink ? ' vink' : ''}" aria-hidden="true">${vink ? '✓' : window.iconen.svg({ praten: 'praten', vangnet: 'goed', schakelaar: 'thermostaat' }[x])}</span><span><b>${esc(t(`kp.${x}`))}</b><span>${esc(t(`kp.${x}Zin`))}</span></span></li>`)
      .join('')}</ul>`;
  }

  /** De stappen terwijl het loopt, met de telling bij het herstarten. */
  function voortgang(a) {
    const nog = a.stap === 'herstarten' && a.herstartMs ? Math.max(5, 60 - Math.round((Date.now() - a.herstartMs) / 1000)) : null;
    const lijst = a.stap === 'oudeWeg' || a.klaar.includes('oudeWeg') ? [...STAPPEN, 'oudeWeg'] : STAPPEN;
    return `<ol class="kp-stappen">${lijst
      .map((s, n) => {
        const klaar = a.klaar.includes(s);
        const nu = a.stap === s;
        return `<li class="${klaar ? 'klaar' : nu ? 'nu' : ''}"><span class="nr" aria-hidden="true">${klaar ? '✓' : nu ? '' : n + 1}</span><span>${esc(t(`inr.as.s.${s}`))}</span><small>${nu && nog != null ? esc(t('inr.as.nog', { n: nog })) : ''}</small></li>`;
      })
      .join('')}</ol>`;
  }

  /** De stappen in HACS, zoals bij Toegang. */
  const hacs = () => `<ol class="kp-hacs">${[1, 2, 3, 4].map((n) => `<li>${t(`toegang.hacs.${n}`)}${n === 3 ? '<div class="sleutel">https://github.com/Ricardo-switch/SunArc</div>' : ''}</li>`).join('')}</ol>`;

  /**
   * Het hele stuk, zonder kop: `knop` is de knop die verder gaat als het klopt (bij Inrichten
   * Volgende, op Toegang niets). De knop om te koppelen heeft data-koppel.
   */
  function inhoud(i, { verder = '' } = {}) {
    const s = stand(i);
    const a = i?.aanzetten;
    const blok = (zin, knoppen, soort = '') => `<div class="kp-blok${soort ? ` ${soort}` : ''}" aria-live="polite"><p>${zin}</p>${knoppen ? `<div class="kp-knoppen">${knoppen}</div>` : ''}</div>`;
    const koppel = (sleutel) => `<button type="button" class="knop knop-licht" data-koppel>${esc(t(sleutel))}</button>`;
    if (s === 'bezig') return `${voortgang(a)}${blok(esc(t(a.stap === 'herstarten' ? 'kp.bezigHerstart' : 'kp.bezig')), '')}`;
    if (s === 'klaar' || s === 'hacs') return `${wat(true)}${blok(esc(t(s === 'hacs' ? 'kp.viaHacs' : 'kp.gekoppeld')), verder, 'goed')}`;
    if (s === 'hacsToevoegen') return `${wat(false)}${blok(esc(t('toegang.nietToegevoegd')), verder)}`;
    if (s === 'zelf') return `${wat(false)}<p class="kp-noot">${esc(t('kp.zelf'))}</p>${hacs()}<p class="kp-noot">${esc(t('kp.zelfSleutel'))} <a href="toegang.html#koppeling">${esc(t('kp.naarToegang'))} ›</a></p>${verder ? blok('', verder) : ''}`;
    if (s === 'fout') return `${wat(false)}${blok(esc(t('inr.as.fout', { fout: a.fout })), koppel('inr.as.opnieuw'), 'fout')}`;
    if (s === 'bijwerken') return `${blok(esc(t('kp.bijwerkenZin')), koppel('basis.versie.bijwerken'))}`;
    if (s === 'overzetten') return `${blok(esc(t('inr.as.overzetten')), koppel('inr.as.overzetKnop'))}`;
    return `${wat(false)}${blok(esc(t('kp.herstart')), koppel('kp.knop'))}`;
  }

  /** De kop bij de stand: wat er nu gebeurt, of wat er te doen is. */
  function kop(i) {
    const s = stand(i);
    return t({ bezig: 'kp.bezigKop', klaar: 'kp.klaarKop', hacs: 'kp.klaarKop', bijwerken: 'kp.bijwerkenKop' }[s] ?? 'kp.kop');
  }

  /**
   * Beginnen (alleen na een tik). Onthoud waar je was: laadt de app van Home
   * Assistant de pagina opnieuw, dan opent hij weer hier (basis.js, terugUitHA).
   */
  async function start(plek) {
    if (plek) window.app.onthoudInrichten('ha', plek);
    const res = await window.app.deur('api/integratie', { aanzetten: true }).catch(() => null);
    return res?.ok ? res.json().catch(() => null) : null;
  }

  /** Zolang het loopt elke twee tellen de stand; `opnieuw(i)` tekent. Eén keer tegelijk. */
  let kijk = null;
  function volg(i, opnieuw) {
    if (!i?.aanzetten?.bezig || kijk) return;
    kijk = setTimeout(async () => {
      kijk = null;
      const nu = await window.app.haal('api/integratie').catch(() => i);
      opnieuw(nu);
    }, 2000);
  }

  return { stand, klopt, inhoud, kop, start, volg };
})();
