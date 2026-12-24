/*
 * Het geluid van de bel voor meldingen (niet de deurbel): een kort, zelf
 * gemaakt geluid als er iets nieuws is dat aandacht vraagt.
 *
 * - Per scherm, in deze browser (`sc-belgeluid`): de wand in de gang mag harder
 *   dan die in de slaapkamer. Ook op een telefoon, zolang de app daar openstaat;
 *   een bericht met de app dicht heeft het geluid van de telefoon zelf. Zonder
 *   keuze is het uit.
 * - De keuzes (`vorm`) staan in het blad met meldingen en bij Extra's: één
 *   formulier, dat zijn tikken zelf afhandelt.
 * - Een melding klinkt één keer (`sc-belgeluid-kent`), ook na opnieuw laden, en
 *   een paar tegelijk ook. Een nieuwe versie en een mijlpaal klinken niet; rook
 *   heeft zijn eigen scherm en gaat hier niet langs.
 * - 's Nachts stil, met de tijden van Scherm uit. Wat dan binnenkwam, klinkt
 *   's ochtends niet alsnog.
 *
 * Een browser laat pas geluid horen na een aanraking. Kan het nog niet, dan
 * staat dat op de wand tot iemand het aantikt. Een telefoon raak je toch aan:
 * daar gaat het vanzelf.
 */
(function (global) {
  'use strict';
  if (global.belgeluid) return;

  const KEUZE = 'sc-belgeluid';
  const KENT = 'sc-belgeluid-kent';
  /** Zo lang mag er niet gekeken zijn om iets nog nieuw te noemen: daarna was het scherm uit of weg. */
  const VERS_MS = 5 * 60_000;
  /** Zo lang blijft een melding bekend nadat hij wegging: na een herstart van de dienst komt hij soms even terug. */
  const ONTHOUD_MS = 10 * 60_000;
  const STANDAARD = { aan: false, welk: 'druppel', hard: 50, nacht: true };
  const WELKE = ['druppel', 'belletje', 'tonen', 'hout'];

  const lees = (sleutel) => {
    try {
      return JSON.parse(localStorage.getItem(sleutel) ?? 'null');
    } catch {
      return null;
    }
  };
  const schrijf = (sleutel, waarde) => {
    try {
      localStorage.setItem(sleutel, JSON.stringify(waarde));
    } catch {
      // Dan alleen voor nu.
    }
  };
  const keuze = () => ({ ...STANDAARD, ...lees(KEUZE) });

  /* ------------------------------------------------------------ klinken */

  /** @type {AudioContext | null} */
  let doos = null;
  /** De geluidskist, of null als deze browser er geen heeft. */
  function kist() {
    const Kist = global.AudioContext;
    if (!doos && Kist) doos = new Kist();
    return doos;
  }
  /** Kan er nu geluid uit? Zonder aanraking zegt een browser hier nee. */
  async function kan() {
    const k = kist();
    if (!k) return false;
    if (k.state !== 'running') await Promise.race([k.resume().catch(() => {}), new Promise((ok) => setTimeout(ok, 400))]);
    return k.state === 'running';
  }

  /** Eén toon: van hoogte `a` naar `b`, aan in een paar duizendsten en dan uitstervend. */
  function toon(k, uit, { op = 0, a, b = a, duur, sterk = 1, vorm = 'sine' }) {
    const t = k.currentTime + 0.02 + op;
    const o = k.createOscillator();
    const g = k.createGain();
    o.type = vorm;
    o.frequency.setValueAtTime(a, t);
    if (b !== a) o.frequency.exponentialRampToValueAtTime(b, t + Math.min(0.09, duur));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(sterk, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duur);
    o.connect(g).connect(uit);
    o.start(t);
    o.stop(t + duur + 0.02);
  }
  const GELUID = {
    druppel: [{ a: 520, b: 1350, duur: 0.16, sterk: 0.8 }, { op: 0.17, a: 640, b: 1700, duur: 0.22, sterk: 0.55 }],
    // Een klein belletje: de grondtoon met zijn boventonen, die eerder wegsterven.
    belletje: [{ a: 1318, duur: 1.4, sterk: 0.5 }, { a: 2637, duur: 0.8, sterk: 0.2 }, { a: 3560, duur: 0.35, sterk: 0.1 }],
    tonen: [{ a: 659, duur: 0.45, sterk: 0.6, vorm: 'triangle' }, { op: 0.2, a: 880, duur: 0.7, sterk: 0.55, vorm: 'triangle' }],
    hout: [{ a: 430, b: 300, duur: 0.09, sterk: 1 }, { a: 1150, b: 700, duur: 0.03, sterk: 0.4 }, { op: 0.14, a: 520, b: 370, duur: 0.1, sterk: 0.9 }, { op: 0.14, a: 1400, b: 850, duur: 0.03, sterk: 0.35 }],
  };
  /** Laat een geluid horen; false als deze browser het nog niet toelaat. */
  async function speel({ welk, hard } = keuze()) {
    if (!(await kan())) return false;
    const k = /** @type {AudioContext} */ (doos);
    const uit = k.createGain();
    uit.gain.value = (Math.max(5, Math.min(100, Number(hard) || 50)) / 100) ** 2;
    uit.connect(k.destination);
    for (const x of GELUID[welk] ?? GELUID.druppel) toon(k, uit, x);
    dispatchEvent(new CustomEvent('sc-belgeluid', { detail: welk }));
    return true;
  }

  /* ------------------------------------------------------------ wanneer */

  /** Vraagt deze melding om een geluid? */
  const klinkt = (m) => !!m.aandacht && !['update', 'versie', 'mijlpaal', 'rook'].includes(m.soort);

  /**
   * Wat er nieuw is ten opzichte van wat dit scherm al kende, en wat het nu
   * kent. Zonder geheugen, of als er lang niet gekeken is, is er niets nieuw.
   */
  function vergelijk(kent, actief, nu) {
    const vers = kent != null && nu - kent.ms <= VERS_MS;
    const ids = {};
    for (const [id, ms] of Object.entries(kent?.ids ?? {})) if (nu - ms <= ONTHOUD_MS) ids[id] = ms;
    const nieuw = vers ? actief.filter((m) => klinkt(m) && ids[m.id] == null) : [];
    for (const m of actief) ids[m.id] = nu;
    return { nieuw: nieuw.length > 0, kent: { ms: nu, ids } };
  }

  /** Binnen de nacht, ook als die over middernacht loopt. */
  function inNacht(van, tot, nu) {
    const min = (s) => Number(String(s).slice(0, 2)) * 60 + Number(String(s).slice(3, 5));
    const m = nu.getHours() * 60 + nu.getMinutes();
    return min(van) < min(tot) ? m >= min(van) && m < min(tot) : m >= min(van) || m < min(tot);
  }
  /** De tijden van Scherm uit; zonder voorkeuren zoals die standaard staan. */
  async function nacht() {
    const v = await global.app.haal('api/voorkeuren').catch(() => null);
    return { van: v?.wand?.niemand?.van ?? '23:00', tot: v?.wand?.niemand?.tot ?? '07:00' };
  }

  /** De bel kreeg de meldingen van nu: klinkt er iets? */
  async function bij(actief) {
    const uit = vergelijk(lees(KENT), actief, Date.now());
    schrijf(KENT, uit.kent);
    const w = keuze();
    if (!uit.nieuw || !w.aan) return;
    if (w.nacht) {
      const n = await nacht();
      if (inNacht(n.van, n.tot, new Date())) return;
    }
    if (!(await speel(w))) zegTik();
  }

  /* ----------------------------------------------- eerst een aanraking */

  /** Op het scherm dat nog niet is aangeraakt: één tik, dan kan de bel klinken. */
  function zegTik() {
    if (global.app.telStand()) return bijTik(() => {});
    if (document.querySelector('[data-belgeluid-tik]')) return;
    const el = document.createElement('div');
    el.className = 'beltik';
    el.dataset.belgeluidTik = '';
    el.setAttribute('role', 'status');
    el.textContent = global.t('belgeluid.tik');
    document.body.append(el);
    bijTik(() => el.remove());
  }
  /** Bij de eerste aanraking mag er geluid uit. */
  function bijTik(klaar) {
    const weg = async () => {
      if (!(await kan())) return;
      klaar();
      removeEventListener('pointerup', weg, true);
    };
    addEventListener('pointerup', weg, true);
  }
  async function begin() {
    if (keuze().aan && !(await kan())) zegTik();
  }

  /* -------------------------------------------------------- de keuzes */

  const bewaar = (w) => schrijf(KEUZE, { ...keuze(), ...w });
  /** De stille uren, zodra ze gelezen zijn. */
  let uren = null;
  let fout = false;

  /** De keuzes voor dit scherm: aan of uit, welk geluid, hoe hard, en stil in de nacht. */
  function vorm() {
    const t = global.t;
    const g = keuze();
    const tel = global.app.telStand();
    const dicht = g.aan ? '' : 'disabled';
    if (!uren) void nacht().then((n) => ((uren = n), ververs()));
    const schakel = (wat, aan, naam, uit = '') => `<button type="button" class="schakelaar" role="switch" aria-checked="${aan}" aria-label="${naam}" data-bg-schakel="${wat}" ${uit}></button>`;
    return `<div class="bg-vorm" data-belgeluid-vorm>
      <div class="bg-rij"><span><b>${t('functies.geluid.aan')}</b><small>${t(tel ? 'functies.geluid.uitlegTel' : 'functies.geluid.uitleg')}</small></span>${schakel('aan', g.aan, t('functies.geluid.aan'))}</div>
      <div class="bg-kies" role="group" aria-label="${t('functies.geluid.welk')}">${WELKE.map((w) => `<button type="button" data-bg-welk="${w}" aria-pressed="${w === g.welk}" ${dicht}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>${t(`functies.geluid.${w}`)}</button>`).join('')}</div>
      <label class="bg-hard"><span><b>${t('functies.geluid.hard')}</b><b class="waarde" data-bg-pct>${g.hard}%</b></span>
        <input type="range" min="10" max="100" step="5" value="${g.hard}" data-bg-hard aria-label="${t('functies.geluid.hard')}" ${dicht}></label>
      <div class="bg-rij"><span><b>${t('functies.geluid.nacht')}</b><small>${uren ? t(tel ? 'functies.geluid.nachtKort' : 'functies.geluid.nachtZin', uren) : ''}</small></span>${schakel('nacht', g.nacht, t('functies.geluid.nacht'), dicht)}</div>
      ${fout ? `<p class="bg-fout" role="status">${t('functies.geluid.kanNiet')}</p>` : ''}
      <p class="mini geen-marge">${t(tel ? 'functies.geluid.dicht' : 'functies.geluid.tik')}</p></div>`;
  }
  /** Elk formulier op de pagina zoals het nu is; wat je vasthad, houdt de aandacht. */
  function ververs() {
    document.querySelectorAll('[data-belgeluid-vorm]').forEach((el) => {
      const nu = /** @type {HTMLElement | null} */ (document.activeElement);
      const vast = nu && el.contains(nu) ? ['bgSchakel', 'bgWelk', 'bgHard'].find((k) => nu.dataset[k] != null) : null;
      const zoek = vast ? `[data-${vast.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}${nu.dataset[vast] ? `="${nu.dataset[vast]}"` : ''}]` : null;
      const nieuw = document.createElement('div');
      nieuw.innerHTML = vorm();
      const f = /** @type {HTMLElement} */ (nieuw.firstElementChild);
      el.replaceWith(f);
      if (zoek) /** @type {HTMLElement | null} */ (f.querySelector(zoek))?.focus();
    });
  }
  /** Een keuze bewaren en laten horen, behalve bij de nacht en bij uit. */
  async function kies(w, horen) {
    bewaar(w);
    fout = false;
    ververs();
    dispatchEvent(new CustomEvent('sc-belgeluid-keuze'));
    if (horen && keuze().aan && !(await speel())) {
      fout = true;
      ververs();
    }
  }
  document.addEventListener('click', (e) => {
    const k = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest?.('[data-bg-schakel], [data-bg-welk]'));
    if (!k) return;
    if (k.dataset.bgWelk) return void kies({ welk: k.dataset.bgWelk }, true);
    const aan = k.getAttribute('aria-checked') !== 'true';
    void kies({ [/** @type {string} */ (k.dataset.bgSchakel)]: aan }, k.dataset.bgSchakel === 'aan');
  });
  const schuif = (e) => {
    const el = /** @type {HTMLInputElement} */ (e.target);
    return el.matches?.('[data-bg-hard]') ? el : null;
  };
  document.addEventListener('input', (e) => {
    const el = schuif(e);
    const pct = el?.closest('label')?.querySelector('[data-bg-pct]');
    if (el && pct) pct.textContent = `${el.value}%`;
  });
  document.addEventListener('change', (e) => {
    const el = schuif(e);
    if (el) void kies({ hard: Number(el.value) }, true);
  });

  global.belgeluid = { WELKE, keuze, speel, bij, begin, nacht, vergelijk, inNacht, bewaar, vorm };
})(window);
