/*
 * Eén schuif voor elke tijd in SunArc (schetsen Wand-Tijd-Kiezen en
 * Tel-Tijd-Kiezen): hoe lang, om hoe laat, van en tot, en voor of na de zon.
 *
 * Een pagina zet `tijdschuif.html(sleutel, conf)` in haar eigen html en krijgt
 * elke verandering terug via `op`. De schuif wordt bij zijn sleutel
 * teruggezocht, dus hij blijft de vinger volgen als de pagina zich intussen
 * opnieuw tekent.
 *
 *   g        [waarde, ...] waar de grepen staan
 *   schaal   [[waarde, plek in %], ...]; korte tijden krijgen meer ruimte
 *   stap     (waarde) => stap op die plek
 *   afstand  hoe ver de grepen minstens uit elkaar blijven; verst hoe ver hooguit
 *   hoogst   verder dan deze waarde gaat een greep niet, ook al loopt de balk door
 *   merken   [{ v, boven, onder }] streepjes waar je op kunt tikken
 *   achter   css-achtergrond van de balk; vlakken(g) de gekleurde delen
 *   streep   een vast moment in de balk, zoals het eind van het dagdeel
 *   zegt     (i, waarde) => de tekst voor een schermlezer
 *   in       eigen html in de balk; met `hoogte` (breedte / hoogte) vult die de hele balk
 *   groot    (g) => [wat, tot wanneer]; met `tijden` [naam, ...] een tijd per greep
 *   woorden  (g) => { naam: tekst } voor elk [data-ts-mee="naam"] op de pagina
 *   op       (g, klaar) bij elke stap; klaar als de vinger loslaat
 *   wacht    zoveel ms na de laatste tik pas klaar, voor een pagina die meteen bewaart
 */
(function (global) {
  'use strict';
  if (global.tijdschuif) return;

  const { esc, klokVan, haal } = global.app;
  const t = (k, p) => global.t(k, p);
  const klem = (x, a, b) => Math.max(a, Math.min(b, x));
  const DAG = 1440;

  /** Per sleutel wat de pagina het laatst tekende, en welke greep gekozen is. */
  const conf = new Map();
  const gekozen = new Map();

  function naarPct(schaal, v) {
    for (let i = 1; i < schaal.length; i++) {
      const [a, pa] = schaal[i - 1];
      const [b, pb] = schaal[i];
      if (v <= b) return pa + ((klem(v, a, b) - a) / (b - a)) * (pb - pa);
    }
    return 100;
  }
  function naarWaarde(schaal, p) {
    for (let i = 1; i < schaal.length; i++) {
      const [a, pa] = schaal[i - 1];
      const [b, pb] = schaal[i];
      if (p <= pb) return a + ((klem(p, pa, pb) - pa) / (pb - pa)) * (b - a);
    }
    return schaal[schaal.length - 1][0];
  }
  const kant = (p) => (p <= 0 ? 'calc(var(--rand, 0px) * -1)' : `${p}%`);
  const vlakkenHtml = (c) =>
    (c.vlakken?.(c.g) ?? []).map((x) => `<i style="left:${kant(x.vanPct ?? naarPct(c.schaal, x.van))};right:${kant(100 - naarPct(c.schaal, x.tot))};background:${x.kleur}"></i>`).join('');

  /* ------------------------------------------------------------ tijden in woorden */

  /** Minuten na middernacht als klok, ook voorbij middernacht. */
  const klokMin = (m) => {
    const x = ((Math.round(m) % DAG) + DAG) % DAG;
    return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
  };
  const minVan = (klok) => {
    const [u, m] = String(klok).split(':').map(Number);
    return (u || 0) * 60 + (m || 0);
  };
  /** "45 min", "2 uur", "1 uur 45 min". */
  function duur(min) {
    const u = Math.floor(min / 60);
    const m = Math.round(min % 60);
    if (!u) return t('hand.duurMin', { m });
    return m ? t('ts.uurMin', { u, m }) : t('hand.duurUur', { u });
  }
  /** "45 sec", "2 min", "1 min 30 sec". */
  function seconden(s) {
    if (s < 60) return t('ts.sec', { s });
    return s % 60 ? t('ts.minSec', { m: Math.floor(s / 60), s: s % 60 }) : duur(s / 60);
  }
  /** Over zoveel minuten, als klok; "morgen 01:30" na middernacht. */
  function straks(min, nu = Date.now()) {
    const ms = nu + min * 60_000;
    const klok = klokVan(ms);
    return new Date(ms).getDate() === new Date(nu).getDate() ? klok : t('ts.morgen', { klok });
  }

  /* ------------------------------------------------------------ tekenen */

  function html(sleutel, c) {
    const oud = conf.get(sleutel);
    // Midden in een sleep telt wat de vinger zegt, niet wat de pagina net tekende.
    if (oud && bezig(sleutel)) Object.assign(c, { g: oud.g, gewijzigd: oud.gewijzigd });
    else c.g = [...c.g];
    conf.set(sleutel, c);
    const min = c.schaal[0][0];
    const max = c.schaal[c.schaal.length - 1][0];
    const welke = Math.min(gekozen.get(sleutel) ?? 0, c.g.length - 1);
    const uit = c.uit ? ' disabled' : '';
    const labels = (plek) => {
      const rij = (c.merken ?? []).filter((m) => m[plek]).map((m) => {
        const p = naarPct(c.schaal, m.v);
        return `<button type="button" tabindex="-1" data-ts-merk="${m.v}"${uit} style="left:${p}%"${p <= 0 ? ' class="eerst"' : p >= 100 ? ' class="laatst"' : ''}>${esc(m[plek])}</button>`;
      }).join('');
      return rij ? `<div class="ts-merken ts-${plek}">${rij}</div>` : '';
    };
    const stap = (s) => `<button type="button" class="ts-stap" data-ts-stap="${s}"${uit} aria-label="${esc(t(s < 0 ? 'regeling.bij.minder' : 'regeling.bij.meer', { wat: c.vraag ?? c.namen?.[0] ?? '' }))}">${s < 0 ? '−' : '+'}</button>`;
    const [a, b] = c.tijden ? ['', ''] : c.groot(c.g);
    const getal = c.tijden
      ? `<div class="ts-tijden">${c.tijden.map((x, i) => `<button type="button" data-ts-tijd="${i}" aria-pressed="${i === welke}"${uit}><span>${esc(x)}</span><b>${esc(c.zegt(i, c.g[i]))}</b></button>`).join('')}</div>`
      : `<div class="ts-getal" aria-live="polite"><b${a.length > 14 ? ' class="lang"' : ''}>${esc(a)}</b><span${b ? '' : ' hidden'}>${esc(b)}</span></div>`;
    const grepen = c.g.map((v, i) => `<div class="ts-greep${c.g.length > 1 && i === welke ? ' gekozen' : ''}" role="slider" tabindex="${c.uit ? -1 : 0}" data-ts-greep="${i}" style="left:${naarPct(c.schaal, v)}%" aria-label="${esc(c.namen?.[i] ?? c.tijden?.[i] ?? c.vraag ?? '')}" aria-valuemin="${min}" aria-valuemax="${max}" aria-valuenow="${v}" aria-valuetext="${esc(c.zegt(i, v))}"${c.uit ? ' aria-disabled="true"' : ''}><b></b></div>`).join('');
    const baan = `<div class="ts${c.dof ? ' dof' : ''}${c.hoogte ? ' opdag' : ''}">${labels('boven')}
        <div class="ts-vlak"${c.hoogte ? ` style="height:auto;aspect-ratio:${c.hoogte}"` : ''}><div class="ts-baan"${c.lucht ? ` data-ts-lucht="${c.lucht.join(',')}"` : ''} style="background:${c.lucht ? lucht(...c.lucht) : (c.achter ?? '')}"><div class="ts-binnen"><div class="ts-vlakken">${vlakkenHtml(c)}</div>${c.in ?? ''}${c.streep != null ? `<span class="ts-in streep" style="left:${naarPct(c.schaal, c.streep)}%"></span>` : ''}${(c.merken ?? []).map((m) => `<s style="left:${naarPct(c.schaal, m.v)}%"></s>`).join('')}</div></div><div class="ts-grepen">${grepen}</div></div>
        ${labels('onder')}</div>`;
    const vraag = c.vraag && !c.stil ? `<span class="ts-vraag">${esc(c.vraag)}</span>` : '';
    return `<div class="ts-blok${c.klein ? ' ts-klein' : ''}${c.uit ? ' uit' : ''}" data-ts="${esc(sleutel)}">${vraag}<div class="ts-groot${(c.tijden?.length ?? 0) > 2 ? ' drie' : ''}">${stap(-1)}${getal}${stap(1)}</div>${baan}</div>`;
  }

  /** Wordt er nu aan deze schuif gezeten, of wacht zijn laatste tik nog? */
  const bezig = (sleutel) => sleept?.sleutel === sleutel || houdt?.sleutel === sleutel || wachten.has(sleutel);

  /** De blokken van een sleutel die er nu staan: de wand en de telefoon staan allebei in de pagina. */
  const blokken = (sleutel) => [...document.querySelectorAll('[data-ts]')].filter((x) => x.dataset.ts === sleutel);

  /** Alleen wat verandert, zodat de vinger vasthoudt wat hij vasthoudt. */
  function werkBij(sleutel) {
    const c = conf.get(sleutel);
    const welke = gekozen.get(sleutel) ?? 0;
    for (const el of blokken(sleutel)) {
      el.querySelectorAll('[data-ts-greep]').forEach((x, i) => {
        x.style.left = `${naarPct(c.schaal, c.g[i])}%`;
        x.setAttribute('aria-valuenow', String(c.g[i]));
        x.setAttribute('aria-valuetext', c.zegt(i, c.g[i]));
        x.classList.toggle('gekozen', c.g.length > 1 && i === welke);
      });
      el.querySelector('.ts-vlakken').innerHTML = vlakkenHtml(c);
      el.querySelector('.ts').classList.remove('dof');
      el.querySelectorAll('[data-ts-tijd]').forEach((x, i) => {
        x.querySelector('b').textContent = c.zegt(i, c.g[i]);
        x.setAttribute('aria-pressed', String(i === welke));
      });
      const getal = el.querySelector('.ts-getal');
      if (getal) {
        const [a, b] = c.groot(c.g);
        const [groot, klein] = getal.children;
        groot.textContent = a;
        groot.classList.toggle('lang', a.length > 14);
        klein.textContent = b;
        klein.hidden = !b;
      }
    }
    for (const [naam, tekst] of Object.entries(c.woorden?.(c.g) ?? {})) {
      document.querySelectorAll(`[data-ts-mee="${naam}"]`).forEach((x) => (x.textContent = tekst));
    }
  }

  /* ------------------------------------------------------------ schuiven */

  /** Wat de vinger vasthoudt: een greep, of − of + die ingedrukt blijft. */
  let sleept = null;
  let houdt = null;
  /** Tikken die nog niet doorgegeven zijn: sleutel => timer. */
  const wachten = new Map();

  function zet(sleutel, i, v) {
    const c = conf.get(sleutel);
    if (!c || c.uit) return;
    const af = c.afstand ?? 0;
    const [min, max] = [c.schaal[0][0], c.hoogst ?? c.schaal[c.schaal.length - 1][0]];
    const stap = c.stap(v);
    // Een greep stopt voor de volgende; met `verst` blijven de eerste en de laatste ook bij elkaar.
    const verst = c.verst ?? Infinity;
    const laagst = Math.max(i > 0 ? c.g[i - 1] + af : min, i === c.g.length - 1 && i > 0 ? c.g[0] : min);
    const hoogst = Math.min(i < c.g.length - 1 ? c.g[i + 1] - af : max, i > 0 ? c.g[0] + verst : max);
    const nieuw = klem(Math.round(v / stap) * stap, i === 0 && c.g.length > 1 ? Math.max(laagst, c.g[c.g.length - 1] - verst) : laagst, hoogst);
    const anders = nieuw !== c.g[i] || c.dof;
    gekozen.set(sleutel, i);
    c.g[i] = nieuw;
    if (anders) {
      c.dof = false;
      c.gewijzigd = true;
      c.op([...c.g], false);
      // Een gekozen knop naast de schuif (tot het doel, tot loskoppelen) geldt niet meer zodra je schuift.
      for (const el of blokken(sleutel)) el.parentElement?.querySelectorAll(':scope > .ts-of [aria-pressed="true"]').forEach((x) => x.setAttribute('aria-pressed', 'false'));
    }
    werkBij(sleutel);
  }
  const stapje = (sleutel, i, s) => {
    const c = conf.get(sleutel);
    if (c) zet(sleutel, i, c.g[i] + s * c.stap(s < 0 ? c.g[i] - 0.01 : c.g[i]));
  };

  /** Klaar met deze beweging: de pagina mag bewaren en opnieuw tekenen. */
  function klaar(sleutel) {
    const c = conf.get(sleutel);
    if (!c?.gewijzigd) return;
    const geef = () => {
      wachten.delete(sleutel);
      const nu = conf.get(sleutel);
      nu.gewijzigd = false;
      const waar = document.activeElement?.closest?.('[data-ts]')?.dataset.ts === sleutel ? document.activeElement : null;
      const plek = waar?.dataset.tsGreep != null ? `[data-ts-greep="${waar.dataset.tsGreep}"]` : waar?.dataset.tsStap ? `[data-ts-stap="${waar.dataset.tsStap}"]` : null;
      nu.op([...nu.g], true);
      // Tekende de pagina zich opnieuw, dan blijft het toetsenbord waar het was.
      if (plek) requestAnimationFrame(() => {
        if (document.activeElement && document.activeElement !== document.body) return;
        const terug = blokken(sleutel).find((x) => x.getClientRects().length)?.querySelector(plek);
        if (terug instanceof HTMLElement) terug.focus({ preventScroll: true });
      });
    };
    clearTimeout(wachten.get(sleutel));
    if (c.wacht) wachten.set(sleutel, setTimeout(geef, c.wacht));
    else geef();
  }

  document.addEventListener('pointerdown', (e) => {
    const blok = e.target.closest?.('[data-ts]');
    if (!blok || e.button > 0) return;
    const sleutel = blok.dataset.ts;
    const c = conf.get(sleutel);
    if (!c || c.uit) return;
    const knop = e.target.closest('[data-ts-stap]');
    if (knop) {
      // Ingedrukt houden loopt door.
      stopHouden();
      const s = Number(knop.dataset.tsStap);
      const wacht = setTimeout(() => {
        houdt.liep = true;
        houdt.timer = setInterval(() => stapje(sleutel, gekozen.get(sleutel) ?? 0, s), 110);
      }, 450);
      houdt = { sleutel, wacht, timer: null, liep: false };
      return;
    }
    if (!e.target.closest('.ts-vlak') || sleept) return;
    const r = blok.querySelector('.ts-grepen').getBoundingClientRect();
    const x = e.clientX - r.left;
    const plekken = c.g.map((v) => (naarPct(c.schaal, v) / 100) * r.width);
    const ver = plekken.map((p) => Math.abs(p - x));
    const eerder = gekozen.get(sleutel) ?? 0;
    // De gekozen greep als die dichtbij is, anders de dichtstbijzijnde.
    const i = ver[eerder] <= 26 ? eerder : ver.indexOf(Math.min(...ver));
    // Pak je de greep zelf, dan springt hij niet; tik je ernaast, dan komt hij.
    const opGreep = ver[i] <= 26;
    sleept = { sleutel, id: e.pointerId, i, scheef: opGreep ? plekken[i] - x : 0, r };
    blok.querySelector('.ts').classList.add('sleept');
    const greep = blok.querySelector(`[data-ts-greep="${i}"]`);
    try {
      blok.querySelector('.ts-vlak').setPointerCapture(e.pointerId);
    } catch {
      // De vinger is er al af.
    }
    e.preventDefault();
    greep.focus({ preventScroll: true });
    if (opGreep) {
      gekozen.set(sleutel, i);
      werkBijKeuze(sleutel);
    } else zet(sleutel, i, naarWaarde(c.schaal, (x / r.width) * 100));
  });
  /** Alleen welke greep gekozen is; een aangeraakte greep verandert nog niets. */
  function werkBijKeuze(sleutel) {
    const welke = gekozen.get(sleutel) ?? 0;
    for (const el of blokken(sleutel)) {
      el.querySelectorAll('[data-ts-greep]').forEach((x, i, alle) => x.classList.toggle('gekozen', alle.length > 1 && i === welke));
      el.querySelectorAll('[data-ts-tijd]').forEach((x, i) => x.setAttribute('aria-pressed', String(i === welke)));
    }
  }
  document.addEventListener('pointermove', (e) => {
    if (!sleept || e.pointerId !== sleept.id) return;
    const c = conf.get(sleept.sleutel);
    const x = e.clientX - sleept.r.left + sleept.scheef;
    // Een vinger die nog stilligt op de greep, verzet niets.
    if (!sleept.begon && Math.abs(x - (naarPct(c.schaal, c.g[sleept.i]) / 100) * sleept.r.width) < 2) return;
    sleept.begon = true;
    zet(sleept.sleutel, sleept.i, naarWaarde(c.schaal, klem((x / sleept.r.width) * 100, 0, 100)));
  });

  function stopHouden() {
    if (!houdt) return;
    clearTimeout(houdt.wacht);
    clearInterval(houdt.timer);
    const { sleutel, liep } = houdt;
    houdt = null;
    if (liep) {
      // De klik die nog volgt, telt niet mee.
      naHouden = Date.now();
      klaar(sleutel);
    }
  }
  let naHouden = 0;
  function los(e) {
    stopHouden();
    if (!sleept || e.pointerId !== sleept.id) return;
    const { sleutel } = sleept;
    sleept = null;
    blokken(sleutel).forEach((x) => x.querySelector('.ts').classList.remove('sleept'));
    klaar(sleutel);
  }
  document.addEventListener('pointerup', los);
  document.addEventListener('pointercancel', los);

  // Vóór de pagina: een tik op de schuif is van de schuif.
  document.addEventListener('click', (e) => {
    const blok = e.target.closest?.('[data-ts]');
    if (!blok) return;
    const knop = e.target.closest('[data-ts-stap], [data-ts-merk], [data-ts-tijd]');
    if (!knop && !e.target.closest('.ts-vlak')) return;
    e.stopPropagation();
    if (!knop || knop.disabled) return;
    const sleutel = blok.dataset.ts;
    const i = gekozen.get(sleutel) ?? 0;
    if (knop.dataset.tsTijd != null) {
      gekozen.set(sleutel, Number(knop.dataset.tsTijd));
      werkBijKeuze(sleutel);
      return;
    }
    if (knop.dataset.tsStap) {
      if (Date.now() - naHouden < 300) return;
      stapje(sleutel, i, Number(knop.dataset.tsStap));
    } else zet(sleutel, i, Number(knop.dataset.tsMerk));
    klaar(sleutel);
  }, true);

  document.addEventListener('keydown', (e) => {
    const greep = e.target.closest?.('[data-ts-greep]');
    const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!greep || !s) return;
    e.preventDefault();
    const sleutel = greep.closest('[data-ts]').dataset.ts;
    stapje(sleutel, Number(greep.dataset.tsGreep), s);
    klaar(sleutel);
  });

  /* ------------------------------------------------------------ de lucht */

  /** De zon van vandaag, in minuten na middernacht; tot de dienst het zegt een gewone dag. */
  let zon = { op: 450, onder: 1110 };
  let zonGevraagd = false;
  const minutenVan = (ms) => new Date(ms).getHours() * 60 + new Date(ms).getMinutes();
  /** @param {{ dag?: { opMs?: number, onderMs?: number } } | null} z */
  function zetZon(z) {
    const op = z?.dag?.opMs;
    const onder = z?.dag?.onderMs;
    if (op == null || onder == null) return;
    zonGevraagd = true;
    zon = { op: minutenVan(op), onder: minutenVan(onder) };
    document.querySelectorAll('[data-ts-lucht]').forEach((x) => (x.style.background = lucht(...x.dataset.tsLucht.split(',').map(Number))));
  }
  function vraagZon() {
    if (zonGevraagd) return;
    zonGevraagd = true;
    haal('api/zon').then(zetZon, () => {});
  }
  const mengsel = (a, b, f) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - f) + parseInt(b.slice(i, i + 2), 16) * f).toString(16).padStart(2, '0')).join('');
  function luchtOp(min) {
    const { op, onder } = zon;
    const midden = (op + onder) / 2;
    /** @type {[number, string][]} */
    const punten = [[0, '#141a3c'], [op - 136, '#1c2350'], [op - 46, '#5b4a86'], [op, '#e58f62'], [Math.min(op + 44, midden - 1), '#8fbede'], [midden, '#63b1e3'], [Math.max(onder - 89, midden + 1), '#7dbbe0'], [Math.max(onder - 29, midden + 2), '#f0b469'], [onder, '#ea8453'], [onder + 41, '#6d4a86'], [onder + 121, '#252b5e'], [DAG, '#141a3c']];
    const m = ((min % DAG) + DAG) % DAG;
    const i = punten.findIndex(([p]) => p >= m);
    if (i <= 0) return punten[0][1];
    const [a, ka] = punten[i - 1];
    const [b, kb] = punten[i];
    return mengsel(ka, kb, b > a ? klem((m - a) / (b - a), 0, 1) : 1);
  }
  /** De lucht van `van` tot `tot`, met minuten na middernacht. */
  function lucht(van, tot) {
    const n = 48;
    return `linear-gradient(90deg,${Array.from({ length: n + 1 }, (_, i) => `${luchtOp(van + ((tot - van) * i) / n)} ${((i / n) * 100).toFixed(1)}%`).join(',')})`;
  }

  /* ------------------------------------------------------------ de gewone balken */

  const GEEL = 'linear-gradient(90deg, #f7b548, #ffd27a)';
  const KLEUR = {
    aan: 'linear-gradient(90deg, rgb(247 181 72 / 0.86), rgb(255 210 122 / 0.86))',
    nacht: 'linear-gradient(90deg, rgb(143 134 255 / 0.72), rgb(168 160 255 / 0.72))',
  };
  /** Hoe lang, vanaf nu, vanaf `min` minuten tot twaalf uur, met de klok eronder; zonder `klok` voor een duur die later begint. */
  function hoeLang(min, { klok = true } = {}) {
    const schaal = min >= 15 ? [[15, 0], [60, 25], [240, 64], [720, 100]] : [[5, 0], [60, 32], [240, 68], [720, 100]];
    const nu = Date.now();
    return {
      schaal,
      stap: (v) => (v < 60 ? (min >= 15 ? 15 : 5) : v < 240 ? 15 : 30),
      merken: [30, 60, 120, 240, 480].map((v) => ({ v, boven: duur(v), onder: klok ? klokVan(nu + v * 60_000) : '' })),
      vlakken: ([v]) => [{ van: 0, tot: v, kleur: GEEL }],
      zegt: (_, v) => (klok ? t('ts.zegtTot', { duur: duur(v), klok: straks(v) }) : duur(v)),
      groot: ([v]) => [duur(v), klok ? t('hand.totKlokKort', { klok: straks(v) }) : ''],
    };
  }
  /** Een paar minuten, met de plekken op de balk zelf. */
  function minuten(schaal, stap, merken, groot = duur) {
    return { schaal, stap, merken: merken.map((v) => ({ v, onder: groot(v) })), vlakken: ([v]) => [{ van: schaal[0][0] - 1, tot: v, kleur: GEEL }], zegt: (_, v) => groot(v), groot: ([v]) => [groot(v), ''] };
  }
  /** Een hele dag vanaf `van` (minuten na middernacht), met de lucht erin. */
  function dag(van, om, extra = {}) {
    vraagZon();
    const schaal = [[van, 0], [van + DAG, 100]];
    const midden = (zon.op + zon.onder) / 2;
    /** @type {[number, string][]} */
    const dagen = [[midden, 'zon'], [midden + DAG, 'zon'], [0, 'maan'], [DAG, 'maan']];
    const tekens = dagen.filter(([v]) => v > van + 30 && v < van + DAG - 30);
    return {
      schaal,
      lucht: [van, van + DAG],
      merken: om.map((v) => ({ v, onder: klokMin(v) })),
      stap: () => 15,
      zegt: (_, v) => klokMin(v),
      groot: ([v]) => [klokMin(v), ''],
      in: tekens.map(([v, k]) => `<span class="ts-in ${k}" style="left:${naarPct(schaal, v)}%"></span>`).join(''),
      ...extra,
    };
  }
  /** Van en tot op een dagbalk: `kleur` is aan of nacht. */
  const vak = (kleur) => ([a, b]) => [{ van: a, tot: b, kleur: KLEUR[kleur] }];
  /** Een klok op een dagbalk die om `van` begint. */
  const opBalk = (klok, van) => {
    const m = typeof klok === 'number' ? klok : minVan(klok);
    return m < van ? m + DAG : m;
  };
  /** Voor of na zonsopkomst (`op`) of zonsondergang (`onder`), met de zon in het midden. */
  function rondZon(k, wanneer) {
    vraagZon();
    const m = zon[k];
    return {
      schaal: [[-180, 0], [180, 100]],
      stap: () => 5,
      lucht: [m - 180, m + 180],
      merken: [-120, -60, 0, 60, 120].map((v) => ({ v, onder: v === 0 ? t(`ts.zon.${k}`) : `${v < 0 ? '−' : '+'}${duur(Math.abs(v))}` })),
      vlakken: ([v]) => [{ van: -181, tot: v, kleur: 'rgb(8 13 26 / 0.66)' }],
      streep: 0,
      zegt: (_, v) => wanneer(v)[0],
      groot: ([v]) => wanneer(v),
    };
  }


  /* ------------------------------------------------------------ hele schuiven */

  /** Om hoe laat: één greep op een balk van een hele dag. `op` krijgt de klok ("07:30"). */
  function omHoeLaat(sleutel, { klok, op, stap = 5, ...rest }) {
    return html(sleutel, { ...dag(0, [0, 360, 720, 1080, 1440]), stap: () => stap, hoogst: DAG - stap, g: [minVan(klok)], ...rest, op: ([v], klaar) => op(klokMin(v), klaar) });
  }

  /** Waar de balk van een van-en-tot begint; hij schuift op als een greep tegen de rand ligt. */
  const vensters = new Map();
  /**
   * Van en tot, ook over middernacht. De balk begint om `begin` (minuten na
   * middernacht) en laat een hele dag zien. Ligt een greep na het loslaten
   * tegen de rand, dan schuift de balk op, zodat elke tijd te kiezen is.
   */
  function vanTot(sleutel, { van, tot, begin, stap = 15, kleur = 'nacht', namen, op, ...rest }) {
    const a = minVan(van);
    const lang = ((minVan(tot) - a) % DAG + DAG) % DAG || DAG - stap;
    let v0 = vensters.get(sleutel) ?? begin;
    if (!bezig(sleutel)) {
      const s = opBalk(a, v0);
      if (s === v0 || s + lang >= v0 + DAG) v0 = (((Math.floor((a + lang / 2 - DAG / 2) / 180) * 180) % DAG) + DAG) % DAG;
      vensters.set(sleutel, v0);
    }
    const start = opBalk(a, v0);
    const uren = Array.from({ length: 13 }, (_, i) => Math.ceil(v0 / 240) * 240 + i * 240).filter((x) => x <= v0 + DAG);
    return html(sleutel, {
      ...dag(v0, uren),
      stap: () => stap,
      afstand: stap,
      verst: DAG - stap,
      vlakken: vak(kleur),
      g: [start, start + lang],
      tijden: namen,
      ...rest,
      op: ([x, y], klaar) => op(klokMin(x), klokMin(y), klaar),
    });
  }

  global.tijdschuif = { html, hoeLang, minuten, dag, omHoeLaat, vanTot, rondZon, zetZon, duur, seconden, straks, klokMin, minVan, naarPct, bezig: () => sleept != null || houdt != null || wachten.size > 0 };
})(window);
