/*
 * Het geluid van de bel voor meldingen (niet de deurbel): een kort, zelf
 * gemaakt geluid als er iets nieuws is dat aandacht vraagt.
 *
 * - Per scherm, in deze browser (`sc-belgeluid`): de wand in de gang mag harder
 *   dan die in de slaapkamer. Alleen op een wand; een telefoon heeft zijn eigen
 *   meldingen. Zonder keuze is het uit.
 * - Een melding klinkt één keer (`sc-belgeluid-kent`), ook na opnieuw laden, en
 *   een paar tegelijk ook. Een nieuwe versie en een mijlpaal klinken niet; rook
 *   heeft zijn eigen scherm en gaat hier niet langs.
 * - 's Nachts stil, met de tijden van Scherm uit. Wat dan binnenkwam, klinkt
 *   's ochtends niet alsnog.
 *
 * Een browser laat pas geluid horen na een aanraking. Kan het nog niet, dan
 * staat dat op het scherm tot iemand het aantikt.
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
    if (!uit.nieuw || !w.aan || global.app.telStand()) return;
    if (w.nacht) {
      const n = await nacht();
      if (inNacht(n.van, n.tot, new Date())) return;
    }
    if (!(await speel(w))) zegTik();
  }

  /* ----------------------------------------------- eerst een aanraking */

  /** Op het scherm dat nog niet is aangeraakt: één tik, dan kan de bel klinken. */
  function zegTik() {
    if (document.querySelector('[data-belgeluid-tik]')) return;
    const el = document.createElement('div');
    el.className = 'beltik';
    el.dataset.belgeluidTik = '';
    el.setAttribute('role', 'status');
    el.textContent = global.t('belgeluid.tik');
    document.body.append(el);
    const weg = async () => {
      if (!(await kan())) return;
      el.remove();
      removeEventListener('pointerup', weg, true);
    };
    addEventListener('pointerup', weg, true);
  }
  async function begin() {
    if (keuze().aan && !global.app.telStand() && !(await kan())) zegTik();
  }

  global.belgeluid = { WELKE, keuze, speel, bij, begin, nacht, vergelijk, inNacht, bewaar: (w) => schrijf(KEUZE, { ...keuze(), ...w }) };
})(window);
