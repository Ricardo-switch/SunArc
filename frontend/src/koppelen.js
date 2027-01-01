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
 * `volg(i, opnieuw)` kijkt elke twee tellen zolang het loopt. Het blad van de bel (koppelblad.js, besluit 443) gebruikt
 * dezelfde stand, uitleg en stappen.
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
    // Via HACS of met de hand, maar te oud (besluit 454): de add-on neemt hem over.
    if (i?.staat === 'anders' && i.verouderd && i.toegevoegd !== false && a) return a.fout ? 'fout' : 'bijwerken';
    if (i?.staat === 'anders') return i.toegevoegd !== false ? 'hacs' : a?.fout ? 'fout' : 'hacsToevoegen';
    if (!a) return i?.toegevoegd === true ? 'klaar' : 'zelf';
    const nodig = i.oudeKoppeling === true ? 'overzetten' : i.toegevoegd !== true ? 'toevoegen' : i.geladen != null && i.versie != null && i.geladen !== i.versie ? 'bijwerken' : null;
    if (!nodig) return 'klaar';
    return a.fout ? 'fout' : nodig;
  }
  const klopt = (i) => ['klaar', 'hacs'].includes(stand(i));

  const IK = {
    praten: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
    telefoon: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    vangnet: '<path d="M12 3l7.5 3v5.5c0 4.6-3.1 7.9-7.5 9.5-4.4-1.6-7.5-4.9-7.5-9.5V6z"/><path d="m8.8 12 2.3 2.3 4.2-4.6"/>',
    schakelaar: '<rect x="2.5" y="7" width="19" height="10" rx="5"/><circle cx="7.5" cy="12" r="2.4"/>',
    vink: '<path d="M5 12l5 5 9-10"/>',
  };
  const svg = (naam) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IK[naam]}</svg>`;

  /**
   * Waarom je SunArc Link nodig hebt (besluit 363 voor het vangnet en de schakelaar, 443 voor de rest), met of het al
   * werkt. De losse app gaat door de add-on: op een eigen server staat hij er niet bij.
   */
  function wat(i, af) {
    const delen = ['praten', ...(i?.aanzetten ? ['telefoon'] : []), 'vangnet', 'schakelaar'];
    return `<ul class="kp-wat">${delen
      .map((x) => {
        const later = x === 'schakelaar';
        const klaar = af && !later;
        return `<li><span class="kp-ik${klaar ? ' vink' : ''}" aria-hidden="true">${svg(klaar ? 'vink' : x)}</span><b>${esc(t(`kp.${x}`))}</b><em class="${later ? 'later' : af ? 'goed' : ''}">${esc(t(later ? 'kp.later' : af ? `kp.nu.${x}` : 'kp.nogNiet'))}</em><span>${esc(t(`kp.${x}Zin`))}</span></li>`;
      })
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
    if (s === 'klaar' || s === 'hacs') return `${wat(i, true)}${blok(esc(t(s === 'hacs' ? 'kp.viaHacs' : 'kp.gekoppeld')), verder, 'goed')}`;
    if (s === 'hacsToevoegen') return `${wat(i, false)}${a ? blok(esc(t(i.geladen != null ? 'kp.hacsZin' : 'kp.herstart')), koppel('kp.voegToe')) : blok(esc(t('toegang.nietToegevoegd')), verder)}`;
    if (s === 'zelf') return `${wat(i, false)}<p class="kp-noot">${esc(t('kp.zelf'))}</p>${hacs()}<p class="kp-noot">${esc(t('kp.zelfSleutel'))} <a href="toegang.html#koppeling">${esc(t('kp.naarToegang'))} ›</a></p>${verder ? blok('', verder) : ''}`;
    if (s === 'fout') return `${wat(i, false)}${blok(esc(t('inr.as.fout', { fout: a.fout })), koppel('inr.as.opnieuw'), 'fout')}`;
    if (s === 'bijwerken') return `${blok(esc(t(i.staat === 'anders' ? 'kp.verouderdZin' : 'kp.bijwerkenZin', { versie: i.versie, nieuw: i.nieuw })), koppel('basis.versie.bijwerken'))}`;
    if (s === 'overzetten') return `${blok(esc(t('inr.as.overzetten')), koppel('inr.as.overzetKnop'))}`;
    return `${wat(i, false)}${blok(esc(t('kp.herstart')), koppel('kp.knop'))}`;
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

  /** Zolang het loopt elke twee tellen de stand; `opnieuw(i)` tekent. Per plek één keer tegelijk: de pagina en het blad van de bel. */
  const kijk = new Set();
  function volg(i, opnieuw, plek = 'pagina') {
    if (!i?.aanzetten?.bezig || kijk.has(plek)) return;
    kijk.add(plek);
    setTimeout(async () => {
      kijk.delete(plek);
      const nu = await window.app.haal('api/integratie').catch(() => i);
      opnieuw(nu);
    }, 2000);
  }

  return { stand, klopt, inhoud, kop, start, volg, hacs };
})();
/** Zo ziet basis-meldingen.js of dit script al in de pagina staat. */
window.koppelen = koppelen;
